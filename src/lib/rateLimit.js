const globalForRateLimit = globalThis;

function getBuckets() {
  if (!globalForRateLimit.__careIoRateLimitBuckets) {
    globalForRateLimit.__careIoRateLimitBuckets = new Map();
  }
  return globalForRateLimit.__careIoRateLimitBuckets;
}

function pruneBuckets(buckets, now) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets.entries()) {
    if (now >= bucket.resetAt) {
      buckets.delete(key);
    }
  }
}

/**
 * Fixed-window in-memory rate limiter.
 * Suitable for local/dev/single-instance deployments. For serverless production,
 * swap this module's storage for a shared store (e.g. Upstash Redis) while keeping
 * the same interface.
 */
export function rateLimit(key, { limit = 10, windowMs = 60_000 } = {}) {
  const buckets = getBuckets();
  const now = Date.now();
  pruneBuckets(buckets, now);

  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      success: true,
      remaining: Math.max(limit - 1, 0),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= limit) {
    return {
      success: false,
      remaining: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      ),
    };
  }

  existing.count += 1;
  return {
    success: true,
    remaining: Math.max(limit - existing.count, 0),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimit(key) {
  getBuckets().delete(key);
}
