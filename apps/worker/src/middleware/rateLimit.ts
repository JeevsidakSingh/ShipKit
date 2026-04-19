import Redis from 'ioredis';
import type { RequestHandler } from 'express';

/** Rate limits per endpoint per plan (requests per hour) */
const RATE_LIMITS: Record<string, Record<string, number>> = {
  analyze: { free: 5, one_time: 5, pro: 60, team: 60 },
  'get-scan': { free: 100, one_time: 100, pro: 100, team: 100 },
  'fix-generate': { free: 0, one_time: 0, pro: 10, team: 10 },
  'get-user': { free: 500, one_time: 500, pro: 500, team: 500 },
};

let _redis: Redis | null = null;

/**
 * Returns a lazily-initialized Redis client for rate limiting.
 * @returns Redis client instance
 */
function getRedis(): Redis {
  if (!_redis) {
    _redis = new Redis(process.env['UPSTASH_REDIS_URL'] ?? 'redis://localhost:6379', {
      password: process.env['UPSTASH_REDIS_REST_TOKEN'],
      tls: process.env['NODE_ENV'] === 'production' ? {} : undefined,
      lazyConnect: true,
      enableOfflineQueue: false,
      retryStrategy: () => null, // don't retry in tests / when unavailable
    });
  }
  return _redis;
}

/**
 * Returns an Express middleware that enforces per-user, per-endpoint hourly rate limits
 * using a Redis sliding window (INCR + EXPIRE).
 * @param endpoint - The endpoint key to look up limits (e.g. 'analyze', 'get-scan')
 * @returns RequestHandler middleware
 */
export function rateLimit(endpoint: string): RequestHandler {
  return async (req, res, next) => {
    const { id: userId, plan } = req.user;
    const endpointLimits = RATE_LIMITS[endpoint];
    const limit = endpointLimits?.[plan] ?? 0;

    const key = `ratelimit:${userId}:${endpoint}`;

    try {
      const redis = getRedis();
      const pipeline = redis.pipeline();
      pipeline.incr(key);
      pipeline.expire(key, 60 * 60);
      const results = await pipeline.exec();
      const current = (results?.[0]?.[1] as number) ?? 0;
      if (current > limit) {
        res.status(429).json({ error: 'Rate limit exceeded. Try again later.' });
        return;
      }
    } catch {
      // If Redis is unavailable, fail open (don't block requests)
    }

    next();
  };
}
