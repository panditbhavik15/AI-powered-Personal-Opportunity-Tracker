// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// In-memory sign-in throttling.
// The app runs as one Node process, so a small map is enough. A restart clears it.
// The map lives on globalThis so a dev-server reload keeps the counters.

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

interface Bucket {
  failures: number;
  windowStart: number;
  lockedUntil: number;
}

const STORE_KEY = "__opportunityosLoginLimits";

const globalStore = globalThis as unknown as {
  [STORE_KEY]?: Map<string, Bucket>;
};

function store(): Map<string, Bucket> {
  if (!globalStore[STORE_KEY]) {
    globalStore[STORE_KEY] = new Map<string, Bucket>();
  }
  return globalStore[STORE_KEY];
}

// Returns the bucket only while it still counts. An expired window or an
// expired lockout is dropped, so the next attempt starts again from zero.
function active(key: string, now: number): Bucket | null {
  const buckets = store();
  const bucket = buckets.get(key);
  if (!bucket) return null;
  if (bucket.lockedUntil > now) return bucket;
  if (bucket.lockedUntil !== 0 || now - bucket.windowStart >= LOGIN_WINDOW_MS) {
    buckets.delete(key);
    return null;
  }
  return bucket;
}

export interface LoginLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkLoginAllowed(keys: string[], now: number = Date.now()): LoginLimitResult {
  let retryAfterMs = 0;
  for (const key of keys) {
    const bucket = active(key, now);
    if (bucket && bucket.lockedUntil > now) {
      retryAfterMs = Math.max(retryAfterMs, bucket.lockedUntil - now);
    }
  }
  return {
    allowed: retryAfterMs === 0,
    retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
  };
}

export function recordLoginFailure(keys: string[], now: number = Date.now()): void {
  const buckets = store();
  for (const key of keys) {
    const bucket = active(key, now) ?? { failures: 0, windowStart: now, lockedUntil: 0 };
    bucket.failures += 1;
    if (bucket.failures >= LOGIN_MAX_FAILURES) {
      bucket.lockedUntil = now + LOGIN_LOCKOUT_MS;
    }
    buckets.set(key, bucket);
  }
}

export function resetLoginFailures(key: string): void {
  store().delete(key);
}

export function resetAllLoginLimits(): void {
  store().clear();
}

// Generic fixed-window rate limiter for non-login actions (for example the
// planned AI extraction import). The caller supplies a key such as
// "ai-import:<userId>". Counters live in memory and reset on restart.

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_STORE_KEY = "__opportunityosRateLimits";

const globalRateStore = globalThis as unknown as {
  [RATE_STORE_KEY]?: Map<string, RateBucket>;
};

function rateStore(): Map<string, RateBucket> {
  if (!globalRateStore[RATE_STORE_KEY]) {
    globalRateStore[RATE_STORE_KEY] = new Map<string, RateBucket>();
  }
  return globalRateStore[RATE_STORE_KEY];
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  const buckets = rateStore();
  const safeLimit = Math.max(0, Math.floor(limit));
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  if (bucket.count >= safeLimit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return {
    allowed: true,
    remaining: safeLimit - bucket.count,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimit(key: string): void {
  rateStore().delete(key);
}

export function resetAllRateLimits(): void {
  rateStore().clear();
}
