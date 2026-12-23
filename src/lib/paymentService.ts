import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {SITE_CONFIG, type LocalizedText} from '../data/portfolioData';
import {OperationType, db, handleFirestoreError} from './firebase';
import {cachedFetch, invalidateCache} from './readCache';

const PAYMENT_SETTINGS_CACHE_KEY = 'settings_payment';

export type PaymentMethod = 'vodafone_cash' | 'etisalat_cash' | 'instapay';
export type PaymentRequestStatus = 'pending' | 'verified' | 'rejected' | 'completed';
export type ProjectStage = 'received' | 'design' | 'delivered';

function normalizeProjectStage(raw: unknown): ProjectStage | undefined {
  if (raw === 'received' || raw === 'design' || raw === 'delivered') return raw;
  if (raw === 'development') return 'design';
  return undefined;
}

export interface PaymentSettingsDoc {
  vodafoneEnabled: boolean;
  vodafoneNumber: string;
  vodafoneHolder: string;
  etisalatEnabled: boolean;
  etisalatNumber: string;
  etisalatHolder: string;
  instapayEnabled: boolean;
  instapayHandle: string;
  instapayLink: string;
  instapayHolder: string;
  updatedAt?: Timestamp | null;
}

export interface PaymentRequestInput {
  packageId: string;
  packageName: LocalizedText;
  amount: string;
  method: PaymentMethod;
  clientName: string;
  clientPhone: string;
  senderOrRef: string;
  notes: string;
  receiptImage: string;
  clientUid?: string;
  clientEmail?: string;
  promoCode?: string;
  discountAmount?: string;
}

