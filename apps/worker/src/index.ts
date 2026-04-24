import express from 'express';
import type { Express } from 'express';
import cors from 'cors';
import 'dotenv/config';
import { healthRouter } from './routes/health';
import { scanRouter } from './routes/scan';
import { fixRouter } from './routes/fix';

export const app: Express = express();

const allowedOrigin = process.env['WEB_ORIGIN'] ?? (process.env['NODE_ENV'] === 'production' ? undefined : '*');
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use('/health', healthRouter);
app.use('/api/v1/scan', scanRouter);
app.use('/api/v1/fix', fixRouter);

const PORT = process.env['PORT'] ?? 3001;

/**
 * Registers the Bull job processor. Called only in production/dev,
 * not during tests, to avoid unintended Redis connections.
 */
export function startWorker(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./jobs/analyze');
}

if (require.main === module) {
  startWorker();
  app.listen(PORT, () => {
    console.log(`Worker listening on port ${PORT}`);
  });
}
