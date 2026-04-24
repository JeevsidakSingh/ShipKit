import { Router } from 'express';
import type { Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { verifyApiKey } from '../middleware/auth';
import { getScan } from '../db/scans';
import { getIssuesByIds, persistFix, markFixApplied } from '../db/fixes';
import { generateFix } from '../llm/fix';
import type { Issue } from '@shipkit/types';

export const fixRouter: ExpressRouter = Router();

const GenerateFixBodySchema = z.object({
  scanId: z.string().uuid(),
  issueIds: z.array(z.string().uuid()).min(1),
});

const ApplyFixBodySchema = z.object({
  fixId: z.string().uuid(),
});

/**
 * POST /api/v1/fix/generate
 * Requires pro or team plan. Generates fixes for the specified issues in a scan.
 */
fixRouter.post('/generate', verifyApiKey, async (req, res) => {
  if (req.user.plan !== 'pro' && req.user.plan !== 'team') {
    res.status(403).json({
      error: 'Fix generation requires a Pro or Team plan',
      upgradeUrl: 'https://shipkit.dev/pricing',
    });
    return;
  }

  const result = GenerateFixBodySchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: 'Invalid request body', details: result.error.errors });
    return;
  }
  const { scanId, issueIds } = result.data;

  const scan = await getScan(scanId, req.user.id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found' });
    return;
  }

  const issueRows = await getIssuesByIds(issueIds, scanId);
  if (issueRows.length === 0) {
    res.status(404).json({ error: 'No matching issues found for this scan' });
    return;
  }

  const fixes = await Promise.all(
    issueRows.map(async (row) => {
      const issue: Issue = {
        id: row.id,
        title: row.message,
        description: row.explanation ?? row.message,
        severity: row.severity as Issue['severity'],
        category: 'auth',
        file: row.file_path ?? 'unknown',
        line: row.line_number ?? undefined,
        fixable: true,
      };

      const fix = await generateFix(issue, '');
      await persistFix(fix, row.id);
      return fix;
    }),
  );

  res.json({ fixes });
});

/**
 * POST /api/v1/fix/apply
 * Marks a previously generated fix as applied in Supabase. Returns the updated fix row.
 */
fixRouter.post('/apply', verifyApiKey, async (req, res) => {
  const result = ApplyFixBodySchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: 'Invalid request body', details: result.error.errors });
    return;
  }

  const { fixId } = result.data;
  const updated = await markFixApplied(fixId);
  res.json({ fix: updated });
});
