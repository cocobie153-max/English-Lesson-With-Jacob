import { buildCacheKey, getCachedAI, setCachedAI } from "./aiCache";

export interface ResilientFetchOptions<T> {
  endpoint: string;
  body: Record<string, unknown>;
  cacheNamespace: string;
  cacheKeyData?: unknown;
  bypassCache?: boolean;
  ttlMs?: number;
  timeoutMs?: number;
  fallback?: () => T | null;
}

export async function fetchAIWithResilience<T>(
  opts: ResilientFetchOptions<T>
): Promise<T> {
  const key = buildCacheKey(opts.cacheNamespace, opts.cacheKeyData ?? opts.body);

  // 1. Instant hit from localStorage cache (uses zero API quota)
  if (!opts.bypassCache) {
    const cached = getCachedAI<T>(key);
    if (cached !== null) {
      return cached;
    }
  }

  // 2. If offline, immediately return stale cache or built-in offline fallback
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const stale = getCachedAI<T>(key, true);
    if (stale !== null) return stale;
    const fb = opts.fallback?.();
    if (fb !== null && fb !== undefined) return fb;
  }

  // 3. Call server endpoint (which runs gemini-2.5-flash -> gemini-2.5-flash-lite -> gemini-helium -> gemini-3.5-flash-lite)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 28_000);

  try {
    const res = await fetch(opts.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts.body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);

    if (res.ok && data !== null) {
      setCachedAI(key, data, opts.ttlMs);
      return data as T;
    }

    // Upstream hit rate limits, timeout, or error — fall back smoothly without blocking the learner
    const stale = getCachedAI<T>(key, true);
    if (stale !== null) return stale;
    const fb = opts.fallback?.();
    if (fb !== null && fb !== undefined) return fb;

    throw new Error(
      (data && typeof data.error === "string" && data.error) ||
        "Could not load AI response. Please try again."
    );
  } catch (err) {
    const stale = getCachedAI<T>(key, true);
    if (stale !== null) return stale;
    const fb = opts.fallback?.();
    if (fb !== null && fb !== undefined) return fb;
    throw err instanceof Error
      ? err
      : new Error("Could not load AI response. Please try again.");
  } finally {
    clearTimeout(timer);
  }
}
