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
import type {LocalizedText} from '../data/portfolioData';
import {OperationType, db, handleFirestoreError} from './firebase';
import {cachedFetch, getCachedValue, invalidateCache} from './readCache';

const BLOG_POSTS_CACHE_KEY = 'blog_posts_published';

export type BlogCategory = 'tips' | 'web_dev' | 'seo' | 'restaurants' | 'business';

export interface BlogPostInput {
  slug: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  content: LocalizedText;
  category: BlogCategory;
  coverImage: string;
  readTimeMin: number;
  published: boolean;
  order: number;
}

export interface BlogPostDoc extends BlogPostInput {
  id: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const BLOG_CATEGORY_LABELS: Record<BlogCategory, {ar: string; en: string}> = {
  tips: {ar: 'نصائح سريعة', en: 'Quick Tips'},
  web_dev: {ar: 'تطوير الويب', en: 'Web Dev'},
  seo: {ar: 'سيو ومحركات البحث', en: 'SEO'},
  restaurants: {ar: 'مواقع المطاعم', en: 'Restaurants'},
  business: {ar: 'نمو الأعمال', en: 'Business Growth'},
};

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function sanitizeUrl(raw: string): string {
  const val = raw.trim().slice(0, 1000);
  if (!val) return '';
  if (val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/')) {
    return val;
  }
  return '';
}

function mapBlogPost(id: string, data: Record<string, unknown>): BlogPostDoc {
  return {
    id,
    slug: String(data.slug || id),
    title: (data.title as LocalizedText) || {ar: '', en: ''},
    excerpt: (data.excerpt as LocalizedText) || {ar: '', en: ''},
    content: (data.content as LocalizedText) || {ar: '', en: ''},
    category: (data.category as BlogCategory) || 'tips',
    coverImage: String(data.coverImage || ''),
    readTimeMin: Math.min(60, Math.max(1, Number(data.readTimeMin) || 3)),
    published: Boolean(data.published),
    order: Number(data.order) || 0,
    createdAt: (data.createdAt as Timestamp) ?? null,
    updatedAt: (data.updatedAt as Timestamp) ?? null,
  };
}

export async function fetchPublishedPosts(options?: {
  force?: boolean;
}): Promise<BlogPostDoc[]> {
  const path = 'blogPosts';
  return cachedFetch(
    BLOG_POSTS_CACHE_KEY,
    async () => {
      try {
        const q = query(
          collection(db, path),
          where('published', '==', true),
          orderBy('order', 'asc'),
          limit(50),
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => mapBlogPost(d.id, d.data() as Record<string, unknown>));
      } catch (error) {
        // Fallback without orderBy if composite index is missing on first deploy
        try {
          const qFallback = query(collection(db, path), where('published', '==', true), limit(50));
          const snap = await getDocs(qFallback);
          return snap.docs
            .map((d) => mapBlogPost(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => a.order - b.order);
        } catch {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      }
    },
    {force: options?.force},
  );
}

export async function fetchPostBySlug(slug: string): Promise<BlogPostDoc | null> {
  const clean = sanitizeSlug(slug);
  if (!clean) return null;

  const cachedList = getCachedValue<BlogPostDoc[]>(BLOG_POSTS_CACHE_KEY);
  if (cachedList) {
    const match = cachedList.find((p) => p.slug === clean);
    if (match) return match;
  }

  const path = 'blogPosts';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      where('slug', '==', clean),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return mapBlogPost(snap.docs[0].id, snap.docs[0].data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllPostsAdmin(): Promise<BlogPostDoc[]> {
  const path = 'blogPosts';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapBlogPost(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePostAdmin(
  postId: string | null,
  input: BlogPostInput,
  existingCreatedAt?: Timestamp | null,
): Promise<string> {
  const cleanSlug = sanitizeSlug(input.slug) || `post-${Date.now()}`;
  const id = postId || `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `blogPosts/${id}`;

  const payload: Record<string, unknown> = {
    slug: cleanSlug,
    title: {
      ar: input.title.ar.trim().slice(0, 160),
      en: input.title.en.trim().slice(0, 160) || input.title.ar.trim().slice(0, 160),
    },
    excerpt: {
      ar: input.excerpt.ar.trim().slice(0, 400),
      en: input.excerpt.en.trim().slice(0, 400) || input.excerpt.ar.trim().slice(0, 400),
    },
    content: {
      ar: input.content.ar.trim().slice(0, 12000),
      en: input.content.en.trim().slice(0, 12000) || input.content.ar.trim().slice(0, 12000),
    },
    category: input.category,
    coverImage: sanitizeUrl(input.coverImage),
    readTimeMin: Math.min(60, Math.max(1, Math.round(Number(input.readTimeMin) || 3))),
    published: Boolean(input.published),
    order: Math.max(0, Math.min(10000, Math.round(Number(input.order) || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    if (postId && existingCreatedAt) {
      await updateDoc(doc(db, 'blogPosts', id), payload);
    } else {
      await setDoc(doc(db, 'blogPosts', id), {
        ...payload,
        createdAt: existingCreatedAt || serverTimestamp(),
      });
    }
    invalidateCache(BLOG_POSTS_CACHE_KEY);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePostAdmin(postId: string): Promise<void> {
  const path = `blogPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'blogPosts', postId));
    invalidateCache(BLOG_POSTS_CACHE_KEY);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
