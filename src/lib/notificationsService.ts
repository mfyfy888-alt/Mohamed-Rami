import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {LocalizedText} from '../data/portfolioData';
import {db} from './firebase';

export type ClientNotificationType =
  | 'request_approved'
  | 'request_updated'
  | 'stage_changed'
  | 'payment_verified'
  | 'payment_rejected'
  | 'project_delivered'
  | 'maintenance_updated'
  | 'referral_reward';

export interface ClientNotificationDoc {
  id: string;
  clientUid: string;
  type: ClientNotificationType;
  title: LocalizedText;
  body: LocalizedText;
  linkPath: string;
  refId: string;
  read: boolean;
  createdAt?: Timestamp | null;
}

export interface CreateClientNotificationInput {
  clientUid?: string;
  type: ClientNotificationType;
  title: LocalizedText;
  body: LocalizedText;
  linkPath?: string;
  refId?: string;
}

function mapNotificationDoc(
  id: string,
  data: Record<string, unknown>,
): ClientNotificationDoc {
  const title = (data.title || {}) as Partial<LocalizedText>;
  const body = (data.body || {}) as Partial<LocalizedText>;
  return {
    id,
    clientUid: String(data.clientUid || ''),
    type: (data.type as ClientNotificationType) || 'request_updated',
    title: {ar: String(title.ar || ''), en: String(title.en || '')},
    body: {ar: String(body.ar || ''), en: String(body.en || '')},
    linkPath: String(data.linkPath || '/portal'),
    refId: String(data.refId || ''),
    read: Boolean(data.read),
    createdAt: (data.createdAt as Timestamp) ?? null,
  };
}

/**
 * Best-effort notification sender invoked by owner/team actions.
 * Never throws or blocks the primary admin mutation.
 */
export async function sendClientNotification(
  input: CreateClientNotificationInput,
): Promise<void> {
  const uid = (input.clientUid || '').trim();
  if (!uid || !/^[a-zA-Z0-9_\-]+$/.test(uid)) return;

  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const id = `ntf-${Date.now()}-${rand}`;
  const rawLink = (input.linkPath || '/portal').trim();
  const safeLink = rawLink.startsWith('/') && !rawLink.startsWith('//') ? rawLink.slice(0, 160) : '/portal';

  try {
    await setDoc(doc(db, 'clientNotifications', id), {
      clientUid: uid.slice(0, 128),
      type: input.type,
      title: {
        ar: input.title.ar.trim().slice(0, 140) || 'تحديث جديد',
        en: input.title.en.trim().slice(0, 140) || 'New Update',
      },
      body: {
        ar: input.body.ar.trim().slice(0, 400) || 'تم تحديث حالة طلبك في بوابة العميل.',
        en: input.body.en.trim().slice(0, 400) || 'Your request status has been updated in your portal.',
      },
      linkPath: safeLink,
      refId: (input.refId || '').trim().slice(0, 120),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification — primary admin action has already succeeded
  }
}

export function subscribeClientNotifications(
  clientUid: string,
  onData: (items: ClientNotificationDoc[]) => void,
): () => void {
  const q = query(
    collection(db, 'clientNotifications'),
    where('clientUid', '==', clientUid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    () => {
      onData([]);
    },
  );
}

export async function markClientNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'clientNotifications', id), {read: true});
  } catch {
    // Ignore transient failure
  }
}

export async function markAllClientNotificationsRead(
  items: ClientNotificationDoc[],
): Promise<void> {
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((item) => {
      batch.update(doc(db, 'clientNotifications', item.id), {read: true});
    });
    await batch.commit();
  } catch {
    // Ignore transient failure
  }
}

export async function deleteClientNotification(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clientNotifications', id));
  } catch {
    // Ignore transient failure
  }
}

export function playGentleNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore autoplay restriction
  }
}
