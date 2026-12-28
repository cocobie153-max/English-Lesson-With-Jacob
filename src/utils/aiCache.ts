// Lightweight localStorage cache for AI responses so repeated requests load instantly without consuming API quota.

const CACHE_STORAGE_KEY = "jacob_english_ai_cache_v1";
const MAX_CACHE_ENTRIES = 120;
const DEFAULT_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface CacheEntry {
  value: unknown;
  savedAt: number;
  expiresAt: number;
  lastUsedAt: number;
}

type CacheStore = Record<string, CacheEntry>;

function safeReadStore(): CacheStore {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as CacheStore) : {};
  } catch {
    return {};
  }
}

function safeWriteStore(store: CacheStore): void {
  const keys = Object.keys(store);
  if (keys.length > MAX_CACHE_ENTRIES) {
    // Evict least-recently-used entries first
    const sorted = keys.sort((a, b) => (store[a]?.lastUsedAt || 0) - (store[b]?.lastUsedAt || 0));
    const dropCount = keys.length - MAX_CACHE_ENTRIES;
    for (let i = 0; i < dropCount; i++) {
      delete store[sorted[i]];
    }
  }

  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Handle QuotaExceededError gracefully by trimming half the oldest entries
    const sorted = Object.keys(store).sort(
      (a, b) => (store[a]?.lastUsedAt || 0) - (store[b]?.lastUsedAt || 0)
    );
    const keepFrom = Math.ceil(sorted.length / 2);
    const trimmed: CacheStore = {};
    for (let i = keepFrom; i < sorted.length; i++) {
      trimmed[sorted[i]] = store[sorted[i]];
    }
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Storage unavailable; continue without caching
    }
  }
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return JSON.stringify(value.trim().toLowerCase());
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map((item) => stableStringify(item)).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return (
    "{" +
    sortedKeys
      .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== "")
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(",") +
    "}"
  );
}

function shortHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

export function buildCacheKey(namespace: string, payload: unknown): string {
  const normalized = stableStringify(payload);
  return `${namespace}:${shortHash(normalized)}:${normalized.length}`;
}

export function getCachedAI<T>(key: string, allowStale = false): T | null {
  try {
    const store = safeReadStore();
    const entry = store[key];
    if (!entry) return null;
    if (!allowStale && Date.now() > entry.expiresAt) {
      return null;
    }
    entry.lastUsedAt = Date.now();
    store[key] = entry;
    safeWriteStore(store);
    return entry.value as T;
  } catch {
    return null;
  }
}

export function setCachedAI<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  if (value === null || value === undefined) return;
  try {
    const now = Date.now();
    const store = safeReadStore();
    store[key] = {
      value,
      savedAt: now,
      expiresAt: now + ttlMs,
      lastUsedAt: now,
    };
    safeWriteStore(store);
  } catch {
    // Ignore storage failures silently
  }
}

export function clearAICache(): void {
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}
