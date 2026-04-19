import { Router, type IRouter } from 'express';
import { version } from '../../package.json';

const router: IRouter = Router();

/**
 * GET /health — liveness probe, no auth required.
 * @returns JSON with status, uptime, and version
 */
router.get('/', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), version });
});

export { router as healthRouter };
