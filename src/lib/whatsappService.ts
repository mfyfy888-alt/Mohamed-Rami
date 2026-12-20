import {Timestamp, doc, getDoc, serverTimestamp, setDoc} from 'firebase/firestore';
import type {LocalizedText} from '../data/portfolioData';
import {OperationType, auth, db, handleFirestoreError} from './firebase';
import type {PaymentMethod, PaymentRequestDoc} from './paymentService';

export type WhatsAppTemplateKey = 'verified' | 'completed' | 'rejected' | 'followUp';

export interface WhatsAppSettingsDoc {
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

export interface WhatsAppGatewaySnapshot {
  status: WhatsAppGatewayStatus;
  qrDataUrl: string | null;
  phone: string | null;
  displayName: string | null;
  lastError: string | null;
  hasSavedSession?: boolean;
}

export interface WhatsAppSendResult {
  ok: boolean;
  messageId?: string | null;
  code?: string;
  error?: string;
}

export const DEFAULT_WHATSAPP_SETTINGS: WhatsAppSettingsDoc = {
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
  instapay: {ar: 'إنستاباي', en: 'InstaPay'},
  paypal: {ar: 'باي بال', en: 'PayPal'},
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

export function buildWhatsAppFallbackUrl(phone: string, message: string): string {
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
  try {
    await setDoc(doc(db, 'settings', 'whatsapp'), {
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
// Authenticated Server Gateway API calls (/api/whatsapp/*)
// ---------------------------------------------------------------------------
async function getAuthHeaders(): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchWhatsAppGatewayStatus(): Promise<WhatsAppGatewaySnapshot> {
  try {
    const headers = await getAuthHeaders();
    if (!headers) {
      return {
        status: 'unavailable',
        qrDataUrl: null,
        phone: null,
        displayName: null,
        lastError: 'Sign in required.',
      };
    }
    const res = await fetch('/api/whatsapp/status', {method: 'GET', headers});
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return {
        status: 'unavailable',
        qrDataUrl: null,
        phone: null,
        displayName: null,
        lastError: null,
      };
    }
    const data = (await res.json()) as Partial<WhatsAppGatewaySnapshot>;
    return {
      status: data.status || 'disconnected',
      qrDataUrl: data.qrDataUrl || null,
      phone: data.phone || null,
      displayName: data.displayName || null,
      lastError: data.lastError || null,
      hasSavedSession: Boolean(data.hasSavedSession),
    };
  } catch {
    return {
      status: 'unavailable',
      qrDataUrl: null,
      phone: null,
      displayName: null,
      lastError: null,
    };
  }
}

export async function connectWhatsAppGateway(fresh = false): Promise<WhatsAppGatewaySnapshot> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('NOT_AUTHENTICATED');
  }
  const res = await fetch('/api/whatsapp/connect', {
    method: 'POST',
    headers,
    body: JSON.stringify({fresh}),
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    return {
      status: 'unavailable',
      qrDataUrl: null,
      phone: null,
      displayName: null,
      lastError: null,
    };
  }
  const data = (await res.json()) as Partial<WhatsAppGatewaySnapshot>;
  return {
    status: data.status || 'connecting',
    qrDataUrl: data.qrDataUrl || null,
    phone: data.phone || null,
    displayName: data.displayName || null,
    lastError: data.lastError || null,
    hasSavedSession: Boolean(data.hasSavedSession),
  };
}

export async function disconnectWhatsAppGateway(): Promise<WhatsAppGatewaySnapshot> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('NOT_AUTHENTICATED');
  }
  const res = await fetch('/api/whatsapp/disconnect', {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    throw new Error('DISCONNECT_FAILED');
  }
  return {
    status: 'disconnected',
    qrDataUrl: null,
    phone: null,
    displayName: null,
    lastError: null,
    hasSavedSession: false,
  };
}

export async function sendWhatsAppBackgroundMessage(
  phone: string,
  message: string,
): Promise<WhatsAppSendResult> {
  try {
    const headers = await getAuthHeaders();
    if (!headers) {
      return {ok: false, code: 'NOT_AUTHENTICATED', error: 'Sign in required.'};
    }
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers,
      body: JSON.stringify({phone, message}),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        code: 'GATEWAY_UNAVAILABLE',
        error: 'Background WhatsApp server is not available on this host.',
      };
    }
    const data = (await res.json()) as WhatsAppSendResult;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        code: data.code || 'SEND_FAILED',
        error: data.error || 'Failed to send message.',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      code: 'GATEWAY_UNAVAILABLE',
      error: 'Could not reach the WhatsApp background server.',
    };
  }
}
