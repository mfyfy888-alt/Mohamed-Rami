import {Timestamp, doc, getDoc, serverTimestamp, setDoc} from 'firebase/firestore';
import type {LocalizedText} from '../data/portfolioData';
import {OperationType, auth, db, handleFirestoreError} from './firebase';
import type {PaymentMethod, PaymentRequestDoc} from './paymentService';

export type WhatsAppTemplateKey = 'verified' | 'completed' | 'rejected' | 'followUp';

export interface WhatsAppSettingsDoc {
  systemPhone?: string;
  autoSendOnStatusChange: boolean;
  verifiedTemplate: LocalizedText;
  completedTemplate: LocalizedText;
  rejectedTemplate: LocalizedText;
  followUpTemplate: LocalizedText;
  updatedAt?: Timestamp | null;
}

export type WhatsAppGatewayStatus =
  | 'disconnected'
  | 'connecting'
  | 'qr'
  | 'connected'
  | 'error'
  | 'unavailable';

export type StopReasonCode =
  | 'connection_replaced'
  | 'bad_session'
  | 'certificate_expired'
  | 'logged_out'
  | 'max_retries'
  | null;

export interface WhatsAppGatewaySnapshot {
  status: WhatsAppGatewayStatus;
  qrDataUrl: string | null;
  phone: string | null;
  displayName: string | null;
  savedPhone: string | null;
  savedDisplayName: string | null;
  savedConnectedAt: string | null;
  reconnectAttempts: number;
  maxReconnectAttempts: number;
  stopReason: StopReasonCode;
  lastError: string | null;
  hasSavedSession: boolean;
}

export interface WhatsAppSendResult {
  ok: boolean;
  messageId?: string | null;
  code?: string;
  error?: string;
}

export type BulkState = 'idle' | 'running' | 'paused' | 'completed' | 'cancelled';

export interface BulkRecipientInput {
  phone: string;
  name?: string;
  packageName?: string;
  amount?: string;
  orderId?: string;
}

