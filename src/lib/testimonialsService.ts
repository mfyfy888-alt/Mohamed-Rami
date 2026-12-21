import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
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
