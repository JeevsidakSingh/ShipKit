import { z } from 'zod';

/** Severity levels — weights: critical=25, high=10, medium=4, low=1 */
export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export type Severity = z.infer<typeof SeveritySchema>;

/** Issue categories — each has a scoring weight (see CLAUDE.md) */
export const CategorySchema = z.enum([
  'secrets',
  'auth',
  'deployment',
  'errors',
  'database',
  'deps',
  'config',
]);
export type Category = z.infer<typeof CategorySchema>;

/** A single production-readiness issue found by the analyzer */
export const IssueSchema = z.object({
  /** Unique identifier for this issue (UUID) */
  id: z.string().uuid(),
  /** How severe this issue is for production readiness */
  severity: SeveritySchema,
  /** Which category of production risk this issue belongs to */
  category: CategorySchema,
  /** Short human-readable title */
  title: z.string().min(1),
  /** Detailed explanation of the problem */
  description: z.string().min(1),
  /** Relative file path where the issue was found */
  file: z.string().min(1),
  /** 1-based line number within the file, if known */
  line: z.number().int().positive().optional(),
  /** Relevant code snippet — max 800 chars */
  snippet: z.string().max(800).optional(),
  /** Whether an automated fix can be generated for this issue */
  fixable: z.boolean(),
  /** Whether this issue has been marked as a false positive (excluded from scoring) */
  is_false_positive: z.boolean().optional(),
});
export type Issue = z.infer<typeof IssueSchema>;
