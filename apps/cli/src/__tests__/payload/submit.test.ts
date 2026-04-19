import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ScanPayload } from '@shipkit/types';

// ── Mock global fetch ──────────────────────────────────────────────────────────
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

import { submitPayload, SubmitError } from '../../payload/submit.js';

const makePayload = (): Omit<ScanPayload, 'apiKey'> => ({
  scanId: '11111111-1111-4111-8111-111111111111',
  repoUrl: 'https://github.com/owner/repo',
  repoName: 'owner/repo',
  framework: 'nextjs-app',
  authLibDetected: null,
  dbLibDetected: null,
  staticFindings: [],
  routeSnippets: [],
  configSnippets: [],
  errorSnippets: [],
  hasDockerfile: false,
  hasEnvExample: false,
  hasHealthCheck: false,
  hasGitignore: true,
  routeCount: 0,
  packageJson: { name: 'app', scripts: {}, dependencies: {} },
});

const okResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('submitPayload', () => {
  afterEach(() => {
    vi.clearAllMocks();
    delete process.env['SHIPKIT_API_URL'];
  });

  it('returns scanId and pollUrl on success', async () => {
    fetchMock.mockResolvedValueOnce(
      okResponse({ scanId: 'abc-123', pollUrl: 'https://api.shipkit.dev/api/v1/scan/abc-123/status' }),
    );

    const result = await submitPayload(makePayload(), 'sk-valid-key');

    expect(result.scanId).toBe('abc-123');
    expect(result.pollUrl).toContain('abc-123');
  });

  it('sends to free endpoint when no apiKey is provided', async () => {
    fetchMock.mockResolvedValueOnce(okResponse({ scanId: 'free-123' }));

    await submitPayload(makePayload());

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/v1/scan/free');
  });

  it('sends to paid endpoint when apiKey is provided', async () => {
    fetchMock.mockResolvedValueOnce(okResponse({ scanId: 'paid-123' }));

    await submitPayload(makePayload(), 'sk-key');

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/v1/scan/analyze');
  });

  it('throws SubmitError with quota_exceeded code on 429', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 429 }));

    const err = await submitPayload(makePayload(), 'sk-key').catch((e) => e);

    expect(err).toBeInstanceOf(SubmitError);
    expect((err as SubmitError).code).toBe('quota_exceeded');
    expect((err as SubmitError).message).toContain('Quota exceeded');
    expect((err as SubmitError).message).toContain('shipkit.dev/pricing');
  });

  it('throws SubmitError with unauthorized code on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));

    const err = await submitPayload(makePayload(), 'sk-bad').catch((e) => e);

    expect(err).toBeInstanceOf(SubmitError);
    expect((err as SubmitError).code).toBe('unauthorized');
    expect((err as SubmitError).message).toContain('Invalid API key');
  });

  it('throws SubmitError with network_timeout when fetch rejects with AbortError', async () => {
    const abortError = new Error('The user aborted a request.');
    abortError.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(abortError);

    const err = await submitPayload(makePayload(), 'sk-key').catch((e) => e);

    expect(err).toBeInstanceOf(SubmitError);
    expect((err as SubmitError).code).toBe('network_timeout');
    expect((err as SubmitError).message).toContain('timed out');
  });

  it('throws SubmitError with network_timeout on generic network failure', async () => {
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const err = await submitPayload(makePayload()).catch((e) => e);

    expect(err).toBeInstanceOf(SubmitError);
    expect((err as SubmitError).code).toBe('network_timeout');
  });

  it('throws SubmitError with server_error on unexpected 5xx', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));

    const err = await submitPayload(makePayload(), 'sk-key').catch((e) => e);

    expect(err).toBeInstanceOf(SubmitError);
    expect((err as SubmitError).code).toBe('server_error');
    expect((err as SubmitError).message).toContain('503');
  });

  it('uses SHIPKIT_API_URL env var when set', async () => {
    process.env['SHIPKIT_API_URL'] = 'https://self-hosted.example.com';
    fetchMock.mockResolvedValueOnce(okResponse({ scanId: 'x' }));

    await submitPayload(makePayload(), 'sk-key');

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('https://self-hosted.example.com');
  });

  it('falls back to payload.scanId when server omits scanId in response', async () => {
    fetchMock.mockResolvedValueOnce(okResponse({}));
    const payload = makePayload();

    const result = await submitPayload(payload, 'sk-key');

    expect(result.scanId).toBe(payload.scanId);
  });
});
