import Queue from 'bull';
import type { ScanPayload } from '@shipkit/types';

const REDIS_URL = process.env['UPSTASH_REDIS_URL'] ?? 'redis://localhost:6379';

/** Data shape stored in each Bull job */
export interface ScanJobData {
  payload: ScanPayload;
  userId: string;
  plan: string;
}

/**
 * Bull queue for scan analysis jobs, backed by Upstash Redis.
 */
export const scanQueue = new Queue<ScanJobData>('scan', REDIS_URL);

/**
 * Enqueues a new scan analysis job with retry logic.
 * @param payload - The scan payload built by the CLI
 * @param userId - Authenticated user ID from Supabase
 * @param plan - User's current plan (free | one_time | pro | team)
 * @returns Promise that resolves when the job is added
 */
export async function addScanJob(
  payload: ScanPayload,
  userId: string,
  plan: string,
): Promise<void> {
  await scanQueue.add('analyze', { payload, userId, plan }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 100 },
  });
}
