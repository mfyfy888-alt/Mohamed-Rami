import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, {type Request, type Response, type NextFunction} from 'express';
import pino from 'pino';
import QRCode from 'qrcode';
import {GoogleGenAI} from '@google/genai';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------
type GatewayStatus = 'disconnected' | 'connecting' | 'qr' | 'connected' | 'error';
type StopReasonCode =
  | 'connection_replaced'
  | 'bad_session'
  | 'certificate_expired'
  | 'logged_out'
  | 'max_retries'
  | null;
type BulkState = 'idle' | 'running' | 'paused' | 'completed' | 'cancelled';
type LogEntryStatus = 'sent' | 'failed' | 'cancelled';

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface AdminAuthCacheEntry {
  uid: string;
  expiresAt: number;
}

interface SavedSystemMeta {
  phone: string | null;
  displayName: string | null;
  connectedAt: string | null;
}

interface MessageLogEntry {
  id: string;
  campaignId: string | null;
  phone: string;
  name: string;
  message: string;
  status: LogEntryStatus;
  error: string | null;
  messageId: string | null;
  createdAt: string;
  source: 'single' | 'auto' | 'bulk' | 'retry';
}

interface BulkQueueItem {
  id: string;
  phone: string;
  name: string;
  message: string;
  source: 'bulk' | 'retry';
}

interface BulkCampaignSnapshot {
  campaignId: string | null;
  state: BulkState;
  total: number;
  sent: number;
  failed: number;
  cancelled: number;
  pending: number;
  delayMs: number;
  currentPhone: string | null;
  currentName: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  lastError: string | null;
}

const PORT = Number(process.env.PORT) || 3000;
const BASE_DIR = path.resolve(process.cwd());
const SESSION_DIR = path.resolve(BASE_DIR, '.whatsapp-session');
const META_PATH = path.resolve(SESSION_DIR, 'meta.json');
const LOGS_PATH = path.resolve(SESSION_DIR, 'message-logs.json');
const CONFIG_PATH = path.resolve(BASE_DIR, 'firebase-applet-config.json');

const MAX_RECONNECT_ATTEMPTS = 4;
const RECONNECT_BACKOFF_MS = [3000, 6000, 12000, 24000];
const MAX_MESSAGE_LENGTH = 2000;
const MAX_BULK_RECIPIENTS = 200;
const MIN_BULK_DELAY_MS = 1500;
const MAX_BULK_DELAY_MS = 15000;
const MAX_LOGS_STORED = 500;
const MAX_SINGLE_SENDS_PER_MINUTE = 30;
const ADMIN_CACHE_TTL_MS = 60_000;

function isInsideBaseDir(target: string, base: string): boolean {
  const resolved = path.resolve(target);
  return resolved.startsWith(base + path.sep);
}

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
const singleSendRates = new Map<string, number[]>();
const chatRates = new Map<string, number[]>();
const MAX_CHAT_PER_MINUTE = 20;

const geminiAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    })
  : null;

function checkChatRate(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - 60_000;
  const arr = (chatRates.get(ip) || []).filter((t) => t > cutoff);
  if (arr.length >= MAX_CHAT_PER_MINUTE) {
    chatRates.set(ip, arr);
    return false;
  }
  arr.push(now);
  chatRates.set(ip, arr);
  return true;
}

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const obj = interaction as {
    output_text?: unknown;
    outputs?: Array<{type?: unknown; text?: unknown}>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj.outputs)) {
    const joined = obj.outputs
      .filter((item) => item && typeof item.text === 'string')
      .map((item) => String(item.text))
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  return '';
}

// ---------------------------------------------------------------------------
// Safe Local Persistence inside .whatsapp-session/
// ---------------------------------------------------------------------------
function ensureSessionDir(): void {
  if (!isInsideBaseDir(SESSION_DIR, BASE_DIR)) return;
  fs.mkdirSync(SESSION_DIR, {recursive: true});
}

function loadSystemMeta(): SavedSystemMeta {
  try {
    if (!isInsideBaseDir(META_PATH, SESSION_DIR) || !fs.existsSync(META_PATH)) {
      return {phone: null, displayName: null, connectedAt: null};
    }
    const parsed = JSON.parse(fs.readFileSync(META_PATH, 'utf8')) as Partial<SavedSystemMeta>;
    return {
      phone: typeof parsed.phone === 'string' ? parsed.phone : null,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      connectedAt: typeof parsed.connectedAt === 'string' ? parsed.connectedAt : null,
    };
  } catch {
    return {phone: null, displayName: null, connectedAt: null};
  }
}

function saveSystemMeta(meta: SavedSystemMeta): void {
  try {
    ensureSessionDir();
    if (!isInsideBaseDir(META_PATH, SESSION_DIR)) return;
    fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2), 'utf8');
  } catch {
    // Ignore filesystem errors
  }
}

function loadMessageLogs(): MessageLogEntry[] {
  try {
    if (!isInsideBaseDir(LOGS_PATH, SESSION_DIR) || !fs.existsSync(LOGS_PATH)) {
      return [];
    }
    const parsed = JSON.parse(fs.readFileSync(LOGS_PATH, 'utf8'));
    return Array.isArray(parsed) ? (parsed.slice(0, MAX_LOGS_STORED) as MessageLogEntry[]) : [];
  } catch {
    return [];
  }
}

let messageLogs: MessageLogEntry[] = loadMessageLogs();

