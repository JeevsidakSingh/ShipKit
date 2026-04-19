import { z } from 'zod';
import type { Issue } from '@shipkit/types';
import { callSonnet } from './client.js';

/** Shape of a generated code fix with optional patch */
export interface GeneratedFix {
  issueId: string;
  patch: string | null;
  description: string;
  confidence: number;
  warnings: string[];
  additionalSteps: string[];
  type: 'patch' | 'new-file' | 'instructions-only';
}

const GeneratedFixResponseSchema = z.object({
  patch: z.string().nullable(),
  description: z.string(),
  confidence: z.number(),
  warnings: z.array(z.string()),
  additionalSteps: z.array(z.string()),
  type: z.enum(['patch', 'new-file', 'instructions-only']),
});

/** Fallback returned when the LLM response cannot be parsed */
function makeFallbackFix(issueId: string): GeneratedFix {
  return {
    issueId,
    patch: null,
    description: 'Manual fix required: parse failure',
    confidence: 0,
    warnings: [],
    additionalSteps: [],
    type: 'instructions-only',
  };
}

/**
 * Builds a fix-generation prompt for a single issue.
 * @param issue - The Issue to fix
 * @param snippet - Relevant code context, max 800 chars
 * @returns The formatted prompt string
 */
export function buildFixPrompt(issue: Issue, snippet: string): string {
  return `Generate a minimal, correct, safe code fix for this issue. Return ONLY JSON — no markdown, no preamble:

ISSUE TITLE: ${issue.title}
FILE: ${issue.file}
SEVERITY: ${issue.severity}
DESCRIPTION: ${issue.description}

CODE CONTEXT:
${snippet}

Return this exact JSON shape:
{
  "patch": "unified diff string | null",
  "description": "one sentence",
  "confidence": 0.0,
  "warnings": [],
  "additionalSteps": [],
  "type": "patch|new-file|instructions-only"
}

If no safe automated fix exists: { "patch": null, "description": "Manual fix required: <reason>", "confidence": 0, "warnings": [], "additionalSteps": [], "type": "instructions-only" }`;
}

/**
 * Calls Claude Sonnet to generate a code fix for a single issue.
 * Falls back to a null-patch result if the LLM response cannot be parsed.
 * @param issue - The Issue to fix (paid tiers only)
 * @param snippet - Relevant code context, max 800 chars
 * @returns A GeneratedFix with the patch (or null) and metadata
 */
export async function generateFix(issue: Issue, snippet: string): Promise<GeneratedFix> {
  const prompt = buildFixPrompt(issue, snippet);

  let raw: string;
  try {
    raw = await callSonnet(prompt);
  } catch {
    return makeFallbackFix(issue.id);
  }

  // Strip markdown fences manually — parseLLMResponse falls back to { issues: [] }
  // which would fail validation against GeneratedFixResponseSchema, so we parse directly.
  const cleaned = raw
    .replace(/^```(?:json)?\s*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();

  let parsed: z.infer<typeof GeneratedFixResponseSchema>;
  try {
    const json = JSON.parse(cleaned) as unknown;
    parsed = GeneratedFixResponseSchema.parse(json);
  } catch {
    console.error(`generateFix parse failed. Raw (first 200 chars): ${raw.slice(0, 200)}`);
    return makeFallbackFix(issue.id);
  }

  const description =
    parsed.patch === null && !parsed.description.startsWith('Manual fix required:')
      ? `Manual fix required: ${parsed.description}`
      : parsed.description;

  return {
    issueId: issue.id,
    patch: parsed.patch,
    description,
    confidence: parsed.confidence,
    warnings: parsed.warnings,
    additionalSteps: parsed.additionalSteps,
    type: parsed.type,
  };
}
