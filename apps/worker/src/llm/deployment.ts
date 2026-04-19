import { z } from 'zod';
import type { ScanPayload } from '@shipkit/types';
import { callHaiku } from './client.js';
import { parseLLMResponse } from './parse.js';
import { LLMIssueSchema } from './auth.js';
import type { LLMIssue } from './auth.js';

/** Minimum confidence threshold — issues below this are discarded */
const MIN_CONFIDENCE = 0.6;

const LLMResponseSchema = z.object({
  issues: z.array(LLMIssueSchema),
});

/** Categories of static findings relevant to deployment analysis */
const DEPLOYMENT_CATEGORIES = new Set(['deployment', 'config', 'errors']);

/**
 * Builds the deployment readiness analysis prompt from Section 07.2 of the architecture.
 * @param payload - The ScanPayload from the CLI
 * @returns The formatted prompt string
 */
export function buildDeploymentPrompt(payload: ScanPayload): string {
  const relevantFindings = payload.staticFindings
    .filter((f) => DEPLOYMENT_CATEGORIES.has(f.category))
    .map((f) => f.message)
    .join('\n');

  const configSnippetsText = payload.configSnippets
    .map((s) => `FILE: ${s.file}\n${s.code}`)
    .join('\n---\n');

  const errorSnippetsText = payload.errorSnippets
    .map((s) => `FILE: ${s.file}\n${s.code}`)
    .join('\n---\n');

  return `You are reviewing a vibe-coded app for production deployment readiness. Flag only actionable issues that would prevent safe production deploy.

FRAMEWORK: ${payload.framework}
HAS_DOCKERFILE: ${payload.hasDockerfile}
HAS_ENV_EXAMPLE: ${payload.hasEnvExample}
HAS_HEALTH_CHECK: ${payload.hasHealthCheck}
SCRIPTS: ${JSON.stringify(payload.packageJson.scripts)}

ALREADY FOUND BY STATIC ANALYSIS (do not re-report):
${relevantFindings}

CONFIG SNIPPETS:
${configSnippetsText}

ERROR HANDLING SNIPPETS:
${errorSnippetsText}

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
- Flag only if hasDockerfile=false when deploy target needs it
- Flag localhost URLs in config files
- Flag missing start script
- Flag raw env vars referenced in code without validation
- If app appears deployment-ready, return { "issues": [] }
- Return ONLY valid JSON, no markdown, no explanation`;
}

/**
 * Runs LLM-based deployment readiness analysis on the scan payload.
 * Calls Claude Haiku, parses the JSON response, and filters low-confidence issues.
 * @param payload - The ScanPayload from the CLI
 * @returns Array of LLM-identified deployment issues with confidence >= 0.6
 */
export async function analyzeDeployment(payload: ScanPayload): Promise<LLMIssue[]> {
  const prompt = buildDeploymentPrompt(payload);
  const raw = await callHaiku(prompt);
  const result = parseLLMResponse(raw, LLMResponseSchema);
  return result.issues.filter((issue) => issue.confidence >= MIN_CONFIDENCE);
}
