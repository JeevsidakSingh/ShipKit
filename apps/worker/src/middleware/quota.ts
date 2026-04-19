import type { RequestHandler } from 'express';

/** Monthly scan limits per plan */
const PLAN_LIMITS: Record<string, number> = {
  free: 3,
  one_time: 1,
  pro: Number.MAX_SAFE_INTEGER,
  team: Number.MAX_SAFE_INTEGER,
};

/**
 * Express middleware that enforces monthly scan quotas based on `req.user`.
 * Must be used after `verifyApiKey`.
 * @param req - Express request (must have req.user attached by verifyApiKey)
 * @param res - Express response object
 * @param next - Express next function
 */
export const checkQuota: RequestHandler = (req, res, next) => {
  const { plan, scansThisMonth } = req.user;
  const limit = PLAN_LIMITS[plan] ?? 0;

  if (scansThisMonth >= limit) {
    res.status(429).json({
      error: 'Monthly scan limit reached',
      upgradeUrl: 'https://shipkit.dev/pricing',
    });
    return;
  }

  next();
};
