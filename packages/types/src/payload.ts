import { z } from 'zod';
import { IssueSchema } from './issue.js';

/** Framework detected in the scanned repository */
export const FrameworkTypeSchema = z.enum([
  'nextjs-app',
  'nextjs-pages',
  'react-vite',
  'express',
  'sveltekit',
  'unknown',
]);
export type FrameworkType = z.infer<typeof FrameworkTypeSchema>;

/** What the snippet was extracted for — determines which LLM prompt receives it */
export const SnippetPurposeSchema = z.enum([
  'route-handler',
  'middleware',
  'db-call',
  'error-boundary',
  'config',
  'env-access',
]);
export type SnippetPurpose = z.infer<typeof SnippetPurposeSchema>;

/** A short code excerpt sent to the LLM — never a full file */
export const CodeSnippetSchema = z.object({
  /** Relative file path the snippet was taken from */
  file: z.string().min(1),
  /** 1-based line number where the snippet starts */
  startLine: z.number().int().positive(),
  /** Extracted source code — max 800 chars */
  code: z.string().max(800),
  /** What kind of code this snippet represents */
  purpose: SnippetPurposeSchema,
});
export type CodeSnippet = z.infer<typeof CodeSnippetSchema>;

/** A finding produced by the local static analysis engine before LLM review */
export const StaticFindingSchema = z.object({
  /** Identifier of the rule that triggered this finding */
  ruleId: z.string().min(1),
  /** Severity level of this finding */
  severity: IssueSchema.shape.severity,
  /** Risk category this finding belongs to */
  category: IssueSchema.shape.category,
  /** Relative file path where the finding was detected, if applicable */
  file: z.string().min(1).optional(),
  /** 1-based line number of the finding, if known */
  line: z.number().int().positive().optional(),
  /** Human-readable description of what was found */
  message: z.string().min(1),
  /** Relevant code excerpt — max 800 chars */
  snippet: z.string().max(800).optional(),
  /** Always 'static' — distinguishes from LLM-generated issues */
  source: z.literal('static'),
});
export type StaticFinding = z.infer<typeof StaticFindingSchema>;

/** Summary of the scanned repository's package.json */
export const PackageJsonSummarySchema = z.object({
  /** Package name from package.json */
  name: z.string(),
  /** npm scripts defined in the project */
  scripts: z.record(z.string(), z.string()),
  /** Production dependencies */
  dependencies: z.record(z.string(), z.string()),
});
export type PackageJsonSummary = z.infer<typeof PackageJsonSummarySchema>;

/**
 * The scan payload built by the CLI and POSTed to the worker.
 * Never contains full file contents — only snippets (≤800 chars each).
 */
export const ScanPayloadSchema = z.object({
  // Identity
  /** UUID generated locally by the CLI before submission */
  scanId: z.string().uuid(),
  /** The user's ShipKit API key — validated server-side */
  apiKey: z.string().min(1),
  /** Full GitHub repository URL */
  repoUrl: z.string().url(),
  /** Short repo name, e.g. "owner/repo" */
  repoName: z.string().min(1),

  // Framework context
  /** Framework detected during ingestion */
  framework: FrameworkTypeSchema,
  /** Auth library detected, e.g. 'next-auth', 'clerk', 'lucia', or null */
  authLibDetected: z.string().nullable(),
  /** Database library detected, e.g. 'prisma', 'drizzle', 'pg', or null */
  dbLibDetected: z.string().nullable(),

  // Static results (already computed locally)
  /** Issues found by the local static analysis engine */
  staticFindings: z.array(StaticFindingSchema),

  // Code snippets for LLM review
  /** API route handler snippets — used by the auth/error LLM prompts */
  routeSnippets: z.array(CodeSnippetSchema),
  /** Config file snippets (vercel.json, Dockerfile, etc.) */
  configSnippets: z.array(CodeSnippetSchema),
  /** Error handling pattern snippets */
  errorSnippets: z.array(CodeSnippetSchema),

  // File tree metadata — no full file contents
  /** Whether a Dockerfile is present in the repo root */
  hasDockerfile: z.boolean(),
  /** Whether a .env.example file exists */
  hasEnvExample: z.boolean(),
  /** Whether a health-check endpoint was detected */
  hasHealthCheck: z.boolean(),
  /** Whether a .gitignore file is present */
  hasGitignore: z.boolean(),
  /** Total number of API route files detected */
  routeCount: z.number().int().nonnegative(),
  /** Parsed summary of the root package.json */
  packageJson: PackageJsonSummarySchema,
});
export type ScanPayload = z.infer<typeof ScanPayloadSchema>;