export interface BulkCampaignSnapshot {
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

export type LogEntryStatus = 'sent' | 'failed' | 'cancelled';

export interface MessageLogEntry {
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

export interface MessageLogsResponse {
  ok: boolean;
  logs: MessageLogEntry[];
  counts: {
    total: number;
    sent: number;
    failed: number;
    cancelled: number;
  };
  unavailable?: boolean;
}

export const DEFAULT_WHATSAPP_SETTINGS: WhatsAppSettingsDoc = {
  systemPhone: '',
  autoSendOnStatusChange: true,
  verifiedTemplate: {
    ar: 'أهلاً {clientName}، تم تأكيد الدفع ({amount} عبر {method}) وتفعيل باقة "{packageName}" بنجاح!\nيمكنك متابعة حالة التفعيل مباشرة من هنا:\n{trackingUrl}\nرقم الطلب: {orderId}',
    en: 'Hi {clientName}, your payment ({amount} via {method}) has been verified and your "{packageName}" package is now active!\nTrack your status live here:\n{trackingUrl}\nOrder ID: {orderId}',
  },
  completedTemplate: {
    ar: 'أهلاً {clientName}، تم تنفيذ مشروعك لباقة "{packageName}" بنجاح وتم إلغاء تفعيل الخطة المنتهية.\nسعدت جداً بالتعامل معك، وأتمنى لك كل التوفيق!\nتفاصيل الطلب: {trackingUrl}',
    en: 'Hi {clientName}, your "{packageName}" project has been successfully completed and the plan has been deactivated.\nIt was a pleasure working with you!\nOrder details: {trackingUrl}',
  },
  rejectedTemplate: {
    ar: 'أهلاً {clientName}، بخصوص طلب باقة "{packageName}" (رقم الطلب: {orderId})، لم نتمكن من تأكيد التحويل الحالي. يرجى مراجعة بيانات العملية أو إرسال صورة واضحة للتحويل وسنساعدك فوراً.',
    en: 'Hi {clientName}, regarding your "{packageName}" order ({orderId}), we could not verify the submitted transfer. Please double-check the transaction details or reply with a clear receipt screenshot.',
  },
  followUpTemplate: {
    ar: 'أهلاً {clientName}، أتابع معك بخصوص طلب باقة "{packageName}" (رقم الطلب: {orderId}). لو لديك أي تفاصيل أو استفسارات جاهز لمساعدتك فوراً.',
    en: 'Hi {clientName}, following up regarding your "{packageName}" order ({orderId}). Let me know if you have any details or questions!',
  },
};

export const TEMPLATE_VARIABLES = [
  '{clientName}',
  '{packageName}',
  '{amount}',
  '{method}',
  '{orderId}',
  '{trackingUrl}',
] as const;

const METHOD_NAMES: Record<PaymentMethod, LocalizedText> = {
  vodafone_cash: {ar: 'فودافون كاش', en: 'Vodafone Cash'},
  etisalat_cash: {ar: 'اتصالات كاش', en: 'Etisalat Cash'},
  instapay: {ar: 'إنستاباي', en: 'InstaPay'},
};

export function renderWhatsAppTemplate(
  template: string,
  req: Pick<PaymentRequestDoc, 'id' | 'clientName' | 'packageName' | 'amount' | 'method'>,
  lang: 'ar' | 'en',
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const trackingUrl = `${origin}/?order=${req.id}#packages`;
  const amountLabel = req.amount?.trim() || (lang === 'ar' ? 'المبلغ المتفق عليه' : 'agreed amount');

  return template
    .replaceAll('{clientName}', req.clientName || '')
    .replaceAll('{packageName}', req.packageName?.[lang] || req.packageName?.ar || '')
    .replaceAll('{amount}', amountLabel)
    .replaceAll('{method}', METHOD_NAMES[req.method]?.[lang] || req.method)
    .replaceAll('{orderId}', req.id)
    .replaceAll('{trackingUrl}', trackingUrl)
    .trim();
}

export function getTemplateByKey(
  settings: WhatsAppSettingsDoc,
  key: WhatsAppTemplateKey,
): LocalizedText {
  switch (key) {
    case 'verified':
      return settings.verifiedTemplate;
    case 'completed':
      return settings.completedTemplate;
    case 'rejected':
      return settings.rejectedTemplate;
    case 'followUp':
      return settings.followUpTemplate;
  }
}

export function normalizeWaPhone(raw: string): string {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `2${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeWaPhone(phone);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// ---------------------------------------------------------------------------
// Firestore persistence for /settings/whatsapp (Admin only)
// ---------------------------------------------------------------------------
function readLocalized(raw: unknown, fallback: LocalizedText): LocalizedText {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return {
      ar: typeof obj.ar === 'string' && obj.ar.trim() ? obj.ar : fallback.ar,
      en: typeof obj.en === 'string' && obj.en.trim() ? obj.en : fallback.en,
    };
  }
  return fallback;
}

export async function fetchWhatsAppSettingsAdmin(): Promise<WhatsAppSettingsDoc> {
  const path = 'settings/whatsapp';
  try {
    const snap = await getDoc(doc(db, 'settings', 'whatsapp'));
    if (!snap.exists()) return DEFAULT_WHATSAPP_SETTINGS;
    const data = snap.data() as Record<string, unknown>;
    return {
      systemPhone:
        typeof data.systemPhone === 'string' ? data.systemPhone.replace(/[^\d]/g, '').slice(0, 20) : '',
      autoSendOnStatusChange:
        typeof data.autoSendOnStatusChange === 'boolean' ? data.autoSendOnStatusChange : true,
      verifiedTemplate: readLocalized(data.verifiedTemplate, DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate),
      completedTemplate: readLocalized(
        data.completedTemplate,
        DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
      ),
      rejectedTemplate: readLocalized(data.rejectedTemplate, DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate),
      followUpTemplate: readLocalized(data.followUpTemplate, DEFAULT_WHATSAPP_SETTINGS.followUpTemplate),
      updatedAt: (data.updatedAt as Timestamp) ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWhatsAppSettingsAdmin(
  settings: Omit<WhatsAppSettingsDoc, 'updatedAt'>,
): Promise<void> {
  const path = 'settings/whatsapp';
  const clampPair = (pair: LocalizedText, fallback: LocalizedText): LocalizedText => ({
    ar: (pair.ar.trim() || fallback.ar).slice(0, 1500),
    en: (pair.en.trim() || fallback.en).slice(0, 1500),
  });
  const sanitizedPhone = normalizeWaPhone(settings.systemPhone || '').slice(0, 20);
  try {
    await setDoc(doc(db, 'settings', 'whatsapp'), {
      systemPhone: sanitizedPhone,
      autoSendOnStatusChange: Boolean(settings.autoSendOnStatusChange),
      verifiedTemplate: clampPair(settings.verifiedTemplate, DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate),
      completedTemplate: clampPair(
        settings.completedTemplate,
        DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
      ),
      rejectedTemplate: clampPair(settings.rejectedTemplate, DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate),
      followUpTemplate: clampPair(settings.followUpTemplate, DEFAULT_WHATSAPP_SETTINGS.followUpTemplate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Authenticated Baileys Gateway API Client (/api/whatsapp/*)
// ---------------------------------------------------------------------------
const EMPTY_GATEWAY: WhatsAppGatewaySnapshot = {
  status: 'unavailable',
  qrDataUrl: null,
  phone: null,
  displayName: null,
  savedPhone: null,
  savedDisplayName: null,
  savedConnectedAt: null,
  reconnectAttempts: 0,
  maxReconnectAttempts: 4,
  stopReason: null,
  lastError: null,
  hasSavedSession: false,
};

export const EMPTY_BULK: BulkCampaignSnapshot = {
  campaignId: null,
  state: 'idle',
  total: 0,
  sent: 0,
  failed: 0,
  cancelled: 0,
  pending: 0,
  delayMs: 2500,
  currentPhone: null,
  currentName: null,
  startedAt: null,
  finishedAt: null,
  lastError: null,
};

const GATEWAY_URL_STORAGE_KEY = 'mr_wa_gateway_url';

export function normalizeGatewayBaseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getWhatsAppGatewayBaseUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(GATEWAY_URL_STORAGE_KEY);
      if (saved) {
        const normalized = normalizeGatewayBaseUrl(saved);
        if (normalized) return normalized;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  const envUrl = String(import.meta.env.VITE_WHATSAPP_GATEWAY_URL || '').trim();
  if (envUrl) {
    const normalized = normalizeGatewayBaseUrl(envUrl);
    if (normalized) return normalized;
  }
  return '';
}

export function setWhatsAppGatewayBaseUrl(raw: string): {ok: boolean; url: string} {
  const normalized = normalizeGatewayBaseUrl(raw);
  if (normalized === null) {
    return {ok: false, url: ''};
  }
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(GATEWAY_URL_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(GATEWAY_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return {ok: true, url: normalized};
}

function resolveApiUrl(path: string): string {
  const base = getWhatsAppGatewayBaseUrl();
  return base ? `${base}${path}` : path;
}

export async function pingWhatsAppGateway(customBaseUrl?: string): Promise<boolean> {
  try {
    const base =
      customBaseUrl !== undefined ? normalizeGatewayBaseUrl(customBaseUrl) : getWhatsAppGatewayBaseUrl();
    if (base === null) return false;
    const target = base ? `${base}/api/whatsapp/ping` : '/api/whatsapp/ping';
    const res = await fetch(target, {
      method: 'GET',
      cache: 'no-store',
      credentials: base ? 'omit' : 'same-origin',
    });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return false;
    const data = (await res.json()) as {ok?: boolean; service?: string};
    return Boolean(data.ok && data.service === 'whatsapp-gateway');
  } catch {
    return false;
  }
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken(forceRefresh);
  return {
    Authorization: `Bearer ${token}`,
    'X-Firebase-Token': token,
    'Content-Type': 'application/json',
  };
}

async function fetchWithAuth(
  url: string,
  init: Omit<RequestInit, 'headers'> = {},
): Promise<Response | null> {
  let headers = await getAuthHeaders(false);
  if (!headers) return null;
  const target = resolveApiUrl(url);
  const isCrossOrigin = target.startsWith('http://') || target.startsWith('https://');
  const credentials: RequestCredentials = isCrossOrigin ? 'omit' : 'same-origin';

  let res = await fetch(target, {
    ...init,
    headers,
    cache: 'no-store',
    credentials,
  });
  if (res.status === 401 || res.status === 403) {
    headers = await getAuthHeaders(true);
    if (headers) {
      res = await fetch(target, {
        ...init,
        headers,
        cache: 'no-store',
        credentials,
      });
    }
  }
  return res;
}

function parseGateway(data: Partial<WhatsAppGatewaySnapshot>): WhatsAppGatewaySnapshot {
  return {
    status: data.status || 'disconnected',
    qrDataUrl: data.qrDataUrl || null,
    phone: data.phone || null,
    displayName: data.displayName || null,
    savedPhone: data.savedPhone || null,
    savedDisplayName: data.savedDisplayName || null,
    savedConnectedAt: data.savedConnectedAt || null,
    reconnectAttempts: typeof data.reconnectAttempts === 'number' ? data.reconnectAttempts : 0,
    maxReconnectAttempts:
      typeof data.maxReconnectAttempts === 'number' ? data.maxReconnectAttempts : 4,
    stopReason: data.stopReason || null,
    lastError: data.lastError || null,
    hasSavedSession: Boolean(data.hasSavedSession),
  };
}

async function parseGatewayResponse(res: Response | null): Promise<WhatsAppGatewaySnapshot> {
  if (!res) {
    return {
      ...EMPTY_GATEWAY,
      status: 'error',
      lastError: 'لم يتم العثور على جلسة تسجيل دخول حالية. أعد تسجيل الدخول إلى لوحة التحكم.',
    };
  }
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    const hasCustomGateway = Boolean(getWhatsAppGatewayBaseUrl());
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isStaticPages =
      host.endsWith('.pages.dev') || host.endsWith('.netlify.app') || host.endsWith('.vercel.app');
    return {
      ...EMPTY_GATEWAY,
      status: 'unavailable',
      lastError: isStaticPages && !hasCustomGateway
        ? 'النسخة الحالية على Cloudflare Pages (استضافة ثابتة بدون خادم واتساب). افتح لوحة التحكم من رابط السيرفر المباشر لتوليد الباركود.'
        : 'خادم واتساب غير متاح حالياً. تأكد من تشغيل السيرفر ثم أعد المحاولة.',
    };
  }
  const data = (await res.json()) as Partial<WhatsAppGatewaySnapshot> & {
    ok?: boolean;
    error?: string;
    code?: string;
  };
  if (!res.ok || data.ok === false) {
    return {
      ...EMPTY_GATEWAY,
      status: 'error',
      lastError: data.error || `تعذر الاتصال بواجهة واتساب (HTTP ${res.status}).`,
    };
  }
  return parseGateway(data);
}

export async function fetchWhatsAppGatewayStatus(): Promise<WhatsAppGatewaySnapshot> {
  try {
    const res = await fetchWithAuth('/api/whatsapp/status', {method: 'GET'});
    return await parseGatewayResponse(res);
  } catch {
    return {
      ...EMPTY_GATEWAY,
      status: 'unavailable',
      lastError: 'تعذر الوصول إلى خادم واتساب على هذا الرابط.',
    };
  }
}

export async function connectWhatsAppGateway(
  fresh = false,
  phone?: string,
): Promise<WhatsAppGatewaySnapshot> {
  try {
    const cleanPhone = phone ? normalizeWaPhone(phone) : '';
    const res = await fetchWithAuth('/api/whatsapp/connect', {
      method: 'POST',
      body: JSON.stringify({fresh, ...(cleanPhone ? {phone: cleanPhone} : {})}),
    });
    return await parseGatewayResponse(res);
  } catch {
    return {
      ...EMPTY_GATEWAY,
      status: 'unavailable',
      lastError: 'تعذر الوصول إلى خادم واتساب لبدء الربط.',
    };
  }
}

export async function disconnectWhatsAppGateway(): Promise<WhatsAppGatewaySnapshot> {
  const res = await fetchWithAuth('/api/whatsapp/disconnect', {method: 'POST'});
  if (!res) throw new Error('NOT_AUTHENTICATED');
  if (!res.ok) throw new Error('DISCONNECT_FAILED');
  const data = (await res.json()) as Partial<WhatsAppGatewaySnapshot>;
  return parseGateway(data);
}

export async function sendWhatsAppBackgroundMessage(
  phone: string,
  message: string,
  options?: {name?: string; source?: 'single' | 'auto'},
): Promise<WhatsAppSendResult> {
  try {
    const res = await fetchWithAuth('/api/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify({
        phone,
        message,
        name: options?.name || '',
        source: options?.source || 'single',
      }),
    });
    if (!res) return {ok: false, code: 'NOT_AUTHENTICATED', error: 'Sign in required.'};
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        code: 'GATEWAY_UNAVAILABLE',
        error: 'خادم واتساب غير متاح في هذه البيئة.',
      };
    }
    const data = (await res.json()) as WhatsAppSendResult;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        code: data.code || 'SEND_FAILED',
        error: data.error || 'فشل إرسال الرسالة.',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      code: 'GATEWAY_UNAVAILABLE',
      error: 'تعذر الوصول إلى خادم واتساب.',
    };
  }
}

// Bulk Campaign API
export async function fetchBulkCampaignStatus(): Promise<BulkCampaignSnapshot | null> {
  try {
    const res = await fetchWithAuth('/api/whatsapp/bulk/status', {method: 'GET'});
    if (!res) return null;
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return null;
    const data = (await res.json()) as BulkCampaignSnapshot;
    return data;
  } catch {
    return null;
  }
}

async function postBulkAction(
  endpoint: string,
  payload?: Record<string, unknown>,
): Promise<{ok: boolean; snapshot?: BulkCampaignSnapshot; error?: string}> {
  try {
    const res = await fetchWithAuth(endpoint, {
      method: 'POST',
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res) return {ok: false, error: 'يجب تسجيل الدخول أولاً.'};
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {ok: false, error: 'خادم واتساب غير متاح حالياً.'};
    }
    const data = (await res.json()) as BulkCampaignSnapshot & {ok?: boolean; error?: string};
    if (!res.ok || data.ok === false) {
      return {ok: false, error: data.error || 'تعذر تنفيذ الأمر.'};
    }
    return {ok: true, snapshot: data};
  } catch {
    return {ok: false, error: 'تعذر الاتصال بخادم واتساب.'};
  }
}

export function startBulkCampaign(
  recipients: BulkRecipientInput[],
  template: string,
  delayMs: number,
) {
  return postBulkAction('/api/whatsapp/bulk/start', {recipients, template, delayMs});
}

export function pauseBulkCampaign() {
  return postBulkAction('/api/whatsapp/bulk/pause');
}

export function resumeBulkCampaign() {
  return postBulkAction('/api/whatsapp/bulk/resume');
}

export function cancelBulkCampaign() {
  return postBulkAction('/api/whatsapp/bulk/cancel');
}

export function retryFailedWhatsAppLogs(ids?: string[], delayMs = 2500) {
  return postBulkAction('/api/whatsapp/logs/retry-failed', {
    ...(ids ? {ids} : {}),
    delayMs,
  });
}

export async function fetchWhatsAppLogs(): Promise<MessageLogsResponse> {
  try {
    const res = await fetchWithAuth('/api/whatsapp/logs', {method: 'GET'});
    if (!res) {
      return {ok: false, logs: [], counts: {total: 0, sent: 0, failed: 0, cancelled: 0}, unavailable: true};
    }
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return {ok: false, logs: [], counts: {total: 0, sent: 0, failed: 0, cancelled: 0}, unavailable: true};
    }
    const data = (await res.json()) as MessageLogsResponse;
    return {
      ok: true,
      logs: Array.isArray(data.logs) ? data.logs : [],
      counts: data.counts || {total: 0, sent: 0, failed: 0, cancelled: 0},
    };
  } catch {
    return {ok: false, logs: [], counts: {total: 0, sent: 0, failed: 0, cancelled: 0}, unavailable: true};
  }
}

export async function clearWhatsAppLogs(): Promise<boolean> {
  try {
    const res = await fetchWithAuth('/api/whatsapp/logs', {method: 'DELETE'});
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}