export interface PaymentRequestDoc extends Omit<PaymentRequestInput, 'receiptImage'> {
  id: string;
  receiptImage?: string;
  status: PaymentRequestStatus;
  projectStage?: ProjectStage;
  deliveryUrl?: string;
  deliveryNotes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PaymentStatusDoc {
  id: string;
  packageId: string;
  packageName: LocalizedText;
  amount: string;
  method: PaymentMethod;
  status: PaymentRequestStatus;
  projectStage?: ProjectStage;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const SAVED_ORDERS_KEY = 'mr_payment_order_ids';

export function getSavedOrderIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(id)).slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

export function saveOrderIdLocal(orderId: string): void {
  try {
    if (!/^[a-zA-Z0-9_\-]+$/.test(orderId)) return;
    const current = getSavedOrderIds().filter((id) => id !== orderId);
    const next = [orderId, ...current].slice(0, 10);
    window.localStorage.setItem(SAVED_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

export function removeSavedOrderIdLocal(orderId: string): void {
  try {
    const next = getSavedOrderIds().filter((id) => id !== orderId);
    window.localStorage.setItem(SAVED_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettingsDoc = {
  vodafoneEnabled: true,
  vodafoneNumber: SITE_CONFIG.contact.phoneDisplay,
  vodafoneHolder: 'Mohamed Rami',
  etisalatEnabled: false,
  etisalatNumber: '',
  etisalatHolder: 'Mohamed Rami',
  instapayEnabled: true,
  instapayHandle: '',
  instapayLink: '',
  instapayHolder: 'Mohamed Rami',
};

function sanitizeSafeExternalUrl(raw: string, maxLen: number): string {
  const value = raw.trim().slice(0, maxLen);
  if (!value) return '';
  if (value.startsWith('https://') || value.startsWith('http://')) return value;
  return '';
}

function sanitizePhoneDigits(raw: string, maxLen: number): string {
  return raw.replace(/[^0-9+]/g, '').slice(0, maxLen);
}

export async function fetchPaymentSettings(options?: {
  force?: boolean;
}): Promise<PaymentSettingsDoc | null> {
  const path = 'settings/payment';
  return cachedFetch(
    PAYMENT_SETTINGS_CACHE_KEY,
    async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'payment'));
        if (!snap.exists()) return null;
        const data = snap.data() as Record<string, unknown>;
        return {
          vodafoneEnabled: Boolean(data.vodafoneEnabled),
          vodafoneNumber: String(data.vodafoneNumber || ''),
          vodafoneHolder: String(data.vodafoneHolder || ''),
          etisalatEnabled: Boolean(data.etisalatEnabled),
          etisalatNumber: String(data.etisalatNumber || ''),
          etisalatHolder: String(data.etisalatHolder || ''),
          instapayEnabled: Boolean(data.instapayEnabled),
          instapayHandle: String(data.instapayHandle || ''),
          instapayLink: String(data.instapayLink || ''),
          instapayHolder: String(data.instapayHolder || ''),
          updatedAt: (data.updatedAt as Timestamp) ?? null,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    {force: options?.force},
  );
}

export function subscribePaymentSettings(
  onUpdate: (settings: PaymentSettingsDoc | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'settings', 'payment'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      invalidateCache(PAYMENT_SETTINGS_CACHE_KEY);
      onUpdate({
        vodafoneEnabled: Boolean(data.vodafoneEnabled),
        vodafoneNumber: String(data.vodafoneNumber || ''),
        vodafoneHolder: String(data.vodafoneHolder || ''),
        etisalatEnabled: Boolean(data.etisalatEnabled),
        etisalatNumber: String(data.etisalatNumber || ''),
        etisalatHolder: String(data.etisalatHolder || ''),
        instapayEnabled: Boolean(data.instapayEnabled),
        instapayHandle: String(data.instapayHandle || ''),
        instapayLink: String(data.instapayLink || ''),
        instapayHolder: String(data.instapayHolder || ''),
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      });
    },
    () => {
      // Gracefully keep current settings on transient snapshot errors
    },
  );
}

export async function savePaymentSettingsAdmin(
  settings: Omit<PaymentSettingsDoc, 'updatedAt'>,
): Promise<void> {
  const path = 'settings/payment';
  try {
    await setDoc(doc(db, 'settings', 'payment'), {
      vodafoneEnabled: Boolean(settings.vodafoneEnabled),
      vodafoneNumber: sanitizePhoneDigits(settings.vodafoneNumber, 20),
      vodafoneHolder: settings.vodafoneHolder.trim().slice(0, 100),
      etisalatEnabled: Boolean(settings.etisalatEnabled),
      etisalatNumber: sanitizePhoneDigits(settings.etisalatNumber, 20),
      etisalatHolder: settings.etisalatHolder.trim().slice(0, 100),
      instapayEnabled: Boolean(settings.instapayEnabled),
      instapayHandle: settings.instapayHandle.trim().slice(0, 120),
      instapayLink: sanitizeSafeExternalUrl(settings.instapayLink, 300),
      instapayHolder: settings.instapayHolder.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    invalidateCache(PAYMENT_SETTINGS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitPaymentRequest(input: PaymentRequestInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8);
  const requestId = `pay-${Date.now()}-${rand}`;
  const path = `paymentRequests/${requestId}`;

  const cleanPackageId = input.packageId.trim().slice(0, 80) || 'custom';
  const cleanPackageName: LocalizedText = {
    ar: input.packageName.ar.trim().slice(0, 120) || 'Package',
    en: input.packageName.en.trim().slice(0, 120) || 'Package',
  };
  const cleanAmount = input.amount.trim().slice(0, 80);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const cleanReceipt = input.receiptImage.trim();
    if (
      cleanReceipt.length < 50 ||
      cleanReceipt.length > 220000 ||
      (!cleanReceipt.startsWith('data:image/webp;base64,') &&
        !cleanReceipt.startsWith('data:image/jpeg;base64,') &&
        !cleanReceipt.startsWith('https://'))
    ) {
      throw new Error('INVALID_RECEIPT_IMAGE');
    }

    const payload: Record<string, unknown> = {
      packageId: cleanPackageId,
      packageName: cleanPackageName,
      amount: cleanAmount,
      method: input.method,
      clientName: input.clientName.trim().slice(0, 120),
      clientPhone: input.clientPhone.trim().slice(0, 30),
      senderOrRef: input.senderOrRef.trim().slice(0, 160),
      notes: input.notes.trim().slice(0, 600),
      receiptImage: cleanReceipt,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    if (input.clientUid && input.clientUid.trim()) {
      payload.clientUid = input.clientUid.trim().slice(0, 128);
    }
    if (input.clientEmail && input.clientEmail.trim()) {
      payload.clientEmail = input.clientEmail.trim().slice(0, 180);
    }
    if (input.promoCode && input.promoCode.trim()) {
      payload.promoCode = input.promoCode.trim().toUpperCase().slice(0, 40);
    }
    if (input.discountAmount && input.discountAmount.trim()) {
      payload.discountAmount = input.discountAmount.trim().slice(0, 80);
    }

    batch.set(doc(db, 'paymentRequests', requestId), payload);

    batch.set(doc(db, 'paymentStatuses', requestId), {
      packageId: cleanPackageId,
      packageName: cleanPackageName,
      amount: cleanAmount,
      method: input.method,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
    saveOrderIdLocal(requestId);
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapStatusDoc(id: string, data: Record<string, unknown>): PaymentStatusDoc {
  return {
    id,
    packageId: String(data.packageId || ''),
    packageName: (data.packageName as LocalizedText) || {ar: '', en: ''},
    amount: String(data.amount || ''),
    method: (data.method as PaymentMethod) || 'vodafone_cash',
    status: (data.status as PaymentRequestStatus) || 'pending',
    projectStage: normalizeProjectStage(data.projectStage),
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function fetchPaymentStatusById(
  requestId: string,
): Promise<PaymentStatusDoc | null> {
  const cleanId = requestId.trim();
  if (!/^[a-zA-Z0-9_\-]+$/.test(cleanId)) return null;
  const path = `paymentStatuses/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'paymentStatuses', cleanId));
    if (!snap.exists()) return null;
    return mapStatusDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePaymentStatus(
  requestId: string,
  onData: (status: PaymentStatusDoc | null) => void,
): () => void {
  const cleanId = requestId.trim();
  if (!/^[a-zA-Z0-9_\-]+$/.test(cleanId)) {
    return () => {};
  }
  return onSnapshot(
    doc(db, 'paymentStatuses', cleanId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapStatusDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    () => {
      onData(null);
    },
  );
}

export async function fetchPaymentRequestsAdmin(): Promise<PaymentRequestDoc[]> {
  const path = 'paymentRequests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        packageId: String(data.packageId || ''),
        packageName: (data.packageName as LocalizedText) || {ar: '', en: ''},
        amount: String(data.amount || ''),
        method: (data.method as PaymentMethod) || 'vodafone_cash',
        clientName: String(data.clientName || ''),
        clientPhone: String(data.clientPhone || ''),
        senderOrRef: String(data.senderOrRef || ''),
        notes: String(data.notes || ''),
        receiptImage: data.receiptImage ? String(data.receiptImage) : undefined,
        clientUid: data.clientUid ? String(data.clientUid) : undefined,
        clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
        promoCode: data.promoCode ? String(data.promoCode) : undefined,
        discountAmount: data.discountAmount ? String(data.discountAmount) : undefined,
        status: (data.status as PaymentRequestStatus) || 'pending',
        projectStage: normalizeProjectStage(data.projectStage),
        deliveryUrl: data.deliveryUrl ? String(data.deliveryUrl) : undefined,
        deliveryNotes: data.deliveryNotes ? String(data.deliveryNotes) : undefined,
        createdAt: (data.createdAt as Timestamp) ?? null,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchClientPaymentRequests(uid: string): Promise<PaymentRequestDoc[]> {
  const path = 'paymentRequests';
  if (!uid.trim()) return [];
  try {
    const q = query(
      collection(db, path),
      where('clientUid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        packageId: String(data.packageId || ''),
        packageName: (data.packageName as LocalizedText) || {ar: '', en: ''},
        amount: String(data.amount || ''),
        method: (data.method as PaymentMethod) || 'vodafone_cash',
        clientName: String(data.clientName || ''),
        clientPhone: String(data.clientPhone || ''),
        senderOrRef: String(data.senderOrRef || ''),
        notes: String(data.notes || ''),
        receiptImage: data.receiptImage ? String(data.receiptImage) : undefined,
        clientUid: data.clientUid ? String(data.clientUid) : undefined,
        clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
        promoCode: data.promoCode ? String(data.promoCode) : undefined,
        discountAmount: data.discountAmount ? String(data.discountAmount) : undefined,
        status: (data.status as PaymentRequestStatus) || 'pending',
        projectStage: normalizeProjectStage(data.projectStage),
        deliveryUrl: data.deliveryUrl ? String(data.deliveryUrl) : undefined,
        deliveryNotes: data.deliveryNotes ? String(data.deliveryNotes) : undefined,
        createdAt: (data.createdAt as Timestamp) ?? null,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      };
    });
    return items.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeClientPaymentRequests(
  uid: string,
  onUpdate: (orders: PaymentRequestDoc[]) => void,
): () => void {
  if (!uid.trim()) return () => {};
  const q = query(
    collection(db, 'paymentRequests'),
    where('clientUid', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            packageId: String(data.packageId || ''),
            packageName: (data.packageName as LocalizedText) || {ar: '', en: ''},
            amount: String(data.amount || ''),
            method: (data.method as PaymentMethod) || 'vodafone_cash',
            clientName: String(data.clientName || ''),
            clientPhone: String(data.clientPhone || ''),
            senderOrRef: String(data.senderOrRef || ''),
            notes: String(data.notes || ''),
            receiptImage: data.receiptImage ? String(data.receiptImage) : undefined,
            clientUid: data.clientUid ? String(data.clientUid) : undefined,
            clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
            promoCode: data.promoCode ? String(data.promoCode) : undefined,
            discountAmount: data.discountAmount ? String(data.discountAmount) : undefined,
            status: (data.status as PaymentRequestStatus) || 'pending',
            projectStage: normalizeProjectStage(data.projectStage),
            deliveryUrl: data.deliveryUrl ? String(data.deliveryUrl) : undefined,
            deliveryNotes: data.deliveryNotes ? String(data.deliveryNotes) : undefined,
            createdAt: (data.createdAt as Timestamp) ?? null,
            updatedAt: (data.updatedAt as Timestamp) ?? null,
          } as PaymentRequestDoc;
        })
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onUpdate(items);
    },
    () => {
      // Quietly ignore transient errors on client listener
    },
  );
}

export async function updatePaymentRequestStatusAdmin(
  request: PaymentRequestDoc,
  status: PaymentRequestStatus,
): Promise<void> {
  const path = `paymentRequests/${request.id}`;
  try {
    const statusRef = doc(db, 'paymentStatuses', request.id);
    const statusSnap = await getDoc(statusRef);

    const batch = writeBatch(db);
    const now = serverTimestamp();

    const patch: Record<string, unknown> = {
      status,
      updatedAt: now,
    };
    if (status === 'completed') {
      patch.projectStage = 'delivered';
    }

    batch.update(doc(db, 'paymentRequests', request.id), patch);

    if (statusSnap.exists()) {
      batch.update(statusRef, patch);
    } else {
      // Backfill status mirror for older requests created prior to real-time activation
      batch.set(statusRef, {
        packageId: request.packageId || 'custom',
        packageName: {
          ar: request.packageName.ar || 'Package',
          en: request.packageName.en || 'Package',
        },
        amount: request.amount || '',
        method: request.method,
        status,
        ...(status === 'completed' ? {projectStage: 'delivered'} : {}),
        createdAt: request.createdAt ?? now,
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePaymentProjectStageAdmin(
  request: PaymentRequestDoc,
  projectStage: ProjectStage,
): Promise<void> {
  const path = `paymentRequests/${request.id}`;
  try {
    const statusRef = doc(db, 'paymentStatuses', request.id);
    const statusSnap = await getDoc(statusRef);

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'paymentRequests', request.id), {
      projectStage,
      updatedAt: now,
    });

    if (statusSnap.exists()) {
      batch.update(statusRef, {
        projectStage,
        updatedAt: now,
      });
    } else {
      batch.set(statusRef, {
        packageId: request.packageId || 'custom',
        packageName: {
          ar: request.packageName.ar || 'Package',
          en: request.packageName.en || 'Package',
        },
        amount: request.amount || '',
        method: request.method,
        status: request.status,
        projectStage,
        createdAt: request.createdAt ?? now,
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePaymentDeliveryAdmin(
  request: PaymentRequestDoc,
  delivery: {deliveryUrl: string; deliveryNotes: string},
  options?: {preserveStatus?: boolean},
): Promise<{deliveryUrl: string; deliveryNotes: string}> {
  const path = `paymentRequests/${request.id}`;
  const cleanUrl = sanitizeSafeExternalUrl(delivery.deliveryUrl, 500);
  const cleanNotes = delivery.deliveryNotes.trim().slice(0, 1000);
  const preserveStatus = Boolean(options?.preserveStatus);
  try {
    const statusRef = doc(db, 'paymentStatuses', request.id);
    const statusSnap = await getDoc(statusRef);
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const reqPatch: Record<string, unknown> = {
      deliveryUrl: cleanUrl,
      deliveryNotes: cleanNotes,
      projectStage: 'delivered',
      updatedAt: now,
    };
    const statusPatch: Record<string, unknown> = {
      projectStage: 'delivered',
      updatedAt: now,
    };
    if (!preserveStatus) {
      reqPatch.status = 'completed';
      statusPatch.status = 'completed';
    }

    batch.update(doc(db, 'paymentRequests', request.id), reqPatch);

    if (statusSnap.exists()) {
      batch.update(statusRef, statusPatch);
    } else {
      batch.set(statusRef, {
        packageId: request.packageId || 'custom',
        packageName: {
          ar: request.packageName.ar || 'Package',
          en: request.packageName.en || 'Package',
        },
        amount: request.amount || '',
        method: request.method,
        status: 'completed',
        projectStage: 'delivered',
        createdAt: request.createdAt ?? now,
        updatedAt: now,
      });
    }

    await batch.commit();
    return {deliveryUrl: cleanUrl, deliveryNotes: cleanNotes};
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePaymentRequestAdmin(requestId: string): Promise<void> {
  const path = `paymentRequests/${requestId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'paymentRequests', requestId));
    batch.delete(doc(db, 'paymentStatuses', requestId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
