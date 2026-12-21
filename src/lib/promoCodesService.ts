import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from './firebase';

export interface PromoCodeDoc {
  code: string;
  discountPercent: number;
  active: boolean;
  expiresAt: string; // YYYY-MM-DD or ''
  maxUses: number; // 0 = unlimited
  usedCount: number;
  label: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PromoValidationResult {
  valid: boolean;
  reason?: 'empty' | 'invalid_format' | 'not_found' | 'inactive' | 'expired' | 'limit_reached';
  promo?: PromoCodeDoc;
}

export function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, '')
    .slice(0, 32);
}

function mapPromoDoc(id: string, data: Record<string, unknown>): PromoCodeDoc {
  return {
    code: String(data.code || id),
    discountPercent: Math.min(90, Math.max(1, Number(data.discountPercent) || 1)),
    active: Boolean(data.active),
    expiresAt: String(data.expiresAt || ''),
    maxUses: Math.max(0, Number(data.maxUses) || 0),
    usedCount: Math.max(0, Number(data.usedCount) || 0),
    label: String(data.label || ''),
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function validatePromoCode(rawCode: string): Promise<PromoValidationResult> {
  const code = normalizePromoCode(rawCode);
  if (!code) return {valid: false, reason: 'empty'};
  if (code.length < 3 || !/^[A-Z0-9_\-]+$/.test(code)) {
    return {valid: false, reason: 'invalid_format'};
  }

  const path = `promoCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'promoCodes', code));
    if (!snap.exists()) return {valid: false, reason: 'not_found'};
    const promo = mapPromoDoc(snap.id, snap.data() as Record<string, unknown>);
    if (!promo.active) return {valid: false, reason: 'inactive'};

    if (promo.expiresAt) {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (promo.expiresAt < todayIso) {
        return {valid: false, reason: 'expired'};
      }
    }

    if (promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
      return {valid: false, reason: 'limit_reached'};
    }

    return {valid: true, promo};
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function incrementPromoCodeUse(code: string): Promise<void> {
  const clean = normalizePromoCode(code);
  if (!clean) return;
  try {
    await updateDoc(doc(db, 'promoCodes', clean), {
      usedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort atomic counter increment — do not block payment confirmation if quota/race occurs
  }
}

export async function fetchPromoCodesAdmin(): Promise<PromoCodeDoc[]> {
  const path = 'promoCodes';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPromoDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePromoCodeAdmin(
  input: Omit<PromoCodeDoc, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  existingCreatedAt?: Timestamp | null,
): Promise<void> {
  const code = normalizePromoCode(input.code);
  if (code.length < 3) throw new Error('INVALID_PROMO_CODE');
  const path = `promoCodes/${code}`;
  try {
    await setDoc(doc(db, 'promoCodes', code), {
      code,
      discountPercent: Math.min(90, Math.max(1, Math.round(Number(input.discountPercent) || 10))),
      active: Boolean(input.active),
      expiresAt: input.expiresAt.trim().slice(0, 32),
      maxUses: Math.min(100000, Math.max(0, Math.round(Number(input.maxUses) || 0))),
      usedCount: Math.max(0, Math.round(Number(input.usedCount) || 0)),
      label: input.label.trim().slice(0, 120),
      createdAt: isNew || !existingCreatedAt ? serverTimestamp() : existingCreatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePromoCodeAdmin(code: string): Promise<void> {
  const clean = normalizePromoCode(code);
  const path = `promoCodes/${clean}`;
  try {
    await deleteDoc(doc(db, 'promoCodes', clean));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
