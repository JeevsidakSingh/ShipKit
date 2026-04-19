import { type ZodType } from 'zod';

/**
 * Strips leading/trailing markdown code fences from a string.
 * Handles ```json ... ``` and ``` ... ``` variants.
 * @param raw - Raw string that may contain markdown fences
 * @returns Cleaned string with fences removed
 */
function stripMarkdownFences(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();
}

/**
 * Parses and validates a raw LLM response string against a Zod schema.
 * Strips markdown fences, parses JSON, and validates with Zod.
 * On any failure, logs the raw response prefix and returns schema.parse({ issues: [] }).
 *
 * @param raw - The raw text returned by the LLM
 * @param schema - Zod schema to validate against
 * @returns Validated, typed result or empty-issues fallback
 */
export function parseLLMResponse<T>(raw: string, schema: ZodType<T>): T {
  try {
    const cleaned = stripMarkdownFences(raw);
    const parsed = JSON.parse(cleaned) as unknown;
    return schema.parse(parsed);
  } catch {
    console.error(`LLM response parse failed. Raw (first 200 chars): ${raw.slice(0, 200)}`);
    return schema.parse({ issues: [] });
  }
}