function persistMessageLogs(): void {
  try {
    ensureSessionDir();
    if (!isInsideBaseDir(LOGS_PATH, SESSION_DIR)) return;
    fs.writeFileSync(LOGS_PATH, JSON.stringify(messageLogs.slice(0, MAX_LOGS_STORED)), 'utf8');
  } catch {
    // Ignore filesystem errors
  }
}

function appendMessageLog(entry: Omit<MessageLogEntry, 'id' | 'createdAt'>): MessageLogEntry {
  const created: MessageLogEntry = {
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  messageLogs = [created, ...messageLogs].slice(0, MAX_LOGS_STORED);
  persistMessageLogs();
  return created;
}

// Preserve logs across QR session resets; remove only Baileys auth files
function clearAuthCredsKeepLogs(): void {
  if (!isInsideBaseDir(SESSION_DIR, BASE_DIR) || !fs.existsSync(SESSION_DIR)) return;
  try {
    const entries = fs.readdirSync(SESSION_DIR);
    for (const name of entries) {
      if (name === 'message-logs.json') continue;
      const fullPath = path.resolve(SESSION_DIR, name);
      if (!isInsideBaseDir(fullPath, SESSION_DIR)) continue;
      fs.rmSync(fullPath, {recursive: true, force: true});
    }
  } catch {
    // Ignore cleanup errors
  }
}

// ---------------------------------------------------------------------------
// Firebase ID Token + Firestore Rule-Based Admin Authorization
// ---------------------------------------------------------------------------
type AdminVerifyResult =
  | {ok: true; uid: string}
  | {ok: false; code: string; status: number; error: string};

async function verifyAdminBearerToken(idToken: string): Promise<AdminVerifyResult> {
  if (!firebaseConfig) {
    return {
      ok: false,
      code: 'SERVER_MISCONFIGURED',
      status: 500,
      error: 'إعدادات Firebase غير مكتملة على الخادم.',
    };
  }
  if (!idToken || idToken.length > 4096) {
    return {
      ok: false,
      code: 'AUTH_MISSING',
      status: 401,
      error: 'يجب تسجيل دخول المسؤول أولاً.',
    };
  }

  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = adminCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    return {ok: true, uid: cached.uid};
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken}),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!lookupRes.ok) {
      console.warn(`[whatsapp-auth] Identity lookup failed with HTTP ${lookupRes.status}`);
      return {
        ok: false,
        code: 'TOKEN_INVALID',
        status: 401,
        error: 'انتهت صلاحية جلسة تسجيل الدخول. أعد تسجيل الدخول أو اضغط تحديث.',
      };
    }
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{localId?: string; emailVerified?: boolean}>;
    };
    const user = lookupJson.users?.[0];
    if (!user?.localId) {
      return {
        ok: false,
        code: 'TOKEN_INVALID',
        status: 401,
        error: 'تعذر التحقق من حساب المسؤول.',
      };
    }
    if (!user.emailVerified) {
      return {
        ok: false,
        code: 'EMAIL_UNVERIFIED',
        status: 403,
        error: 'يجب تأكيد البريد الإلكتروني لحساب المسؤول أولاً.',
      };
    }

    // Defer final admin check to Firestore security rules using the caller's own ID token.
    // Checking a single admin-only doc GET (settings/whatsapp: 200 or 404 means allowed)
    // avoids list-query quirks on some Firestore editions, with paymentRequests list as fallback.
    const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
    const projectId = encodeURIComponent(firebaseConfig.projectId);
    const keyParam = `?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const authHeaders = {Authorization: `Bearer ${idToken}`};

    const docCheckUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/settings/whatsapp${keyParam}`;
    const docCheckRes = await fetch(docCheckUrl, {
      method: 'GET',
      headers: authHeaders,
      signal: AbortSignal.timeout(10_000),
    });

    let authorized = docCheckRes.status === 200 || docCheckRes.status === 404;
    let lastStatus = docCheckRes.status;
    let lastReason = '';

    if (!authorized) {
      try {
        const errJson = (await docCheckRes.json()) as {
          error?: {status?: string; message?: string};
        };
        lastReason = `${errJson.error?.status || ''} ${errJson.error?.message || ''}`.trim();
      } catch {
        // Ignore parse error
      }

      const listCheckUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/paymentRequests?pageSize=1&key=${encodeURIComponent(firebaseConfig.apiKey)}`;
      const listCheckRes = await fetch(listCheckUrl, {
        method: 'GET',
        headers: authHeaders,
        signal: AbortSignal.timeout(10_000),
      });
      authorized = listCheckRes.status === 200;
      if (!authorized) {
        lastStatus = listCheckRes.status;
        try {
          const errJson = (await listCheckRes.json()) as {
            error?: {status?: string; message?: string};
          };
          lastReason = `${errJson.error?.status || ''} ${errJson.error?.message || ''}`.trim() || lastReason;
        } catch {
          // Ignore parse error
        }
      }
    }

    if (!authorized) {
      console.warn(
        `[whatsapp-auth] Firestore rule check failed with HTTP ${lastStatus}${lastReason ? ` (${lastReason})` : ''}`,
      );
      return {
        ok: false,
        code: 'RULES_DENIED',
        status: 403,
        error: `الحساب الحالي لا يملك صلاحية المسؤول في Firestore (HTTP ${lastStatus}). تأكد من تسجيل الدخول بحساب Google المالك وتحديث الصفحة.`,
      };
    }

    adminCache.set(tokenHash, {
      uid: user.localId,
      expiresAt: Date.now() + ADMIN_CACHE_TTL_MS,
    });
    return {ok: true, uid: user.localId};
  } catch (err) {
    console.warn(`[whatsapp-auth] Verification error: ${err instanceof Error ? err.message : 'unknown'}`);
    return {
      ok: false,
      code: 'AUTH_VERIFY_NETWORK',
      status: 502,
      error: 'تعذر التواصل مع خدمة التحقق من الحساب مؤقتاً. حاول مرة أخرى.',
    };
  }
}

interface AuthedRequest extends Request {
  adminUid?: string;
}

function extractRequestToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const altHeader = req.headers['x-firebase-token'];
  if (typeof altHeader === 'string' && altHeader.trim()) {
    return altHeader.trim();
  }
  return '';
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractRequestToken(req);
  if (!token) {
    res.status(401).json({
      ok: false,
      code: 'AUTH_MISSING',
      error: 'يجب تسجيل دخول المسؤول أولاً.',
    });
    return;
  }
  const result = await verifyAdminBearerToken(token);
  if (!result.ok) {
    res.status(result.status).json({
      ok: false,
      code: result.code,
      error: result.error,
    });
    return;
  }
  req.adminUid = result.uid;
  next();
}

function checkSingleSendRate(uid: string): boolean {
  const now = Date.now();
  const cutoff = now - 60_000;
  const arr = (singleSendRates.get(uid) || []).filter((t) => t > cutoff);
  if (arr.length >= MAX_SINGLE_SENDS_PER_MINUTE) {
    singleSendRates.set(uid, arr);
    return false;
  }
  arr.push(now);
  singleSendRates.set(uid, arr);
  return true;
}

// ---------------------------------------------------------------------------
// Phone & Error Helpers
// ---------------------------------------------------------------------------
function normalizePhoneDigits(raw: string): string | null {
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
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

function extractErrorText(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    const causeText =
      err.cause instanceof Error
        ? err.cause.message
        : typeof err.cause === 'string'
          ? err.cause
          : '';
    return `${err.message} ${causeText}`.trim();
  }
  if (typeof err === 'object') {
    const obj = err as {message?: unknown; error?: unknown; output?: {payload?: {message?: unknown}}};
    return [obj.message, obj.error, obj.output?.payload?.message]
      .filter((v): v is string => typeof v === 'string')
      .join(' ');
  }
  return '';
}

function isCertificateExpiredError(err: unknown): boolean {
  const txt = extractErrorText(err).toLowerCase();
  return (
    txt.includes('certificate has expired') ||
    txt.includes('cert_has_expired') ||
    txt.includes('certificate is not yet valid')
  );
}

// ---------------------------------------------------------------------------
// WhatsApp Baileys Gateway State Manager (with loop protection)
// ---------------------------------------------------------------------------
let sock: WASocket | null = null;
let status: GatewayStatus = 'disconnected';
let qrDataUrl: string | null = null;
let savedMeta: SavedSystemMeta = loadSystemMeta();
let connectedPhone: string | null = null;
let displayName: string | null = null;
let lastError: string | null = null;
let stopReason: StopReasonCode = null;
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

function getGatewaySnapshot() {
  const hasSavedSession = fs.existsSync(path.join(SESSION_DIR, 'creds.json'));
  return {
    status,
    qrDataUrl,
    phone: connectedPhone,
    displayName,
    savedPhone: savedMeta.phone,
    savedDisplayName: savedMeta.displayName,
    savedConnectedAt: savedMeta.connectedAt,
    reconnectAttempts,
    maxReconnectAttempts: MAX_RECONNECT_ATTEMPTS,
    stopReason,
    lastError,
    hasSavedSession,
  };
}

function stopWithFatalError(code: StopReasonCode, arabicMessage: string, wipeAuth = false): void {
  clearReconnectTimer();
  reconnectAttempts = 0;
  stopReason = code;
  lastError = arabicMessage;
  status = 'error';
  qrDataUrl = null;
  connectedPhone = null;
  displayName = null;
  if (wipeAuth) {
    clearAuthCredsKeepLogs();
    savedMeta = {phone: null, displayName: null, connectedAt: null};
  }
  if (bulkState === 'running') {
    bulkState = 'paused';
    bulkLastError = arabicMessage;
  }
}

async function startWhatsAppConnection(
  forceFreshQr = false,
  preferredPhone?: string | null,
): Promise<void> {
  if (connectInFlight) return;
  if (status === 'connected' && sock && !forceFreshQr) return;

  connectInFlight = true;
  manualDisconnect = false;
  clearReconnectTimer();

  if (forceFreshQr) {
    reconnectAttempts = 0;
    stopReason = null;
    lastError = null;
  }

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
      clearAuthCredsKeepLogs();
      savedMeta = {
        phone: preferredPhone ?? savedMeta.phone ?? null,
        displayName: null,
        connectedAt: null,
      };
      if (savedMeta.phone) {
        saveSystemMeta(savedMeta);
      }
      qrDataUrl = null;
      connectedPhone = null;
      displayName = null;
    } else if (preferredPhone) {
      savedMeta = {...savedMeta, phone: preferredPhone};
      saveSystemMeta(savedMeta);
    }

    ensureSessionDir();
    status = 'connecting';
    qrDataUrl = null;

    const {state, saveCreds} = await useMultiFileAuthState(SESSION_DIR);

    let version: [number, number, number] | undefined;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch (verErr) {
      if (isCertificateExpiredError(verErr)) {
        stopWithFatalError(
          'certificate_expired',
          'تم إيقاف الاتصال فوراً بسبب عدم تطابق تاريخ ووقت النظام (certificate has expired). اضبط التاريخ والوقت على الجهاز/الخادم ثم أعد المحاولة.',
          false,
        );
        return;
      }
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
            stopReason = null;
            lastError = null;
          })
          .catch(() => {
            status = 'error';
            lastError = 'تعذر إنشاء صورة الباركود، يرجى المحاولة مرة أخرى.';
          });
      }

      if (connection === 'open') {
        status = 'connected';
        qrDataUrl = null;
        stopReason = null;
        lastError = null;
        reconnectAttempts = 0;
        connectedPhone = extractPhoneFromJid(socket.user?.id);
        displayName = socket.user?.name || null;

        savedMeta = {
          phone: connectedPhone,
          displayName,
          connectedAt: new Date().toISOString(),
        };
        saveSystemMeta(savedMeta);
      }

      if (connection === 'close') {
        const err = lastDisconnect?.error;
        const boomError = err as {output?: {statusCode?: number}} | undefined;
        const statusCode = boomError?.output?.statusCode;

        connectedPhone = null;
        displayName = null;
        sock = null;

        if (manualDisconnect) {
          status = 'disconnected';
          qrDataUrl = null;
          return;
        }

        // 1) Certificate / clock mismatch -> immediate stop
        if (isCertificateExpiredError(err)) {
          stopWithFatalError(
            'certificate_expired',
            'تم إيقاف الاتصال فوراً بسبب عدم تطابق تاريخ ووقت النظام (certificate has expired). اضبط التاريخ والوقت الصحيحين ثم أعد المحاولة.',
            false,
          );
          return;
        }

        // 2) connectionReplaced (440) -> opened in another browser/device -> immediate stop
        if (statusCode === DisconnectReason.connectionReplaced || statusCode === 440) {
          stopWithFatalError(
            'connection_replaced',
            'تم إيقاف الاتصال لأن جلسة واتساب فُتحت من متصفح أو جهاز آخر (connectionReplaced - 440). أغلق الجلسة الأخرى أو أعد الربط بالباركود.',
            false,
          );
          return;
        }

        // 3) badSession (500) -> corrupted session -> immediate stop
        if (statusCode === DisconnectReason.badSession || statusCode === 500) {
          stopWithFatalError(
            'bad_session',
            'تم إيقاف الاتصال بسبب تلف ملف جلسة واتساب (badSession - 500). اضغط «توليد باركود جديد» لإعادة الربط بشكل نظيف.',
            false,
          );
          return;
        }

        // 4) loggedOut (401) -> logged out from phone -> clear session & stop
        if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
          stopWithFatalError(
            'logged_out',
            'تم تسجيل الخروج من جلسة واتساب على هاتفك. يرجى مسح باركود جديد للاتصال.',
            true,
          );
          return;
        }

        // 5) Transient drop -> bounded exponential backoff (MAX 4 attempts)
        if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          const attemptIndex = reconnectAttempts;
          reconnectAttempts += 1;
          const delayMs = RECONNECT_BACKOFF_MS[attemptIndex] ?? 24_000;
          status = 'connecting';
          stopReason = null;
          lastError = `انقطع الاتصال مؤقتاً — جاري إعادة المحاولة (${reconnectAttempts} من ${MAX_RECONNECT_ATTEMPTS}) خلال ${Math.round(delayMs / 1000)} ثوانٍ...`;
          reconnectTimer = setTimeout(() => {
            void startWhatsAppConnection(false);
          }, delayMs);
        } else {
          stopWithFatalError(
            'max_retries',
            `تم إيقاف إعادة الاتصال التلقائي بعد ${MAX_RECONNECT_ATTEMPTS} محاولات فاشلة لحماية الجلسة. تحقق من اتصال الإنترنت أو اضغط «إعادة الاتصال».`,
            false,
          );
        }
      }
    });
  } catch (err) {
    if (isCertificateExpiredError(err)) {
      stopWithFatalError(
        'certificate_expired',
        'تم إيقاف الاتصال فوراً بسبب عدم تطابق تاريخ ووقت النظام (certificate has expired). اضبط التاريخ والوقت ثم أعد المحاولة.',
        false,
      );
    } else {
      status = 'error';
      qrDataUrl = null;
      lastError = 'تعذر بدء اتصال واتساب من هذا الخادم حالياً.';
    }
  } finally {
    connectInFlight = false;
  }
}

async function disconnectWhatsApp(clearCreds = true): Promise<void> {
  manualDisconnect = true;
  clearReconnectTimer();
  reconnectAttempts = 0;
  stopReason = null;

  if (bulkState === 'running' || bulkState === 'paused') {
    cancelBulkCampaign();
  }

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
  if (clearCreds) {
    clearAuthCredsKeepLogs();
    savedMeta = {phone: null, displayName: null, connectedAt: null};
  }
  status = 'disconnected';
  qrDataUrl = null;
  connectedPhone = null;
  displayName = null;
  lastError = null;
}

async function sendSingleWhatsAppText(
  rawPhone: string,
  text: string,
): Promise<{ok: true; messageId: string | null; digits: string} | {ok: false; code: string; error: string; digits: string | null}> {
  const digits = normalizePhoneDigits(rawPhone);
  if (!digits) {
    return {ok: false, code: 'INVALID_PHONE', error: 'رقم الهاتف غير صالح.', digits: null};
  }
  if (status !== 'connected' || !sock) {
    return {
      ok: false,
      code: 'NOT_CONNECTED',
      error: 'واتساب غير متصل حالياً. امسح الباركود أولاً.',
      digits,
    };
  }

  try {
    const candidateJid = `${digits}@s.whatsapp.net`;
    let targetJid = candidateJid;
    try {
      const lookup = await sock.onWhatsApp(candidateJid);
      const match = Array.isArray(lookup) ? lookup[0] : undefined;
      if (match && match.exists === false) {
        return {
          ok: false,
          code: 'NOT_ON_WHATSAPP',
          error: 'الرقم غير مسجل على واتساب.',
          digits,
        };
      }
      if (match?.jid) {
        targetJid = match.jid;
      }
    } catch {
      // Fall back to standard JID if onWhatsApp check temporarily fails
    }

    const sent = await sock.sendMessage(targetJid, {text});
    return {ok: true, messageId: sent?.key?.id || null, digits};
  } catch (err) {
    if (isCertificateExpiredError(err)) {
      stopWithFatalError(
        'certificate_expired',
        'تم إيقاف الإرسال بسبب عدم تطابق تاريخ ووقت النظام (certificate has expired).',
        false,
      );
      return {
        ok: false,
        code: 'CERT_EXPIRED',
        error: 'عدم تطابق تاريخ ووقت النظام (certificate has expired).',
        digits,
      };
    }
    return {
      ok: false,
      code: 'SEND_FAILED',
      error: 'فشل إرسال الرسالة، تأكد من استقرار اتصال واتساب.',
      digits,
    };
  }
}

// ---------------------------------------------------------------------------
// Server-Side Bulk Campaign Queue (Pause / Resume / Cancel / Retry Failed)
// ---------------------------------------------------------------------------
let bulkCampaignId: string | null = null;
let bulkState: BulkState = 'idle';
let bulkQueue: BulkQueueItem[] = [];
let bulkTotal = 0;
let bulkSent = 0;
let bulkFailed = 0;
let bulkCancelled = 0;
let bulkDelayMs = 2500;
let bulkCurrentPhone: string | null = null;
let bulkCurrentName: string | null = null;
let bulkStartedAt: string | null = null;
let bulkFinishedAt: string | null = null;
let bulkLastError: string | null = null;
let bulkTimer: ReturnType<typeof setTimeout> | null = null;

function clearBulkTimer(): void {
  if (bulkTimer) {
    clearTimeout(bulkTimer);
    bulkTimer = null;
  }
}

function getBulkSnapshot(): BulkCampaignSnapshot {
  return {
    campaignId: bulkCampaignId,
    state: bulkState,
    total: bulkTotal,
    sent: bulkSent,
    failed: bulkFailed,
    cancelled: bulkCancelled,
    pending: bulkQueue.length,
    delayMs: bulkDelayMs,
    currentPhone: bulkCurrentPhone,
    currentName: bulkCurrentName,
    startedAt: bulkStartedAt,
    finishedAt: bulkFinishedAt,
    lastError: bulkLastError,
  };
}

function cancelBulkCampaign(): void {
  clearBulkTimer();
  const remaining = [...bulkQueue];
  bulkQueue = [];
  for (const item of remaining) {
    bulkCancelled += 1;
    appendMessageLog({
      campaignId: bulkCampaignId,
      phone: item.phone,
      name: item.name,
      message: item.message,
      status: 'cancelled',
      error: 'تم إلغاء الحملة قبل الإرسال.',
      messageId: null,
      source: item.source,
    });
  }
  bulkState = 'cancelled';
  bulkCurrentPhone = null;
  bulkCurrentName = null;
  bulkFinishedAt = new Date().toISOString();
}

function scheduleNextBulkItem(delayOverrideMs?: number): void {
  clearBulkTimer();
  if (bulkState !== 'running') return;
  if (bulkQueue.length === 0) {
    bulkState = 'completed';
    bulkCurrentPhone = null;
    bulkCurrentName = null;
    bulkFinishedAt = new Date().toISOString();
    return;
  }

  const delay = typeof delayOverrideMs === 'number' ? delayOverrideMs : bulkDelayMs;
  bulkTimer = setTimeout(() => {
    void processNextBulkItem();
  }, Math.max(0, delay));
}

async function processNextBulkItem(): Promise<void> {
  if (bulkState !== 'running') return;

  if (status !== 'connected' || !sock) {
    bulkState = 'paused';
    bulkLastError = 'توقفت الحملة مؤقتاً لأن اتصال واتساب غير نشط. أعد الاتصال ثم اضغط «استئناف».';
    return;
  }

  const item = bulkQueue.shift();
  if (!item) {
    bulkState = 'completed';
    bulkCurrentPhone = null;
    bulkCurrentName = null;
    bulkFinishedAt = new Date().toISOString();
    return;
  }

  bulkCurrentPhone = item.phone;
  bulkCurrentName = item.name;
  bulkLastError = null;

  const result = await sendSingleWhatsAppText(item.phone, item.message);
  if (result.ok) {
    bulkSent += 1;
    appendMessageLog({
      campaignId: bulkCampaignId,
      phone: result.digits,
      name: item.name,
      message: item.message,
      status: 'sent',
      error: null,
      messageId: result.messageId,
      source: item.source,
    });
  } else {
    bulkFailed += 1;
    bulkLastError = result.error;
    appendMessageLog({
      campaignId: bulkCampaignId,
      phone: result.digits || item.phone,
      name: item.name,
      message: item.message,
      status: 'failed',
      error: result.error,
      messageId: null,
      source: item.source,
    });
  }

  if (bulkState === 'running') {
    scheduleNextBulkItem();
  }
}

function startBulkCampaign(items: BulkQueueItem[], delayMs: number): void {
  clearBulkTimer();
  bulkCampaignId = `cmp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  bulkQueue = items;
  bulkTotal = items.length;
  bulkSent = 0;
  bulkFailed = 0;
  bulkCancelled = 0;
  bulkDelayMs = Math.min(MAX_BULK_DELAY_MS, Math.max(MIN_BULK_DELAY_MS, Math.round(delayMs)));
  bulkCurrentPhone = null;
  bulkCurrentName = null;
  bulkStartedAt = new Date().toISOString();
  bulkFinishedAt = null;
  bulkLastError = null;
  bulkState = 'running';
  scheduleNextBulkItem(150);
}

