/**
 * Lightweight client-side TTL cache with in-flight request deduplication.
 * Prevents duplicate Firestore reads when multiple components mount at once
 * and avoids burning daily quota on repeat visits / page navigations.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const STORAGE_PREFIX = 'mr_cache_v1_';
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export const DEFAULT_PUBLIC_TTL_MS = 5 * 60 * 1000; // 5 minutes

function readFromStorage<T>(key: string): CacheEntry<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (
      !parsed ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= Date.now()
    ) {
      window.localStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToStorage<T>(key: string, entry: CacheEntry<T>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private-mode errors silently
  }
}

export function getCachedValue<T>(key: string): T | null {
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    if (mem.expiresAt > Date.now()) {
      return mem.value;
    }
    memoryCache.delete(key);
  }

  const stored = readFromStorage<T>(key);
  if (stored) {
    memoryCache.set(key, stored);
    return stored.value;
  }
  return null;
}

export function invalidateCache(key: string): void {
  memoryCache.delete(key);
  inFlightRequests.delete(key);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // Ignore storage errors
    }
  }
}

export function clearAllCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();
  if (typeof window !== 'undefined') {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: {ttlMs?: number; force?: boolean; cacheNull?: boolean},
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DEFAULT_PUBLIC_TTL_MS;
  const force = Boolean(options?.force);

  if (!force) {
    const cached = getCachedValue<T>(key);
    if (cached !== null) {
      return cached;
    }
    const existingFlight = inFlightRequests.get(key) as Promise<T> | undefined;
    if (existingFlight) {
      return existingFlight;
    }
  }

  const request = (async () => {
    try {
      const value = await fetcher();
      const shouldCache = value !== null || Boolean(options?.cacheNull);
      if (shouldCache && value !== undefined) {
        const entry: CacheEntry<T> = {
          value,
          expiresAt: Date.now() + ttlMs,
        };
        memoryCache.set(key, entry);
        writeToStorage(key, entry);
      }
      return value;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, request);
  return request;
}
