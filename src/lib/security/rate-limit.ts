import type { NextRequest } from 'next/server';

/**
 * In-memory per-instance rate limiter for failed public letter unlock attempts.
 *
 * NOTE: This Map lives in process memory and is scoped to a single server instance.
 * For multi-instance / serverless production deployments, back this with a shared
 * store (such as a Supabase rate-limit table or Redis/Upstash) so limits apply
 * consistently across all instances.
 */

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  failures: number;
  windowStartedAt: number;
}

export interface InMemoryRateLimiter {
  check(key: string, now?: number): RateLimitCheckResult;
  recordFailure(key: string, now?: number): RateLimitCheckResult;
  reset(key: string): void;
  clear(): void;
}

export function createInMemoryRateLimiter(options?: {
  maxFailures?: number;
  windowMs?: number;
}): InMemoryRateLimiter {
  const maxFailures = options?.maxFailures ?? 5;
  const windowMs = options?.windowMs ?? 10 * 60 * 1000; // 10 minutes
  const buckets = new Map<string, Bucket>();

  function pruneExpired(now: number) {
    if (buckets.size < 200) return;
    for (const [k, bucket] of buckets) {
      if (now - bucket.windowStartedAt >= windowMs) {
        buckets.delete(k);
      }
    }
  }

  function getActiveBucket(key: string, now: number): Bucket | null {
    const bucket = buckets.get(key);
    if (!bucket) return null;
    if (now - bucket.windowStartedAt >= windowMs) {
      buckets.delete(key);
      return null;
    }
    return bucket;
  }

  return {
    check(key: string, now = Date.now()): RateLimitCheckResult {
      const bucket = getActiveBucket(key, now);
      if (!bucket) {
        return { allowed: true, remaining: maxFailures, retryAfterSeconds: 0 };
      }
      if (bucket.failures >= maxFailures) {
        const remainingMs = Math.max(1000, windowMs - (now - bucket.windowStartedAt));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(remainingMs / 1000),
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, maxFailures - bucket.failures),
        retryAfterSeconds: 0,
      };
    },

    recordFailure(key: string, now = Date.now()): RateLimitCheckResult {
      pruneExpired(now);
      const existing = getActiveBucket(key, now);
      const bucket: Bucket = existing ?? { failures: 0, windowStartedAt: now };
      bucket.failures += 1;
      buckets.set(key, bucket);

      if (bucket.failures >= maxFailures) {
        const remainingMs = Math.max(1000, windowMs - (now - bucket.windowStartedAt));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(remainingMs / 1000),
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, maxFailures - bucket.failures),
        retryAfterSeconds: 0,
      };
    },

    reset(key: string): void {
      buckets.delete(key);
    },

    clear(): void {
      buckets.clear();
    },
  };
}

export const unlockRateLimiter = createInMemoryRateLimiter({
  maxFailures: 5,
  windowMs: 10 * 60 * 1000,
});

/**
 * Secondary per-slug cap (20 failures / 10 min) so rotating X-Forwarded-For
 * headers cannot bypass brute-force protection on a single protected letter.
 */
export const unlockSlugRateLimiter = createInMemoryRateLimiter({
  maxFailures: 20,
  windowMs: 10 * 60 * 1000,
});

/**
 * Per-IP+token rate limiter for public birthday letter replies (5 replies / 10 min).
 */
export const birthdayReplyRateLimiter = createInMemoryRateLimiter({
  maxFailures: 5,
  windowMs: 10 * 60 * 1000,
});

export function extractClientIp(req: NextRequest): string {
  // Prefer platform-set Vercel header (not spoofable by clients) before generic headers
  const vercelForwarded = req.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

export function buildUnlockRateLimitKey(ip: string, slug: string): string {
  return `${ip}:${slug}`;
}
