import { Router } from 'express';

const router = Router();

/**
 * GET /health — liveness probe, no auth required.
 * @returns JSON with status, uptime, and version
 */
router.get('/', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), version: '0.1.0' });
});

export { router as healthRouter };
