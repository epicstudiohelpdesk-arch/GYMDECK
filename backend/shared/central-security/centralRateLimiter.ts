/**
 * GymDeck Central — Isolated Rate Limiters
 *
 * Kept strictly independent from gym-tenant rate-limit stores so tenant traffic
 * cannot interfere with internal control-plane budgets and vice versa.
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors';

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface CentralRateLimiterOptions {
  namespace: string;
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

const activeStores: Map<string, Map<string, RateBucket>> = new Map();

export function createCentralRateLimiter(options: CentralRateLimiterOptions) {
  const store = new Map<string, RateBucket>();
  activeStores.set(options.namespace, store);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test' && req.headers['x-skip-rate-limit'] === 'true') {
      next();
      return;
    }

    const now = Date.now();
    // Periodically sweep expired buckets to bound memory
    if (store.size > 5000) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) {
          store.delete(k);
        }
      }
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      const resetAt = now + options.windowMs;
      store.set(key, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, options.maxRequests - existing.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(existing.resetAt / 1000)));

    if (existing.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      next(
        AppError.rateLimited(
          `Central rate limit exceeded for ${options.namespace}. Retry in ${retryAfterSeconds}s.`
        )
      );
      return;
    }

    next();
  };
}

export const centralLoginRateLimiter = createCentralRateLimiter({
  namespace: 'central_login',
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  keyPrefix: 'central:login',
});

export const centralMfaRateLimiter = createCentralRateLimiter({
  namespace: 'central_mfa',
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'central:mfa',
});

export const centralRefreshRateLimiter = createCentralRateLimiter({
  namespace: 'central_refresh',
  windowMs: 15 * 60 * 1000,
  maxRequests: 40,
  keyPrefix: 'central:refresh',
});

export const centralAdminApiRateLimiter = createCentralRateLimiter({
  namespace: 'central_admin_api',
  windowMs: 60 * 1000,
  maxRequests: 180,
  keyPrefix: 'central:admin',
});

export const centralTelemetryRateLimiter = createCentralRateLimiter({
  namespace: 'central_telemetry',
  windowMs: 60 * 1000,
  maxRequests: 300,
  keyPrefix: 'central:telemetry',
});

export const centralPromoRateLimiter = createCentralRateLimiter({
  namespace: 'central_promo',
  windowMs: 60 * 1000,
  maxRequests: 300,
  keyPrefix: 'central:promo',
});

/**
 * Reset all Central rate limiter buckets (for automated tests).
 */
export function resetCentralRateLimiters(): void {
  for (const store of activeStores.values()) {
    store.clear();
  }
}
