import { z } from 'zod';
import { IssueSchema } from './issue.js';
import { GeneratedFixSchema } from './fix.js';
import { FrameworkTypeSchema } from './payload.js';

/** Lifecycle states of a scan job */
export const ScanStatusSchema = z.enum([
  /** Accepted and waiting in the Bull queue */
  'queued',
  /** Worker has started LLM analysis */
  'analyzing',
  /** All LLM passes finished and score computed */
  'complete',
  /** Job failed; errorMessage is populated */
  'failed',
]);
export type ScanStatus = z.infer<typeof ScanStatusSchema>;

/** Score band shown in the report header */
export const ScoreGradeSchema = z.enum([
  /** Score ≥ 80 — safe to deploy */
  'ship-ready',
  /** Score 50–79 — issues should be fixed first */
  'needs-fixes',
  /** Score < 50 or any critical issue — do not deploy */
  'critical-blockers',
]);
export type ScoreGrade = z.infer<typeof ScoreGradeSchema>;

/** Computed production-readiness score for a scan */
export const ScanScoreSchema = z.object({
  /** Composite weighted score 0–100 */
  overall: z.number().int().min(0).max(100),
  /** Human-readable band derived from overall score */
  grade: ScoreGradeSchema,
  /** Per-category weighted contribution to the overall score */
  breakdown: z.record(z.string(), z.number()),
});
export type ScanScore = z.infer<typeof ScanScoreSchema>;

/** Full scan record returned by GET /api/v1/scan/:id */
export const ScanResultSchema = z.object({
  /** UUID — same as the scanId sent in ScanPayload */
  id: z.string().uuid(),
  /** Full GitHub repository URL */
  repoUrl: z.string().url(),
  /** Short repo name, e.g. "owner/repo" */
  repoName: z.string().min(1),
  /** Framework detected during ingestion */
  framework: FrameworkTypeSchema,
  /** Current lifecycle state of the job */
  status: ScanStatusSchema,
  /** Computed score — present once status is 'complete' */
  score: ScanScoreSchema.optional(),
  /** All issues (static + LLM-generated) */
  issues: z.array(IssueSchema),
  /** Generated fix patches (paid tiers only) */
  fixes: z.array(GeneratedFixSchema),
  /** ISO 8601 timestamp when the job was created */
  createdAt: z.string().datetime(),
  /** ISO 8601 timestamp when analysis finished, if complete */
  completedAt: z.string().datetime().optional(),
  /** Human-readable error detail when status is 'failed' */
  errorMessage: z.string().optional(),
  /** Total LLM tokens consumed by this scan (for cost tracking) */
  llmTokensUsed: z.number().int().nonnegative(),
});
export type ScanResult = z.infer<typeof ScanResultSchema>;
