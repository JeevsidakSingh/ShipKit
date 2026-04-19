import { randomUUID } from 'crypto';
import { scanQueue } from './queue.js';
import type { ScanJobData } from './queue.js';
import { analyzeAuth } from '../llm/auth.js';
import { updateScanStatus, persistIssues } from '../db/scans.js';
import type { Issue } from '@shipkit/types';
import type { LLMIssue } from '../llm/auth.js';

/**
 * Maps an LLMIssue returned by the auth prompt to the shared Issue type.
 * @param llmIssue - Raw issue from the LLM response
 * @returns An Issue object ready for database persistence
 */
function mapLLMIssueToIssue(llmIssue: LLMIssue): Issue {
  return {
    id: randomUUID(),
    severity: llmIssue.severity,
    category: 'auth',
    title: llmIssue.issue,
    description: llmIssue.explanation,
    file: llmIssue.file,
    line: llmIssue.line,
    fixable: false,
  };
}

scanQueue.process('analyze', async (job) => {
  const { payload, userId } = job.data as ScanJobData;
  const { scanId } = payload;

  try {
    await updateScanStatus(scanId, 'running');

    // Step 1: Auth pattern analysis via Claude Haiku
    const llmAuthIssues = await analyzeAuth(payload);
    const authIssues: Issue[] = llmAuthIssues.map(mapLLMIssueToIssue);

    if (authIssues.length > 0) {
      await persistIssues(scanId, authIssues);
    }

    await updateScanStatus(scanId, 'complete', {
      llm_count: authIssues.length,
      completed_at: new Date().toISOString(),
    });

    return { status: 'complete', scanId };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Scan ${scanId} failed: ${message}`);
    await updateScanStatus(scanId, 'failed', { error_message: message });
    throw err;
  }
});
