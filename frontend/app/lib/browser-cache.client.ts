const CACHE_TTL_MS = 5 * 60 * 1000;
const SESSION_PREFIX = "ox-store-cache:";
const ADMIN_BUST_KEY = "ox-admin-cache-bust";

type CacheEntry<T> = {
  data: T;
  storedAt: number;
};

const memoryCache = new Map<string, CacheEntry<unknown>>();
let activeVersion: number | null = null;
let disabledForAdmin = false;
let lastAdminMutationAt = 0;
let storageListenerAttached = false;

function fullKey(key: string): string {
  return `${SESSION_PREFIX}v${activeVersion ?? 1}:${key}`;
}

function readBustTimestamp(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(ADMIN_BUST_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function clearStorageCache(): void {
  memoryCache.clear();
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k?.startsWith(SESSION_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    return;
  }
}

function attachStorageListener(): void {
  if (typeof window === "undefined" || storageListenerAttached) return;
  storageListenerAttached = true;
  lastAdminMutationAt = Math.max(lastAdminMutationAt, readBustTimestamp());
  window.addEventListener("storage", (event) => {
    if (event.key !== ADMIN_BUST_KEY) return;
    const next = event.newValue ? Number(event.newValue) : Date.now();
    if (Number.isFinite(next)) {
      lastAdminMutationAt = Math.max(lastAdminMutationAt, next);
    }
    clearStorageCache();
  });
}

export function updateStoreCacheVersion(version: number): void {
  attachStorageListener();
  if (activeVersion !== null && activeVersion !== version) {
    clearStorageCache();
  }
  activeVersion = version;
}

export function syncStoreCache(version: number, isAdmin: boolean): void {
  attachStorageListener();
  disabledForAdmin = isAdmin;
  if (isAdmin) {
    clearStorageCache();
    activeVersion = version;
    return;
  }
  if (activeVersion !== null && activeVersion !== version) {
    clearStorageCache();
  }
  activeVersion = version;
}

export function notifyAdminCacheBust(): void {
  const now = Date.now();
  lastAdminMutationAt = now;
  clearStorageCache();
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_BUST_KEY, String(now));
  } catch {
    return;
  }
}

function isFresh(storedAt: number): boolean {
  const bustAt = Math.max(lastAdminMutationAt, readBustTimestamp());
  if (storedAt <= bustAt) return false;
  return Date.now() - storedAt <= CACHE_TTL_MS;
}

export function getCachedRouteData<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  attachStorageListener();
  if (disabledForAdmin || activeVersion === null) return null;

  const namespaced = fullKey(key);
  const mem = memoryCache.get(namespaced);
  if (mem) {
    if (isFresh(mem.storedAt)) return mem.data as T;
    memoryCache.delete(namespaced);
  }

  try {
    const raw = window.sessionStorage.getItem(namespaced);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.storedAt !== "number" || !isFresh(parsed.storedAt)) {
      window.sessionStorage.removeItem(namespaced);
      return null;
    }
    memoryCache.set(namespaced, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

export function setCachedRouteData<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  attachStorageListener();
  if (disabledForAdmin || activeVersion === null) return;

  const entry: CacheEntry<T> = { data, storedAt: Date.now() };
  const namespaced = fullKey(key);
  memoryCache.set(namespaced, entry);
  try {
    window.sessionStorage.setItem(namespaced, JSON.stringify(entry));
  } catch {
    return;
  }
}
