import { scanQueue } from './queue';
import type { ScanJobData } from './queue';

/**
 * Bull processor for 'analyze' jobs.
 * Logs the scan ID and marks the job complete.
 * Full LLM analysis logic is added in Phase 3c-3d.
 */
scanQueue.process('analyze', async (job) => {
  const { payload } = job.data as ScanJobData;
  console.log(`Processing scan ${payload.scanId}`);
  // Full LLM logic added in Phase 3c-3d
  return { status: 'complete', scanId: payload.scanId };
});
