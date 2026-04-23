import { z } from 'zod';

/** How the fix is delivered to the user */
export const FixTypeSchema = z.enum([
  /** A unified diff patch that can be applied with `git apply` */
  'patch',
  /** The fix requires creating a new file */
  'new-file',
  /** No automated patch; step-by-step instructions only */
  'instructions-only',
]);
export type FixType = z.infer<typeof FixTypeSchema>;

/** An LLM-generated fix for a single issue */
export const GeneratedFixSchema = z.object({
  /** Database row UUID — used as the fixId when calling POST /api/v1/fix/apply */
  id: z.string().uuid().optional(),
  /** The Issue.id this fix addresses */
  issueId: z.string().uuid(),
  /** Unified diff patch string, or null when fix is instructions-only */
  patch: z.string().nullable(),
  /** Human-readable description of what the fix does */
  description: z.string().min(1),
  /** LLM confidence score 0–1 */
  confidence: z.number().min(0).max(1),
  /** Caveats or risks the developer should be aware of */
  warnings: z.array(z.string()),
  /** Manual steps required after applying the patch */
  additionalSteps: z.array(z.string()),
  /** How this fix is delivered */
  type: FixTypeSchema,
});
export type GeneratedFix = z.infer<typeof GeneratedFixSchema>;
