import { z } from 'zod';
import type { ScanPayload } from '@shipkit/types';
import { callHaiku } from './client.js';
import { parseLLMResponse } from './parse.js';

/** Minimum confidence threshold — issues below this are discarded */
const MIN_CONFIDENCE = 0.6;

/** Raw shape of a single issue returned by the auth LLM call */
export const LLMIssueSchema = z.object({
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  file: z.string(),
  line: z.number().optional(),
  issue: z.string(),
  explanation: z.string(),
  confidence: z.number(),
});
export type LLMIssue = z.infer<typeof LLMIssueSchema>;

const LLMResponseSchema = z.object({
  issues: z.array(LLMIssueSchema),
});

/**
 * Builds the auth pattern analysis prompt from Section 07.1 of the architecture.
 * @param payload - The ScanPayload from the CLI
 * @returns The formatted prompt string
 */
export function buildAuthPrompt(payload: ScanPayload): string {
  const authFindings = payload.staticFindings
    .filter((f) => f.category === 'auth')
    .map((f) => f.message)
    .join('\n');

  const routeSnippetsText = payload.routeSnippets
    .map((s) => `FILE: ${s.file}\n${s.code}`)
    .join('\n---\n');

  return `You are a security engineer specializing in production-readiness for AI-generated (vibe-coded) web applications. Your job is to find REAL security issues, not hypothetical ones. Be conservative --- only flag things you are confident are problems.

FRAMEWORK: ${payload.framework}

AUTH LIBRARY DETECTED: ${payload.authLibDetected ?? 'none detected'}

ROUTE COUNT: ${payload.routeCount}

ALREADY FOUND BY STATIC ANALYSIS (do not re-report):
${authFindings}

API ROUTES TO REVIEW:
${routeSnippetsText}

Return ONLY valid JSON, no markdown, no explanation:
{
  "issues": [
    {
      "severity": "critical|high|medium|low",
      "file": "path/to/file.ts",
      "line": 42,
      "issue": "one-line description",
      "explanation": "why this is a real problem, 1-2 sentences",
      "confidence": 0.0
    }
  ]
}

Rules:
- If auth appears correctly implemented, return { "issues": [] }
- confidence < 0.7: still report but set severity one level lower
- Do not flag issues in commented-out code
- A route serving public data (e.g. GET /api/products) may not need auth`;
}

/**
 * Runs LLM-based auth pattern analysis on the scan payload.
 * Calls Claude Haiku, parses the JSON response, and filters low-confidence issues.
 * @param payload - The ScanPayload from the CLI
 * @returns Array of LLM-identified auth issues with confidence >= 0.6
 */
export async function analyzeAuth(payload: ScanPayload): Promise<LLMIssue[]> {
  const prompt = buildAuthPrompt(payload);
  const raw = await callHaiku(prompt);
  const result = parseLLMResponse(raw, LLMResponseSchema);
  return result.issues.filter((issue) => issue.confidence >= MIN_CONFIDENCE);
}
