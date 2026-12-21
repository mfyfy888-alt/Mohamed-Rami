import {
  Timestamp,
  collection,
  doc,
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

export type AnalyticsEventType =
  | 'project_view'
  | 'package_click'
  | 'whatsapp_click'
  | 'calculator_quote'
  | 'booking_submit';

export interface AnalyticsStatDoc {
  id: string;
  type: AnalyticsEventType;
  label: string;
  count: number;
  updatedAt?: Timestamp | null;
}

const SESSION_DEDUPE_PREFIX = 'mr_tracked_';
const CLICK_COOLDOWN_MS = 5000;
const SHARD_COUNT = 10;
const SHARD_SUFFIX_RE = /__s[0-9]+$/;

const lastTrackedAt = new Map<string, number>();

function toSafeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90);
}

function getBaseStatId(docId: string): string {
  return docId.replace(SHARD_SUFFIX_RE, '');
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as {code?: unknown}).code;
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'not-found' || code === 'permission-denied' || msg.includes('No document to update');
}

/**
 * High-concurrency, quota-efficient counter increment.
 * - Distributes writes across 10 shards (__s0..__s9) to avoid Firestore's
 *   single-document write contention during bursts of 500+ concurrent users.
 * - Uses write-first updateDoc(increment(1)) and falls back to setDoc only
 *   when a shard does not exist yet (eliminates the extra getDoc read per event).
 * - Deduplicates session views and throttles rapid repeat clicks per tab.
 */
export function trackAnalyticsEvent(
  type: AnalyticsEventType,
  key: string,
  label: string,
  dedupeSession = false,
): void {
  const safeKey = toSafeId(key) || 'default';
  const baseId = `${type}__${safeKey}`.slice(0, 118);
  const cleanLabel = label.trim().slice(0, 120) || safeKey;

  if (dedupeSession) {
    try {
      const storageKey = `${SESSION_DEDUPE_PREFIX}${baseId}`;
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // Ignore storage errors
    }
  } else {
    const now = Date.now();
    const prev = lastTrackedAt.get(baseId) ?? 0;
    if (now - prev < CLICK_COOLDOWN_MS) return;
    lastTrackedAt.set(baseId, now);
  }

  const shardIndex = Math.floor(Math.random() * SHARD_COUNT);
  const shardedStatId = `${baseId}__s${shardIndex}`.slice(0, 128);

  void (async () => {
    const ref = doc(db, 'analyticsStats', shardedStatId);
    try {
      await updateDoc(ref, {
        label: cleanLabel,
        count: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (!isNotFoundError(error)) return;
      try {
        await setDoc(ref, {
          type,
          label: cleanLabel,
          count: 1,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Analytics must never interrupt user flows
      }
    }
  })();
}

/**
 * Fetches analytics documents and merges distributed shards (__s0..__s9)
 * back into one clean aggregated stat per logical event.
 * Remains fully backward-compatible with pre-existing unsharded docs.
 */
export async function fetchAnalyticsAdmin(): Promise<AnalyticsStatDoc[]> {
  const path = 'analyticsStats';
  try {
    const q = query(collection(db, path), orderBy('count', 'desc'), limit(500));
    const snap = await getDocs(q);

    const merged = new Map<string, AnalyticsStatDoc>();

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const baseId = getBaseStatId(d.id);
      const count = Math.max(0, Number(data.count) || 0);
      const updatedAt = (data.updatedAt as Timestamp) ?? null;
      const type = (data.type as AnalyticsEventType) || 'project_view';
      const label = String(data.label || baseId);

      const existing = merged.get(baseId);
      if (existing) {
        existing.count += count;
        if (
          updatedAt &&
          (!existing.updatedAt || updatedAt.seconds > existing.updatedAt.seconds)
        ) {
          existing.updatedAt = updatedAt;
          existing.label = label;
        }
      } else {
        merged.set(baseId, {
          id: baseId,
          type,
          label,
          count,
          updatedAt,
        });
      }
    }

    return Array.from(merged.values()).sort((a, b) => b.count - a.count);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
