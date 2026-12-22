import {collection, deleteDoc, getDocs, writeBatch} from 'firebase/firestore';
import {db} from './firebase';
import {clearAllCache} from './readCache';

const RESET_COLLECTIONS = [
  'paymentRequests',
  'paymentStatuses',
  'supportTickets',
  'supportReplies',
  'customRequests',
  'bookings',
  'promoCodes',
  'testimonials',
  'blogPosts',
  'analyticsStats',
] as const;

export interface FullResetOptions {
  includeProjects?: boolean;
}

export interface FullResetResult {
  deletedDocs: number;
  collectionsCleared: string[];
}

/**
 * Deletes documents across admin-managed Firestore collections in safe batches (<=400 ops)
 * and wipes client-side read caches.
 */
export async function resetAllAdminData(
  options: FullResetOptions = {},
): Promise<FullResetResult> {
  const targets: string[] = [...RESET_COLLECTIONS];
  if (options.includeProjects) {
    targets.push('projects');
  }

  let deletedDocs = 0;
  const collectionsCleared: string[] = [];

  for (const colName of targets) {
    const snap = await getDocs(collection(db, colName));
    if (snap.empty) continue;

    // Firestore batches allow max 500 operations; use 400 safely
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const chunk = docs.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
      deletedDocs += chunk.length;
    }
    collectionsCleared.push(colName);
  }

  // Fallback for any lingering shards or cache clearing
  if (options.includeProjects) {
    const lingering = await getDocs(collection(db, 'projects'));
    for (const d of lingering.docs) {
      await deleteDoc(d.ref);
      deletedDocs += 1;
    }
  }

  clearAllCache();

  return {deletedDocs, collectionsCleared};
}
