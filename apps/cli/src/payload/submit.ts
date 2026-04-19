import type { ScanPayload } from '@shipkit/types';

const DEFAULT_API_URL = 'https://api.shipkit.dev';
const TIMEOUT_MS = 30_000;

export class SubmitError extends Error {
  constructor(
    message: string,
    public readonly code: 'quota_exceeded' | 'unauthorized' | 'network_timeout' | 'server_error',
  ) {
    super(message);
    this.name = 'SubmitError';
  }
}

/**
 * POSTs the scan payload to the ShipKit API.
 * Uses the paid endpoint when apiKey is provided; falls back to the free
 * (static-only, no LLM) endpoint otherwise.
 * @param payload - Assembled ScanPayload (without apiKey field).
 * @param apiKey - Optional ShipKit API key.
 * @returns scanId and pollUrl for the submitted scan job.
 * @throws SubmitError on 401, 429, network timeout, or unexpected server error.
 */
export async function submitPayload(
  payload: Omit<ScanPayload, 'apiKey'>,
  apiKey?: string,
): Promise<{ scanId: string; pollUrl: string }> {
  const baseUrl = process.env['SHIPKIT_API_URL'] ?? DEFAULT_API_URL;
  const endpoint = apiKey
    ? `${baseUrl}/api/v1/scan/analyze`
    : `${baseUrl}/api/v1/scan/free`;

  const body: Record<string, unknown> = { ...payload };
  if (apiKey) {
    body['apiKey'] = apiKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new SubmitError(
        'Request timed out after 30s — check your network connection.',
        'network_timeout',
      );
    }
    throw new SubmitError(
      `Network error: ${err instanceof Error ? err.message : 'unknown error'}`,
      'network_timeout',
    );
  }
  clearTimeout(timer);

  if (response.status === 401) {
    throw new SubmitError(
      'Invalid API key — verify your key at https://shipkit.dev/settings',
      'unauthorized',
    );
  }

  if (response.status === 429) {
    throw new SubmitError(
      'Quota exceeded — upgrade your plan at https://shipkit.dev/pricing',
      'quota_exceeded',
    );
  }

  if (!response.ok) {
    throw new SubmitError(
      `Server error (${response.status}) — please try again or contact support.`,
      'server_error',
    );
  }

  const json = (await response.json()) as { scanId?: string; pollUrl?: string };
  const scanId = json['scanId'] ?? payload.scanId;
  const pollUrl = json['pollUrl'] ?? `${baseUrl}/api/v1/scan/${scanId}/status`;

  return { scanId, pollUrl };
}
