import Anthropic from '@anthropic-ai/sdk';

const HAIKU_MODEL = 'claude-haiku-4-5';
const SONNET_MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 1000;
const MAX_RETRIES = 3;

let _client: Anthropic | null = null;

/**
 * Returns the lazily-initialised Anthropic client singleton.
 * Throws at call time (not import time) if ANTHROPIC_API_KEY is missing.
 */
function getClient(): Anthropic {
  if (!_client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY environment variable is not set');
    _client = new Anthropic({ apiKey });
  }
  return _client;
}

/**
 * Sleeps for the given number of milliseconds.
 * @param ms - Duration in milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls a Claude model with exponential backoff on rate-limit errors.
 * @param model - The Claude model ID to use
 * @param prompt - The user prompt text
 * @returns The text content of the first response block
 */
async function callModel(model: string, prompt: string): Promise<string> {
  const client = getClient();
  let lastError: Error = new Error('Unknown error');

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await client.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: prompt }],
      });

      const block = response.content[0];
      if (block?.type === 'text') return block.text;
      throw new Error('Unexpected response content type from Anthropic API');
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) {
        lastError = err;
        await sleep(Math.pow(2, attempt) * 1000);
      } else {
        throw err;
      }
    }
  }

  throw lastError;
}

/**
 * Sends a prompt to Claude Haiku 4.5 (fast, cheap — used for static analysis).
 * Retries up to 3 times on rate-limit errors with exponential backoff.
 * @param prompt - The user prompt text
 * @returns The model's text response
 */
export async function callHaiku(prompt: string): Promise<string> {
  return callModel(HAIKU_MODEL, prompt);
}

/**
 * Sends a prompt to Claude Sonnet 4.6 (higher quality — used for fix generation).
 * Retries up to 3 times on rate-limit errors with exponential backoff.
 * @param prompt - The user prompt text
 * @returns The model's text response
 */
export async function callSonnet(prompt: string): Promise<string> {
  return callModel(SONNET_MODEL, prompt);
}

/** Exposed for testing only — resets the client singleton. */
export function _resetClientForTests(): void {
  _client = null;
}
