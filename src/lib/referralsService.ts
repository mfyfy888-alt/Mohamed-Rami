import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from './firebase';
import {savePromoCodeAdmin} from './promoCodesService';
import {sendClientNotification} from './notificationsService';

export type ReferralStatus = 'pending' | 'rewarded' | 'rejected';

export interface ReferralCodeDoc {
  code: string;
  ownerUid: string;
  ownerFirstName: string;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface ReferralDoc {
  id: string;
  referralCode: string;
  referrerUid: string;
  referredUid: string;
  referredName: string;
  referredEmail: string;
  orderId: string;
  status: ReferralStatus;
  rewardPromoCode: string;
  rewardPercent: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const REFERRAL_STORAGE_KEY = 'mr_referral_code_v1';

export function normalizeReferralCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, '')
    .slice(0, 24);
}

export function deriveReferralCodeForUid(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (clean.slice(0, 3) + clean.slice(-3)).slice(0, 6).padEnd(6, 'X');
  return `MR-${suffix}`;
}

export function captureReferralFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam) {
      const clean = normalizeReferralCode(refParam);
      if (clean.length >= 4) {
        window.localStorage.setItem(REFERRAL_STORAGE_KEY, clean);
        return clean;
      }
    }
    return window.localStorage.getItem(REFERRAL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getSavedReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeReferralCode(window.localStorage.getItem(REFERRAL_STORAGE_KEY) || '');
  } catch {
    return '';
  }
}

export function clearSavedReferralCode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildReferralShareUrl(code: string): string {
  if (typeof window === 'undefined') return `https://mohamed-rami.pages.dev/?ref=${encodeURIComponent(code)}`;
  return `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
}

export async function ensureClientReferralCode(
  uid: string,
  displayName?: string | null,
): Promise<ReferralCodeDoc> {
  const code = deriveReferralCodeForUid(uid);
  const path = `referralCodes/${code}`;
  const ref = doc(db, 'referralCodes', code);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        code: String(data.code || code),
        ownerUid: String(data.ownerUid || uid),
        ownerFirstName: String(data.ownerFirstName || ''),
        active: Boolean(data.active),
        createdAt: (data.createdAt as Timestamp) ?? null,
      };
    }

    const firstName = (displayName || '').trim().split(/\s+/)[0]?.slice(0, 60) || 'Client';
    await setDoc(ref, {
      code,
      ownerUid: uid.slice(0, 128),
      ownerFirstName: firstName,
      active: true,
      createdAt: serverTimestamp(),
    });
    return {code, ownerUid: uid, ownerFirstName: firstName, active: true};
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function lookupReferralCode(rawCode: string): Promise<ReferralCodeDoc | null> {
  const code = normalizeReferralCode(rawCode);
  if (code.length < 4) return null;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (!data.active) return null;
    return {
      code: String(data.code || code),
      ownerUid: String(data.ownerUid || ''),
      ownerFirstName: String(data.ownerFirstName || ''),
      active: Boolean(data.active),
      createdAt: (data.createdAt as Timestamp) ?? null,
    };
  } catch {
    return null;
  }
}

export async function recordReferralForOrder(input: {
  referralCode: string;
  referredUid: string;
  referredName: string;
  referredEmail?: string;
  orderId: string;
}): Promise<boolean> {
  const cleanCode = normalizeReferralCode(input.referralCode);
  if (cleanCode.length < 4) return false;

  const ownerDoc = await lookupReferralCode(cleanCode);
  if (!ownerDoc || !ownerDoc.ownerUid) return false;
  if (ownerDoc.ownerUid === input.referredUid) return false; // Block self-referral

  const safeOrderId = input.orderId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 80);
  const referralId = `ref-${safeOrderId}`;
  try {
    await setDoc(doc(db, 'referrals', referralId), {
      referralCode: ownerDoc.code,
      referrerUid: ownerDoc.ownerUid.slice(0, 128),
      referredUid: input.referredUid.slice(0, 128),
      referredName: (input.referredName.trim() || 'Client').slice(0, 120),
      referredEmail: (input.referredEmail || '').trim().slice(0, 180),
      orderId: safeOrderId,
      status: 'pending',
      rewardPromoCode: '',
      rewardPercent: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    clearSavedReferralCode();
    return true;
  } catch {
    // Non-blocking — never break payment submission
    return false;
  }
}

function mapReferralDoc(id: string, data: Record<string, unknown>): ReferralDoc {
  return {
    id,
    referralCode: String(data.referralCode || ''),
    referrerUid: String(data.referrerUid || ''),
    referredUid: String(data.referredUid || ''),
    referredName: String(data.referredName || ''),
    referredEmail: String(data.referredEmail || ''),
    orderId: String(data.orderId || ''),
    status: (data.status as ReferralStatus) || 'pending',
    rewardPromoCode: String(data.rewardPromoCode || ''),
    rewardPercent: Number(data.rewardPercent) || 0,
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function fetchClientReferrals(referrerUid: string): Promise<ReferralDoc[]> {
  try {
    const q = query(
      collection(db, 'referrals'),
      where('referrerUid', '==', referrerUid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReferralDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch {
    return [];
  }
}

export async function fetchAllReferralsAdmin(): Promise<ReferralDoc[]> {
  const path = 'referrals';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReferralDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function generateRewardCouponCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `REF-${suffix}`;
}

export async function approveAndRewardReferralAdmin(
  referral: ReferralDoc,
  discountPercent: number,
): Promise<string> {
  const pct = Math.min(90, Math.max(5, Math.round(discountPercent || 15)));
  const rewardCode = generateRewardCouponCode();
  const path = `referrals/${referral.id}`;

  // 1) Create the single-use reward coupon inside /promoCodes
  await savePromoCodeAdmin(
    {
      code: rewardCode,
      discountPercent: pct,
      active: true,
      expiresAt: '',
      maxUses: 1,
      usedCount: 0,
      label: `مكافأة ترشيح (${referral.referredName})`,
    },
    true,
  );

  // 2) Mark the referral rewarded
  try {
    await updateDoc(doc(db, 'referrals', referral.id), {
      status: 'rewarded',
      rewardPromoCode: rewardCode,
      rewardPercent: pct,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // 3) Notify the referrer instantly
  await sendClientNotification({
    clientUid: referral.referrerUid,
    type: 'referral_reward',
    title: {
      ar: `مكافأة ترشيح جديدة: خصم ${pct}%`,
      en: `New Referral Reward: ${pct}% Off`,
    },
    body: {
      ar: `شكراً لترشيحك ${referral.referredName}! استخدم الكود ${rewardCode} في أي صيانة أو مشروع جديد.`,
      en: `Thanks for referring ${referral.referredName}! Use code ${rewardCode} on maintenance or your next project.`,
    },
    linkPath: '/portal',
    refId: referral.id,
  });

  return rewardCode;
}

export async function rejectReferralAdmin(id: string): Promise<void> {
  const path = `referrals/${id}`;
  try {
    await updateDoc(doc(db, 'referrals', id), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReferralAdmin(id: string): Promise<void> {
  const path = `referrals/${id}`;
  try {
    await deleteDoc(doc(db, 'referrals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
