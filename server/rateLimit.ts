import { createHash } from 'node:crypto';
import type express from 'express';
import { extractBearerToken } from './auth';

/**
 * Fixed-window rate limiter for public/write endpoints.
 *
 * NOTE: this limiter keeps counters in process memory, so limits are
 * per-instance. Multi-instance production deployments need a distributed
 * limiter (for example Redis or a gateway-level limit) as a follow-up.
 */

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

interface WindowState {
  count: number;
  windowStart: number;
}

export class FixedWindowRateLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly windows = new Map<string, WindowState>();

  constructor(options: RateLimitOptions) {
    this.limit = Math.max(1, Math.trunc(options.limit));
    this.windowMs = Math.max(1, Math.trunc(options.windowMs));
    this.now = options.now ?? Date.now;
  }

  consume(key: string): RateLimitDecision {
    const now = this.now();
    const state = this.windows.get(key);
    if (!state || now - state.windowStart >= this.windowMs) {
      this.windows.set(key, { count: 1, windowStart: now });
      return {
        allowed: true,
        limit: this.limit,
        remaining: this.limit - 1,
        retryAfterSeconds: 0,
        resetAt: now + this.windowMs,
      };
    }
    if (state.count >= this.limit) {
      const resetAt = state.windowStart + this.windowMs;
      return {
        allowed: false,
        limit: this.limit,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
        resetAt,
      };
    }
    state.count += 1;
    return {
      allowed: true,
      limit: this.limit,
      remaining: this.limit - state.count,
      retryAfterSeconds: 0,
      resetAt: state.windowStart + this.windowMs,
    };
  }

  /** Drop expired windows so long-running processes do not accumulate keys. */
  prune(): void {
    const now = this.now();
    for (const [key, state] of this.windows) {
      if (now - state.windowStart >= this.windowMs) this.windows.delete(key);
    }
  }
}

export function buildRateLimitKey(bucket: string, ip: string, bearerToken: string | null): string {
  // Fingerprint the bearer token so authenticated callers get their own
  // allowance without trusting unverified token claims for authorization.
  const fingerprint = bearerToken
    ? createHash('sha256').update(bearerToken).digest('hex').slice(0, 16)
    : 'anon';
  return `${bucket}:${ip || 'unknown'}:${fingerprint}`;
}

function clientIp(req: express.Request): string {
  if (req.ip) return req.ip;
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress ?? 'unknown';
}

export function createRateLimitMiddleware(options: {
  bucket: string;
  limiter: FixedWindowRateLimiter;
  enabled?: boolean;
}): express.RequestHandler {
  return (req, res, next) => {
    if (options.enabled === false) {
      next();
      return;
    }
    const key = buildRateLimitKey(
      options.bucket,
      clientIp(req),
      extractBearerToken(req.headers.authorization)
    );
    const decision = options.limiter.consume(key);
    res.setHeader('X-RateLimit-Limit', String(decision.limit));
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(decision.resetAt / 1000)));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many requests. Please try again later.',
        retryAfterSeconds: decision.retryAfterSeconds,
      });
      return;
    }
    next();
  };
}
