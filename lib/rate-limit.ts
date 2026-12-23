/**
 * Small in-memory rate limiter + recent-key set.
 *
 * This protects a single server instance. For multi-region / serverless
 * deployments put a WAF or shared store (e.g. Upstash Redis) in front as well.
 */

export interface ConsumeResult {
  allowed: boolean;
  retryAfterMs: number;
}

export class FixedWindowLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(limit: number, windowMs: number, maxKeys = 10_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  consume(key: string, now: number = Date.now()): ConsumeResult {
    if (this.buckets.size >= this.maxKeys) this.prune(now);

    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterMs: 0 };
    }
    if (bucket.count >= this.limit) {
      return { allowed: false, retryAfterMs: bucket.resetAt - now };
    }
    bucket.count += 1;
    return { allowed: true, retryAfterMs: 0 };
  }

  private prune(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    // Still full (traffic spike): drop the oldest entries to bound memory.
    if (this.buckets.size >= this.maxKeys) {
      let toDrop = Math.ceil(this.buckets.size / 4);
      for (const key of this.buckets.keys()) {
        this.buckets.delete(key);
        if (--toDrop === 0) break;
      }
    }
  }
}

/** Returns true if the key was seen within ttlMs; otherwise remembers it. */
export class RecentKeySet {
  private readonly ttlMs: number;
  private readonly maxKeys: number;
  private readonly seen = new Map<string, number>();

  constructor(ttlMs: number, maxKeys = 20_000) {
    this.ttlMs = ttlMs;
    this.maxKeys = maxKeys;
  }

  hasRecently(key: string, now: number = Date.now()): boolean {
    if (this.seen.size >= this.maxKeys) {
      for (const [k, expiresAt] of this.seen) {
        if (expiresAt <= now) this.seen.delete(k);
      }
      if (this.seen.size >= this.maxKeys) {
        const oldest = this.seen.keys().next().value;
        if (oldest !== undefined) this.seen.delete(oldest);
      }
    }
    const expiresAt = this.seen.get(key);
    if (expiresAt !== undefined && expiresAt > now) return true;
    this.seen.set(key, now + this.ttlMs);
    return false;
  }
}
