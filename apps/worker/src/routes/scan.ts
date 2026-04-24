import { Router } from 'express';
import type { Router as ExpressRouter } from 'express';
import { ScanPayloadSchema } from '@shipkit/types';
import { verifyApiKey } from '../middleware/auth';
import { checkQuota } from '../middleware/quota';
import { rateLimit } from '../middleware/rateLimit';
import { addScanJob } from '../jobs/queue';
import { createScan, getScan, getScansByUser, getIssuesByScan } from '../db/scans';

export const scanRouter: ExpressRouter = Router();

/**
 * POST /api/v1/scan/analyze
 * Validates the ScanPayload, inserts a queued scan record, enqueues the Bull job,
 * and responds 202 immediately so the client can poll.
 */
scanRouter.post(
  '/analyze',
  verifyApiKey,
  checkQuota,
  rateLimit('analyze'),
  async (req, res) => {
    const result = ScanPayloadSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'Invalid payload', details: result.error.errors });
      return;
    }
    const payload = result.data;

    await createScan(payload, req.user.id);
    await addScanJob(payload, req.user.id, req.user.plan);

    res.status(202).json({
      scanId: payload.scanId,
      status: 'queued',
      pollUrl: `/api/v1/scan/${payload.scanId}`,
      estimatedMs: 15000,
    });
  },
);

/**
 * GET /api/v1/scans
 * Returns all scans for the authenticated user, ordered newest first.
 */
scanRouter.get('/', verifyApiKey, async (req, res) => {
  const scans = await getScansByUser(req.user.id);
  res.json({ scans });
});

/**
 * GET /api/v1/scan/:id
 * Returns the scan record for the authenticated user.
 * Includes issues[] and summary stats when status is 'complete'.
 * Includes errorMessage when status is 'failed'.
 */
scanRouter.get('/:id', verifyApiKey, async (req, res) => {
  const scan = await getScan(req.params['id'] as string, req.user.id);

  if (!scan) {
    res.status(404).json({ error: 'Scan not found' });
    return;
  }

  const response: Record<string, unknown> = {
    id: scan.id,
    repoUrl: scan.repo_url,
    repoName: scan.repo_name,
    framework: scan.framework,
    status: scan.status,
    createdAt: scan.created_at,
  };

  if (scan.status === 'complete') {
    const issueRows = await getIssuesByScan(scan.id);
    const issues = issueRows.map((row) => ({
      id: row.id,
      severity: row.severity,
      category: row.category,
      title: row.message,
      description: row.explanation ?? '',
      file: row.file_path ?? '',
      line: row.line_number ?? undefined,
      fixable: false,
      is_false_positive: row.is_false_positive,
    }));

    const summary = {
      total: issues.length,
      critical: issues.filter((i) => i.severity === 'critical').length,
      high: issues.filter((i) => i.severity === 'high').length,
      medium: issues.filter((i) => i.severity === 'medium').length,
      low: issues.filter((i) => i.severity === 'low').length,
    };

    response['score'] = scan.score;
    response['issues'] = issues;
    response['summary'] = summary;
    response['completedAt'] = scan.completed_at;
  }

  if (scan.status === 'failed') {
    response['errorMessage'] = scan.error_message;
  }

  res.json(response);
});