// Auto-connect silently on server start/restart when saved session creds exist
if (fs.existsSync(path.join(SESSION_DIR, 'creds.json'))) {
  void startWhatsAppConnection(false);
}

// ---------------------------------------------------------------------------
// Express Application + Shared Vite Dev Server
// ---------------------------------------------------------------------------
async function createServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '128kb'}));

  const apiRouter = express.Router();

  function isAllowedCorsOrigin(origin: string): boolean {
    if (!origin) return false;
    const extraOrigin = (process.env.ALLOWED_CORS_ORIGIN || '').trim();
    if (extraOrigin && origin === extraOrigin) return true;
    try {
      const parsed = new URL(origin);
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol === 'https:') {
        if (host === 'mohamed-rami.pages.dev' || host.endsWith('.mohamed-rami.pages.dev')) {
          return true;
        }
        if (host.endsWith('.run.app')) return true;
      }
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (host === 'localhost' || host === '127.0.0.1')
      ) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  apiRouter.use('/whatsapp', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (origin && isAllowedCorsOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-Firebase-Token, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Public PII-free liveness probe so the admin UI can tell server-down apart from auth errors
  apiRouter.get('/whatsapp/ping', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'whatsapp-gateway',
      configured: Boolean(firebaseConfig),
    });
  });

  apiRouter.use('/whatsapp', (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (req.path === '/ping') {
      next();
      return;
    }
    void requireAdmin(req, res, next);
  });

  apiRouter.get('/whatsapp/status', (_req: AuthedRequest, res: Response) => {
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/connect', (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {fresh?: unknown; phone?: unknown};
    const fresh = Boolean(body.fresh);
    const preferredPhone =
      typeof body.phone === 'string' && body.phone.trim()
        ? normalizePhoneDigits(body.phone)
        : null;
    if (preferredPhone) {
      savedMeta = {...savedMeta, phone: preferredPhone};
      saveSystemMeta(savedMeta);
    }
    void startWhatsAppConnection(fresh, preferredPhone);
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/disconnect', async (_req: AuthedRequest, res: Response) => {
    await disconnectWhatsApp(true);
    res.json({ok: true, ...getGatewaySnapshot()});
  });

  apiRouter.post('/whatsapp/send', async (req: AuthedRequest, res: Response) => {
    const uid = req.adminUid || '';
    if (!checkSingleSendRate(uid)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز حد الإرسال المؤقت. انتظر لحظة ثم حاول مجدداً.',
      });
      return;
    }

    const body = (req.body || {}) as {
      phone?: unknown;
      message?: unknown;
      name?: unknown;
      source?: unknown;
    };
    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const source = body.source === 'auto' ? 'auto' : 'single';

    if (!rawMessage || rawMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_MESSAGE',
        error: 'يجب أن تكون الرسالة بين 1 و2000 حرف.',
      });
      return;
    }

    const result = await sendSingleWhatsAppText(rawPhone, rawMessage);
    if (result.ok) {
      appendMessageLog({
        campaignId: null,
        phone: result.digits,
        name,
        message: rawMessage,
        status: 'sent',
        error: null,
        messageId: result.messageId,
        source,
      });
      res.json({ok: true, messageId: result.messageId, to: result.digits});
      return;
    }

    appendMessageLog({
      campaignId: null,
      phone: result.digits || rawPhone.slice(0, 24),
      name,
      message: rawMessage,
      status: 'failed',
      error: result.error,
      messageId: null,
      source,
    });
    const httpStatus =
      result.code === 'INVALID_PHONE'
        ? 400
        : result.code === 'NOT_CONNECTED'
          ? 409
          : result.code === 'NOT_ON_WHATSAPP'
            ? 404
            : 502;
    res.status(httpStatus).json({ok: false, code: result.code, error: result.error});
  });

  // Bulk campaign routes
  apiRouter.get('/whatsapp/bulk/status', (_req: AuthedRequest, res: Response) => {
    res.json({ok: true, ...getBulkSnapshot()});
  });

  apiRouter.post('/whatsapp/bulk/start', (req: AuthedRequest, res: Response) => {
    if (status !== 'connected' || !sock) {
      res.status(409).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'واتساب غير متصل حالياً. امسح الباركود أولاً قبل بدء الإرسال الجماعي.',
      });
      return;
    }
    if (bulkState === 'running') {
      res.status(409).json({
        ok: false,
        code: 'ALREADY_RUNNING',
        error: 'توجد حملة إرسال جارية بالفعل. أوقفها مؤقتاً أو ألغها أولاً.',
      });
      return;
    }

    const body = (req.body || {}) as {
      recipients?: unknown;
      template?: unknown;
      delayMs?: unknown;
    };
    const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];
    const template = typeof body.template === 'string' ? body.template.trim() : '';
    const delayMs = typeof body.delayMs === 'number' && Number.isFinite(body.delayMs) ? body.delayMs : 2500;

    if (!template || template.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({ok: false, error: 'نص القالب غير صالح (1 - 2000 حرف).'});
      return;
    }
    if (rawRecipients.length === 0 || rawRecipients.length > MAX_BULK_RECIPIENTS) {
      res.status(400).json({
        ok: false,
        error: `عدد المستلمين يجب أن يكون بين 1 و${MAX_BULK_RECIPIENTS}.`,
      });
      return;
    }

    const seenPhones = new Set<string>();
    const items: BulkQueueItem[] = [];
    for (const rawItem of rawRecipients) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const obj = rawItem as {
        phone?: unknown;
        name?: unknown;
        packageName?: unknown;
        amount?: unknown;
        orderId?: unknown;
      };
      const phoneDigits = typeof obj.phone === 'string' ? normalizePhoneDigits(obj.phone) : null;
      if (!phoneDigits || seenPhones.has(phoneDigits)) continue;
      seenPhones.add(phoneDigits);

      const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 120) : '';
      const packageName =
        typeof obj.packageName === 'string' ? obj.packageName.trim().slice(0, 120) : '';
      const amount = typeof obj.amount === 'string' ? obj.amount.trim().slice(0, 80) : '';
      const orderId = typeof obj.orderId === 'string' ? obj.orderId.trim().slice(0, 80) : '';

      const rendered = template
        .replaceAll('{clientName}', name || 'عميلنا العزيز')
        .replaceAll('{packageName}', packageName)
        .replaceAll('{amount}', amount)
        .replaceAll('{orderId}', orderId)
        .trim()
        .slice(0, MAX_MESSAGE_LENGTH);

      if (!rendered) continue;
      items.push({
        id: `q-${crypto.randomBytes(4).toString('hex')}`,
        phone: phoneDigits,
        name,
        message: rendered,
        source: 'bulk',
      });
    }

    if (items.length === 0) {
      res.status(400).json({ok: false, error: 'لم يتم العثور على أرقام صالحة للإرسال.'});
      return;
    }

    startBulkCampaign(items, delayMs);
    res.json({ok: true, ...getBulkSnapshot()});
  });

  apiRouter.post('/whatsapp/bulk/pause', (_req: AuthedRequest, res: Response) => {
    if (bulkState === 'running') {
      clearBulkTimer();
      bulkState = 'paused';
      bulkCurrentPhone = null;
      bulkCurrentName = null;
    }
    res.json({ok: true, ...getBulkSnapshot()});
  });

  apiRouter.post('/whatsapp/bulk/resume', (_req: AuthedRequest, res: Response) => {
    if (status !== 'connected' || !sock) {
      res.status(409).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'أعد اتصال واتساب أولاً ثم اضغط «استئناف».',
      });
      return;
    }
    if (bulkState === 'paused' && bulkQueue.length > 0) {
      bulkState = 'running';
      bulkLastError = null;
      scheduleNextBulkItem(200);
    }
    res.json({ok: true, ...getBulkSnapshot()});
  });

  apiRouter.post('/whatsapp/bulk/cancel', (_req: AuthedRequest, res: Response) => {
    if (bulkState === 'running' || bulkState === 'paused') {
      cancelBulkCampaign();
    }
    res.json({ok: true, ...getBulkSnapshot()});
  });

  // Logs & Retry Failed routes
  apiRouter.get('/whatsapp/logs', (_req: AuthedRequest, res: Response) => {
    res.json({
      ok: true,
      logs: messageLogs,
      counts: {
        total: messageLogs.length,
        sent: messageLogs.filter((l) => l.status === 'sent').length,
        failed: messageLogs.filter((l) => l.status === 'failed').length,
        cancelled: messageLogs.filter((l) => l.status === 'cancelled').length,
      },
    });
  });

  apiRouter.delete('/whatsapp/logs', (_req: AuthedRequest, res: Response) => {
    messageLogs = [];
    persistMessageLogs();
    res.json({ok: true, logs: []});
  });

  apiRouter.post('/whatsapp/logs/retry-failed', (req: AuthedRequest, res: Response) => {
    if (status !== 'connected' || !sock) {
      res.status(409).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'واتساب غير متصل حالياً. امسح الباركود أولاً قبل إعادة الإرسال.',
      });
      return;
    }
    if (bulkState === 'running') {
      res.status(409).json({
        ok: false,
        code: 'ALREADY_RUNNING',
        error: 'توجد حملة إرسال جارية بالفعل. انتظر حتى تنتهي أو أوقفها مؤقتاً.',
      });
      return;
    }

    const body = (req.body || {}) as {ids?: unknown; delayMs?: unknown};
    const requestedIds = Array.isArray(body.ids)
      ? new Set(body.ids.filter((id): id is string => typeof id === 'string'))
      : null;
    const delayMs = typeof body.delayMs === 'number' && Number.isFinite(body.delayMs) ? body.delayMs : 2500;

    const failedLogs = messageLogs.filter(
      (entry) => entry.status === 'failed' && (!requestedIds || requestedIds.has(entry.id)),
    );

    if (failedLogs.length === 0) {
      res.status(400).json({ok: false, error: 'لا توجد رسائل فاشلة لإعادة إرسالها.'});
      return;
    }

    const items: BulkQueueItem[] = [];
    for (const log of failedLogs.slice(0, MAX_BULK_RECIPIENTS)) {
      const digits = normalizePhoneDigits(log.phone);
      if (!digits || !log.message.trim()) continue;
      items.push({
        id: `rt-${crypto.randomBytes(4).toString('hex')}`,
        phone: digits,
        name: log.name,
        message: log.message.slice(0, MAX_MESSAGE_LENGTH),
        source: 'retry',
      });
    }

    if (items.length === 0) {
      res.status(400).json({ok: false, error: 'الرسائل الفاشلة المحددة لا تحتوي على أرقام صالحة.'});
      return;
    }

    startBulkCampaign(items, delayMs);
    res.json({ok: true, ...getBulkSnapshot()});
  });

  // -------------------------------------------------------------------------
  // Public Work-Scoped AI Chat Assistant (/api/chat)
  // -------------------------------------------------------------------------
  apiRouter.use('/chat', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (origin && isAllowedCorsOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  apiRouter.post('/chat', async (req: Request, res: Response) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : req.socket.remoteAddress) || 'unknown';

    if (!checkChatRate(clientIp)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Too many requests. Please wait a moment.',
      });
      return;
    }

    const body = (req.body || {}) as {
      message?: unknown;
      lang?: unknown;
      history?: unknown;
      context?: unknown;
    };

    const lang = body.lang === 'en' ? 'en' : 'ar';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
    if (!message) {
      res.status(400).json({ok: false, code: 'EMPTY_MESSAGE', error: 'Message is required.'});
      return;
    }

    if (!geminiAi) {
      res.status(503).json({
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        error: 'Chat service is temporarily unavailable.',
      });
      return;
    }

    const safeContext =
      typeof body.context === 'string' ? body.context.trim().slice(0, 2200) : '';

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const historyLines = rawHistory
      .filter((item): item is {role?: unknown; text?: unknown} => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const speaker = item.role === 'assistant' ? 'Assistant' : 'Visitor';
        const txt = typeof item.text === 'string' ? item.text.trim().slice(0, 400) : '';
        return txt ? `${speaker}: ${txt}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemInstruction =
      lang === 'ar'
        ? [
            'أنت المساعد الرسمي الذكي لموقع المطور "محمد رامي" (Mohamed Rami — Web Developer).',
            'مهمتك الحصرية: الرد فقط على الأسئلة المتعلقة بخدمات محمد رامي، تطوير المواقع، المنيو الإلكتروني للمطاعم، المتاجر ولوحات التحكم، الباقات والأسعار (بالجنيه المصري ج.م)، طرق الدفع المتاحة (فودافون كاش وإنستاباي فقط — لا يوجد باي بال إطلاقاً)، مدة التنفيذ، المشاريع السابقة، التواصل، والدعم الفني.',
            'قواعد صارمة:',
            '1) إذا سأل الزائر عن أي موضوع خارج إطار العمل والموقع (مثل: الطبخ، الرياضة، السياسة، الدراسة، البرمجة العامة غير المرتبطة بحجز مشروع، كتابة قصص/واجبات، أخبار، نكت، صحة، إلخ)، اعتذر بلطف وبجملة واحدة فقط ووجّهه لسؤالك عن خدمات الموقع أو التواصل مع الدعم الفني.',
            '2) التزم باللباقة والاختصار والوضوح (3-5 أسطر كحد أقصى غالباً). استخدم اللهجة العربية الواضحة والاحترافية.',
            '3) لا تذكر أبداً أنك تعتمد على شركة أو نموذج محدد، ولا تذكر باي بال كوسيلة دفع.',
            '4) استخدم معلومات الموقع التالية كمصدر الحقيقة الوحيد للأسعار والخدمات:',
            safeContext || 'طرق الدفع: فودافون كاش وإنستاباي. واتساب: 01153925722.',
          ].join('\n')
        : [
            'You are the official smart work assistant on the portfolio website of Mohamed Rami (Web Developer).',
            'Your EXCLUSIVE purpose: answer ONLY questions related to Mohamed Rami’s web development services, restaurant digital menus, business sites, dashboards, packages and pricing, accepted payment methods (Vodafone Cash and InstaPay ONLY — PayPal is NOT supported), delivery timelines, past projects, booking process, contact info, and technical support.',
            'Strict rules:',
            '1) If the visitor asks anything outside this website/work scope (recipes, sports, politics, homework, general coding tutorials, jokes, news, medical advice, etc.), politely decline in one short sentence and invite them to ask about Mohamed Rami’s services or packages.',
            '2) Keep replies concise, helpful, and friendly (around 2-5 short lines).',
            '3) Never claim to be powered by a specific third-party vendor or model, and never mention PayPal as an available payment method.',
            '4) Rely on the following live website context as your source of truth:',
            safeContext || 'Payment methods: Vodafone Cash & InstaPay. WhatsApp: 01153925722.',
          ].join('\n');

    const prompt = historyLines
      ? `${historyLines}\nVisitor: ${message}`
      : message;

    try {
      const interaction = await geminiAi.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: prompt,
      });

      const reply = extractInteractionText(interaction);
      if (!reply) {
        res.status(502).json({ok: false, code: 'EMPTY_REPLY', error: 'No response generated.'});
        return;
      }

      res.json({ok: true, reply});
    } catch {
      res.status(502).json({
        ok: false,
        code: 'AI_ERROR',
        error: 'Could not process the message right now.',
      });
    }
  });

  app.use('/api', apiRouter);

  const httpServer = http.createServer(app);

  // Attach Vite WebSocket server to httpServer so @vite/client never falls back to port 24678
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
    const distDir = path.resolve(BASE_DIR, 'dist');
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
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void createServer();
