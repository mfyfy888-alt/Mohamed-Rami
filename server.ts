import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, {type Request, type Response, type NextFunction} from 'express';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';

type GatewayStatus = 'disconnected' | 'connecting' | 'qr' | 'connected' | 'error';

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface AdminAuthCacheEntry {
  uid: string;
  expiresAt: number;
}

interface SendRateBucket {
  timestamps: number[];
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_DIR = path.resolve(process.cwd(), '.whatsapp-session');
const CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');
const MAX_MESSAGE_LENGTH = 2000;
const MAX_SENDS_PER_MINUTE = 20;
const ADMIN_CACHE_TTL_MS = 60_000;

function loadFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
    if (!parsed.projectId || !parsed.apiKey) return null;
    return {
      projectId: String(parsed.projectId),
      apiKey: String(parsed.apiKey),
      firestoreDatabaseId: parsed.firestoreDatabaseId
        ? String(parsed.firestoreDatabaseId)
        : '(default)',
    };
  } catch {
    return null;
  }
}

const firebaseConfig = loadFirebaseConfig();
const adminCache = new Map<string, AdminAuthCacheEntry>();
const sendRates = new Map<string, SendRateBucket>();

// ---------------------------------------------------------------------------
// Firebase ID token + Firestore rule-based admin authorization
// ---------------------------------------------------------------------------
async function verifyAdminBearerToken(idToken: string): Promise<string | null> {
  if (!firebaseConfig || !idToken || idToken.length > 4096) return null;

  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = adminCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken}),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!lookupRes.ok) return null;
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{localId?: string; emailVerified?: boolean}>;
    };
    const user = lookupJson.users?.[0];
    if (!user?.localId || !user.emailVerified) return null;

    // Defer final admin check to Firestore security rules (paymentRequests list is admin-only)
    const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
    const projectId = encodeURIComponent(firebaseConfig.projectId);
    const ruleCheckRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/paymentRequests?pageSize=1`,
      {
        method: 'GET',
        headers: {Authorization: `Bearer ${idToken}`},
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!ruleCheckRes.ok) return null;

    adminCache.set(tokenHash, {
      uid: user.localId,
      expiresAt: Date.now() + ADMIN_CACHE_TTL_MS,
    });
    return user.localId;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  adminUid?: string;
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ok: false, error: 'Authentication required.'});
    return;
  }
  const token = authHeader.slice(7).trim();
  const uid = await verifyAdminBearerToken(token);
  if (!uid) {
    res.status(403).json({ok: false, error: 'Admin authorization failed.'});
    return;
  }
  req.adminUid = uid;
  next();
}

function checkSendRate(uid: string): boolean {
  const now = Date.now();
  const cutoff = now - 60_000;
  const bucket = sendRates.get(uid) || {timestamps: []};
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
  if (bucket.timestamps.length >= MAX_SENDS_PER_MINUTE) {
    sendRates.set(uid, bucket);
    return false;
  }
  bucket.timestamps.push(now);
  sendRates.set(uid, bucket);
  return true;
}

// ---------------------------------------------------------------------------
// WhatsApp Baileys Gateway State Manager
// ---------------------------------------------------------------------------
let sock: WASocket | null = null;
let status: GatewayStatus = 'disconnected';
let qrDataUrl: string | null = null;
let connectedPhone: string | null = null;
let displayName: string | null = null;
let lastError: string | null = null;
let manualDisconnect = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let connectInFlight = false;
let reconnectAttempts = 0;

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function removeSessionDirSafely(): void {
  const expectedBase = path.resolve(process.cwd());
  if (!SESSION_DIR.startsWith(expectedBase + path.sep)) return;
  try {
    fs.rmSync(SESSION_DIR, {recursive: true, force: true});
  } catch {
    // Ignore cleanup errors
  }
}

function normalizePhoneDigits(raw: string): string | null {
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  // Local Egyptian mobile numbers (010/011/012/015 + 8 digits)
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `2${digits}`;
  }
  if (!/^[0-9]{8,15}$/.test(digits)) return null;
  return digits;
}

function extractPhoneFromJid(jid: string | undefined): string | null {
  if (!jid) return null;
  const base = jid.split('@')[0]?.split(':')[0] || '';
  return /^[0-9]{6,18}$/.test(base) ? base : null;
}

function getGatewaySnapshot() {
  return {
    status,
    qrDataUrl,
    phone: connectedPhone,
    displayName,
    lastError,
    hasSavedSession: fs.existsSync(path.join(SESSION_DIR, 'creds.json')),
  };
}

async function startWhatsAppConnection(forceFreshQr = false): Promise<void> {
  if (connectInFlight) return;
  if (status === 'connected' && sock && !forceFreshQr) return;

  connectInFlight = true;
  manualDisconnect = false;
  clearReconnectTimer();
  lastError = null;

  try {
    if (sock) {
      try {
        sock.ev.removeAllListeners('connection.update');
        sock.ev.removeAllListeners('creds.update');
        sock.end(undefined);
      } catch {
        // Ignore close errors
      }
      sock = null;
    }

    if (forceFreshQr) {
      removeSessionDirSafely();
      qrDataUrl = null;
      connectedPhone = null;
      displayName = null;
      reconnectAttempts = 0;
    }

    fs.mkdirSync(SESSION_DIR, {recursive: true});
    status = 'connecting';
    qrDataUrl = null;

    const {state, saveCreds} = await useMultiFileAuthState(SESSION_DIR);

    let version: [number, number, number] | undefined;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      // Proceed with bundled default version if lookup fails
    }

    const socket = makeWASocket({
      version,
      auth: state,
      logger: pino({level: 'silent'}),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      browser: ['Mohamed Rami Admin', 'Chrome', '1.0.0'],
      connectTimeoutMs: 25_000,
    });

    sock = socket;

    socket.ev.on('creds.update', () => {
      void saveCreds().catch(() => {});
    });

    socket.ev.on('connection.update', (update) => {
      if (sock !== socket) return;

      const {connection, lastDisconnect, qr} = update;

      if (qr) {
        void QRCode.toDataURL(qr, {
          width: 300,
          margin: 2,
          color: {dark: '#0B1020', light: '#FFFFFF'},
        })
          .then((dataUrl) => {
            if (sock !== socket) return;
            qrDataUrl = dataUrl;
            status = 'qr';
            lastError = null;
          })
          .catch(() => {
            status = 'error';
            lastError = 'Failed to render QR code image.';
          });
      }

      if (connection === 'open') {
        status = 'connected';
        qrDataUrl = null;
        lastError = null;
        reconnectAttempts = 0;
        connectedPhone = extractPhoneFromJid(socket.user?.id);
        displayName = socket.user?.name || null;
      }

      if (connection === 'close') {
        const boomError = lastDisconnect?.error as
          | {output?: {statusCode?: number}; message?: string}
          | undefined;
        const statusCode = boomError?.output?.statusCode;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        connectedPhone = null;
        displayName = null;
        sock = null;

        if (manualDisconnect) {
          status = 'disconnected';
          qrDataUrl = null;
          return;
        }

        if (isLoggedOut) {
          removeSessionDirSafely();
          status = 'disconnected';
          qrDataUrl = null;
          lastError = 'WhatsApp session logged out from your phone. Scan the QR code again.';
          return;
        }

        // Reconnect automatically a limited number of times for transient drops
        if (reconnectAttempts < 5) {
          reconnectAttempts += 1;
          status = 'connecting';
          const delayMs = Math.min(2000 * reconnectAttempts, 10_000);
          reconnectTimer = setTimeout(() => {
            void startWhatsAppConnection(false);
          }, delayMs);
        } else {
          status = 'error';
          qrDataUrl = null;
          lastError =
            'Could not maintain a connection to WhatsApp from this server environment. You can try again or use one-click WhatsApp send.';
        }
      }
    });
  } catch (err) {
    status = 'error';
    qrDataUrl = null;
    lastError =
      err instanceof Error && err.message
        ? 'Could not start WhatsApp pairing connection from this server.'
        : 'WhatsApp connection failed.';
  } finally {
    connectInFlight = false;
  }
}

async function disconnectWhatsApp(): Promise<void> {
  manualDisconnect = true;
  clearReconnectTimer();
  reconnectAttempts = 0;
  const active = sock;
  sock = null;
  if (active) {
    try {
      await active.logout();
    } catch {
      try {
        active.end(undefined);
      } catch {
        // Ignore close errors
      }
    }
  }
  removeSessionDirSafely();
  status = 'disconnected';
  qrDataUrl = null;
  connectedPhone = null;
  displayName = null;
  lastError = null;
}

// Auto-resume existing session silently if creds already exist on disk
if (fs.existsSync(path.join(SESSION_DIR, 'creds.json'))) {
  void startWhatsAppConnection(false);
}

// ---------------------------------------------------------------------------
// Express Application
// ---------------------------------------------------------------------------
async function createServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '32kb'}));

  const apiRouter = express.Router();

  // Admin-only WhatsApp gateway endpoints
  apiRouter.use('/whatsapp', (req: AuthedRequest, res: Response, next: NextFunction) => {
    void requireAdmin(req, res, next);
  });

  apiRouter.get('/whatsapp/status', (_req: AuthedRequest, res: Response) => {
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/connect', (req: AuthedRequest, res: Response) => {
    const fresh = Boolean((req.body as {fresh?: unknown} | undefined)?.fresh);
    void startWhatsAppConnection(fresh);
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/disconnect', async (_req: AuthedRequest, res: Response) => {
    await disconnectWhatsApp();
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/send', async (req: AuthedRequest, res: Response) => {
    const uid = req.adminUid || '';
    if (!checkSendRate(uid)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Too many messages sent in a short time. Please wait a moment.',
      });
      return;
    }

    const body = (req.body || {}) as {phone?: unknown; message?: unknown};
    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

    const digits = normalizePhoneDigits(rawPhone);
    if (!digits) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_PHONE',
        error: 'Invalid recipient phone number.',
      });
      return;
    }
    if (!rawMessage || rawMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_MESSAGE',
        error: 'Message must be between 1 and 2000 characters.',
      });
      return;
    }

    if (status !== 'connected' || !sock) {
      res.status(409).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'WhatsApp is not connected. Scan the QR code first.',
      });
      return;
    }

    try {
      const candidateJid = `${digits}@s.whatsapp.net`;
      let targetJid = candidateJid;
      try {
        const lookup = await sock.onWhatsApp(candidateJid);
        const match = Array.isArray(lookup) ? lookup[0] : undefined;
        if (match && match.exists === false) {
          res.status(404).json({
            ok: false,
            code: 'NOT_ON_WHATSAPP',
            error: 'This phone number is not registered on WhatsApp.',
          });
          return;
        }
        if (match?.jid) {
          targetJid = match.jid;
        }
      } catch {
        // Proceed with standard s.whatsapp.net JID if check endpoint temporarily fails
      }

      const sent = await sock.sendMessage(targetJid, {text: rawMessage});
      res.json({
        ok: true,
        messageId: sent?.key?.id || null,
        to: digits,
      });
    } catch {
      res.status(502).json({
        ok: false,
        code: 'SEND_FAILED',
        error: 'Failed to send WhatsApp message. Check connection status.',
      });
    }
  });

  app.use('/api', apiRouter);

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {server: httpServer},
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    // Minimal startup banner without exposing secrets
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void createServer();
