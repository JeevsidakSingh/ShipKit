import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/scan/route';

// Mock env module
vi.mock('@/lib/env', () => ({
  getServerEnv: () => ({ SHIPKIT_WORKER_URL: 'http://worker.test' }),
}));

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function makeRequest(body: unknown, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest('http://localhost/api/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('POST /api/scan', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('returns 202 with scanId when worker accepts a valid GitHub URL', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 202,
      json: async () => ({
        scanId: 'test-id',
        status: 'queued',
        pollUrl: '/api/v1/scan/test-id',
      }),
    });

    const req = makeRequest({ repoUrl: 'https://github.com/owner/repo' });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(202);
    expect(data.scanId).toBe('test-id');
    expect(data.status).toBe('queued');
    expect(data.pollUrl).toBe('/api/v1/scan/test-id');
  });

  it('returns 400 with error message when repoUrl is not a GitHub URL', async () => {
    const req = makeRequest({ repoUrl: 'https://gitlab.com/owner/repo' });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('repoUrl must be a valid GitHub repository URL');
  });

  it('returns 400 with validation details when repoUrl is missing', async () => {
    const req = makeRequest({});
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('Invalid request');
    expect(Array.isArray(data.details)).toBe(true);
  });

  it('returns 502 when worker is unreachable (network error)', async () => {
    mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const req = makeRequest({ repoUrl: 'https://github.com/owner/repo' });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(502);
    expect(data.error).toBe('Worker unreachable');
  });

  it('forwards Authorization header to the worker', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 202,
      json: async () => ({ scanId: 'x', status: 'queued', pollUrl: '/api/v1/scan/x' }),
    });

    const req = makeRequest(
      { repoUrl: 'https://github.com/owner/repo' },
      { Authorization: 'Bearer my-api-key' },
    );
    await POST(req);

    const [, fetchOptions] = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = fetchOptions.headers as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer my-api-key');
  });

  it('proxies 429 from worker', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 429,
      json: async () => ({ error: 'Quota exceeded', upgradeUrl: 'https://shipkit.dev/pricing' }),
    });

    const req = makeRequest({ repoUrl: 'https://github.com/owner/repo' });
    const res = await POST(req);

    expect(res.status).toBe(429);
    const data = await res.json();
    expect(data.error).toBe('Quota exceeded');
  });
});
