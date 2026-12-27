import type { NextRequest } from 'next/server';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

/**
 * Rate-limiting utilities for Atelier:
 * - Synchronous in-memory limiters for legacy unlock/reply flows & local tests.
 * - Async serverless rate limiter backed by Supabase atomic RPC `public.consume_rate_limit`
 *   when Supabase server credentials are configured, with automatic fixed-window in-memory
 *   fallback for local dev, SQLite, and unit tests.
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

export interface ServerlessRateLimitOptions {
  key: string;
  limit: number;
  windowSeconds: number;
  now?: number;
}

export interface ServerlessRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  currentCount: number;
  limit: number;
  source: 'supabase' | 'memory';
}

interface FixedWindowBucket {
  count: number;
  expiresAt: number;
}

const serverlessMemoryBuckets = new Map<string, FixedWindowBucket>();

function pruneExpiredFixedWindows(now: number): void {
  if (serverlessMemoryBuckets.size < 500) return;
  for (const [k, bucket] of serverlessMemoryBuckets) {
    if (bucket.expiresAt <= now) {
      serverlessMemoryBuckets.delete(k);
    }
  }
}

export function resetServerlessRateLimitMemory(): void {
  serverlessMemoryBuckets.clear();
}

function consumeInMemoryFixedWindow(
  options: ServerlessRateLimitOptions,
): ServerlessRateLimitResult {
  const now = options.now ?? Date.now();
  const limit = Math.max(1, Math.floor(options.limit));
  const windowSeconds = Math.max(1, Math.floor(options.windowSeconds));
  const windowMs = windowSeconds * 1000;

  pruneExpiredFixedWindows(now);

  const existing = serverlessMemoryBuckets.get(options.key);
  let bucket: FixedWindowBucket;

  if (!existing || existing.expiresAt <= now) {
    bucket = {
      count: 1,
      expiresAt: now + windowMs,
    };
  } else {
    bucket = {
      count: existing.count + 1,
      expiresAt: existing.expiresAt,
    };
  }

  serverlessMemoryBuckets.set(options.key, bucket);

  if (bucket.count <= limit) {
    return {
      allowed: true,
      remaining: Math.max(0, limit - bucket.count),
      retryAfterSeconds: 0,
      currentCount: bucket.count,
      limit,
      source: 'memory',
    };
  }

  const remainingMs = Math.max(1000, bucket.expiresAt - now);
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.ceil(remainingMs / 1000),
    currentCount: bucket.count,
    limit,
    source: 'memory',
  };
}

/**
 * Atomic fixed-window rate limiter backed by Supabase RPC `public.consume_rate_limit`
 * when Supabase server credentials are configured, with automatic in-memory fallback
 * for local development, SQLite mode, unit tests, or pre-migration deployments.
 */
export async function consumeServerlessRateLimit(
  options: ServerlessRateLimitOptions,
): Promise<ServerlessRateLimitResult> {
  const limit = Math.max(1, Math.floor(options.limit));
  const windowSeconds = Math.max(1, Math.floor(options.windowSeconds));

  if (isSupabaseConfigured() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    try {
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase.rpc('consume_rate_limit', {
        p_key: options.key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });

      if (!error && data) {
        const row = (Array.isArray(data) ? data[0] : data) as
          | {
              allowed?: unknown;
              remaining?: unknown;
              retry_after_seconds?: unknown;
              current_count?: unknown;
            }
          | undefined;

        if (row && typeof row.allowed === 'boolean') {
          return {
            allowed: row.allowed,
            remaining: Math.max(0, Number(row.remaining ?? 0)),
            retryAfterSeconds: row.allowed
              ? 0
              : Math.max(1, Number(row.retry_after_seconds ?? 1)),
            currentCount: Math.max(0, Number(row.current_count ?? 0)),
            limit,
            source: 'supabase',
          };
        }
      }
    } catch {
      // Fall back gracefully to in-memory limiter if RPC fails or is not yet migrated.
    }
  }

  return consumeInMemoryFixedWindow({
    key: options.key,
    limit,
    windowSeconds,
    now: options.now,
  });
}

export function buildIpRateLimitKey(scope: string, ip: string): string {
  const normalizedIp = ip.trim() || 'unknown';
  return `${scope}:ip:${normalizedIp}`;
}

export function buildActorRateLimitKey(
  scope: string,
  actor: { ownerId?: string | null; guestTokenHash?: string | null },
): string | null {
  if (actor.ownerId) {
    return `${scope}:user:${actor.ownerId}`;
  }
  if (actor.guestTokenHash) {
    return `${scope}:guest:${actor.guestTokenHash.slice(0, 32)}`;
  }
  return null;
}

/**
 * Enforces rate limits against BOTH the client IP and the authenticated/guest actor.
 * If either bucket exceeds its limit, the request is denied with the stricter Retry-After.
 */
export async function enforceDualRateLimit(params: {
  scope: string;
  ip: string;
  actor: { ownerId?: string | null; guestTokenHash?: string | null };
  ipLimit: number;
  actorLimit: number;
  windowSeconds: number;
  now?: number;
}): Promise<ServerlessRateLimitResult> {
  const ipKey = buildIpRateLimitKey(params.scope, params.ip);
  const actorKey = buildActorRateLimitKey(params.scope, params.actor);

  const [ipResult, actorResult] = await Promise.all([
    consumeServerlessRateLimit({
      key: ipKey,
      limit: params.ipLimit,
      windowSeconds: params.windowSeconds,
      now: params.now,
    }),
    actorKey
      ? consumeServerlessRateLimit({
          key: actorKey,
          limit: params.actorLimit,
          windowSeconds: params.windowSeconds,
          now: params.now,
        })
      : Promise.resolve(null),
  ]);

  if (!ipResult.allowed || (actorResult && !actorResult.allowed)) {
    const retryAfterSeconds = Math.max(
      1,
      ipResult.retryAfterSeconds,
      actorResult?.retryAfterSeconds ?? 0,
    );
    const blocking = !ipResult.allowed ? ipResult : actorResult!;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      currentCount: blocking.currentCount,
      limit: blocking.limit,
      source: blocking.source,
    };
  }

  return {
    allowed: true,
    remaining: actorResult
      ? Math.min(ipResult.remaining, actorResult.remaining)
      : ipResult.remaining,
    retryAfterSeconds: 0,
    currentCount: actorResult
      ? Math.max(ipResult.currentCount, actorResult.currentCount)
      : ipResult.currentCount,
    limit: actorResult ? Math.min(ipResult.limit, actorResult.limit) : ipResult.limit,
    source: ipResult.source,
  };
}
