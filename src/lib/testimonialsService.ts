import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from './firebase';
import {cachedFetch, invalidateCache} from './readCache';

const TESTIMONIALS_CACHE_KEY = 'testimonials_published';

export interface TestimonialInput {
  clientName: string;
  business: string;
  quote: string;
  rating: number;
  order: number;
  published: boolean;
}

export interface TestimonialDoc extends TestimonialInput {
  id: string;
  clientUid?: string;
  orderId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function mapDoc(id: string, data: Record<string, unknown>): TestimonialDoc {
  const rawRating = Number(data.rating);
  return {
    id,
    clientName: String(data.clientName || ''),
    business: String(data.business || ''),
    quote: String(data.quote || ''),
    rating: Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5,
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0,
    published: Boolean(data.published),
    clientUid: data.clientUid ? String(data.clientUid) : undefined,
    orderId: data.orderId ? String(data.orderId) : undefined,
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function fetchPublishedTestimonials(options?: {
  force?: boolean;
}): Promise<TestimonialDoc[]> {
  const path = 'testimonials';
  return cachedFetch(
    TESTIMONIALS_CACHE_KEY,
    async () => {
      try {
        const q = query(
          collection(db, path),
          where('published', '==', true),
          limit(24),
        );
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => mapDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => a.order - b.order);
      } catch {
        return [];
      }
    },
    {force: options?.force},
  );
}

export function subscribePublishedTestimonials(
  onUpdate: (items: TestimonialDoc[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'testimonials'),
    where('published', '==', true),
    limit(24),
  );
  return onSnapshot(
    q,
    (snap) => {
      invalidateCache(TESTIMONIALS_CACHE_KEY);
      const list = snap.docs
        .map((d) => mapDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);
      onUpdate(list);
    },
    () => {
      // Gracefully keep current list on transient snapshot errors
    },
  );
}

export async function fetchAllTestimonialsAdmin(): Promise<TestimonialDoc[]> {
  const path = 'testimonials';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTestimonialAdmin(input: TestimonialInput): Promise<string> {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7);
  const id = `rev-${Date.now()}-${rand}`;
  const path = `testimonials/${id}`;
  try {
    await setDoc(doc(db, 'testimonials', id), {
      clientName: input.clientName.trim().slice(0, 100),
      business: input.business.trim().slice(0, 120),
      quote: input.quote.trim().slice(0, 600),
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      order: Math.max(0, Math.min(1000, Math.round(input.order))),
      published: Boolean(input.published),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    invalidateCache(TESTIMONIALS_CACHE_KEY);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTestimonialAdmin(
  id: string,
  input: Partial<TestimonialInput>,
): Promise<void> {
  const path = `testimonials/${id}`;
  const payload: Record<string, unknown> = {updatedAt: serverTimestamp()};
  if (input.clientName !== undefined) payload.clientName = input.clientName.trim().slice(0, 100);
  if (input.business !== undefined) payload.business = input.business.trim().slice(0, 120);
  if (input.quote !== undefined) payload.quote = input.quote.trim().slice(0, 600);
  if (input.rating !== undefined) {
    payload.rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  }
  if (input.order !== undefined) {
    payload.order = Math.max(0, Math.min(1000, Math.round(input.order)));
  }
  if (input.published !== undefined) payload.published = Boolean(input.published);
  try {
    await updateDoc(doc(db, 'testimonials', id), payload);
    invalidateCache(TESTIMONIALS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTestimonialAdmin(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
    invalidateCache(TESTIMONIALS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchClientSubmittedReviews(uid: string): Promise<TestimonialDoc[]> {
  if (!uid.trim()) return [];
  try {
    const q = query(
      collection(db, 'testimonials'),
      where('clientUid', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function submitClientReview(input: {
  orderId: string;
  clientUid: string;
  clientName: string;
  business: string;
  quote: string;
  rating: number;
}): Promise<TestimonialDoc> {
  const cleanOrderId = input.orderId.trim();
  const id = `rev-order-${cleanOrderId}`;
  const path = `testimonials/${id}`;
  const cleanName = input.clientName.trim().slice(0, 100);
  const cleanBusiness = input.business.trim().slice(0, 120);
  const cleanQuote = input.quote.trim().slice(0, 600);
  const cleanRating = Math.min(5, Math.max(1, Math.round(input.rating)));

  try {
    await setDoc(doc(db, 'testimonials', id), {
      clientName: cleanName,
      business: cleanBusiness,
      quote: cleanQuote,
      rating: cleanRating,
      order: 0,
      published: false,
      clientUid: input.clientUid.trim().slice(0, 128),
      orderId: cleanOrderId.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      clientName: cleanName,
      business: cleanBusiness,
      quote: cleanQuote,
      rating: cleanRating,
      order: 0,
      published: false,
      clientUid: input.clientUid,
      orderId: cleanOrderId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
