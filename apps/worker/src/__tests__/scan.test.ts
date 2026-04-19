import { vi, describe, it, expect, beforeEach } from 'vitest';

// ── Hoisted mocks (used inside vi.mock factories) ─────────────────────────────
const mockSingle = vi.hoisted(() => vi.fn());
const mockCreateScan = vi.hoisted(() => vi.fn());
const mockGetScan = vi.hoisted(() => vi.fn());
const mockGetIssuesByScan = vi.hoisted(() => vi.fn());

// ── Mock Bull to prevent real Redis connections ───────────────────────────────
vi.mock('bull', () => {
  const Queue = vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
  }));
  return { default: Queue };
});

// ── Mock supabase (used by verifyApiKey) ──────────────────────────────────────
vi.mock('../db/supabase', () => ({
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ single: mockSingle }),
      }),
    }),
  },
}));

// ── Mock rateLimit to always pass ─────────────────────────────────────────────
vi.mock('../middleware/rateLimit', () => ({
  rateLimit: vi.fn().mockReturnValue((_req: unknown, _res: unknown, next: () => void) => next()),
}));

// ── Mock db/scans functions ───────────────────────────────────────────────────
vi.mock('../db/scans', () => ({
  createScan: (...args: unknown[]) => mockCreateScan(...args),
  getScan: (...args: unknown[]) => mockGetScan(...args),
  getIssuesByScan: (...args: unknown[]) => mockGetIssuesByScan(...args),
  updateScanStatus: vi.fn(),
  persistIssues: vi.fn(),
}));

import request from 'supertest';
import { app } from '../index';
import type { ScanPayload } from '@shipkit/types';

/** Valid user row for a pro plan user */
const validUser = { id: 'user-1', plan: 'pro', scans_this_month: 0 };

/** Free-tier user already at the 3-scan quota */
const quotaExhaustedUser = { id: 'user-free', plan: 'free', scans_this_month: 3 };

/** Minimal valid ScanPayload */
const validBody: ScanPayload = {
  scanId: '00000000-0000-0000-0000-000000000001',
  apiKey: 'test-key',
  repoUrl: 'https://github.com/example/repo',
  repoName: 'example/repo',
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
  hasGitignore: false,
  routeCount: 0,
  packageJson: { name: 'test-app', scripts: {}, dependencies: {} },
};

const queuedScanRow = {
  id: validBody.scanId,
  user_id: 'user-1',
  repo_url: validBody.repoUrl,
  repo_name: validBody.repoName,
  framework: validBody.framework,
  status: 'queued',
  score: null,
  static_count: 0,
  llm_count: 0,
  error_message: null,
  llm_tokens_used: 0,
  created_at: '2026-04-19T00:00:00.000Z',
  completed_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockCreateScan.mockResolvedValue(queuedScanRow);
  mockGetIssuesByScan.mockResolvedValue([]);
});

describe('POST /api/v1/scan/analyze', () => {
  it('returns 202 with scanId when payload is valid and user is authenticated', async () => {
    mockSingle.mockResolvedValue({ data: validUser });

    const res = await request(app)
      .post('/api/v1/scan/analyze')
      .set('Authorization', 'Bearer valid-key')
      .send(validBody);

    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({
      scanId: validBody.scanId,
      status: 'queued',
      pollUrl: `/api/v1/scan/${validBody.scanId}`,
      estimatedMs: 15000,
    });
    expect(mockCreateScan).toHaveBeenCalledWith(
      expect.objectContaining({ scanId: validBody.scanId }),
      validUser.id,
    );
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await request(app)
      .post('/api/v1/scan/analyze')
      .send(validBody);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: 'Missing API key' });
  });

  it('returns 400 with Zod errors when payload is malformed', async () => {
    mockSingle.mockResolvedValue({ data: validUser });

    const res = await request(app)
      .post('/api/v1/scan/analyze')
      .set('Authorization', 'Bearer valid-key')
      .send({ repoUrl: 'not-a-url', framework: 'bad-framework' });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: 'Invalid payload' });
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('returns 429 when monthly quota is exhausted', async () => {
    mockSingle.mockResolvedValue({ data: quotaExhaustedUser });

    const res = await request(app)
      .post('/api/v1/scan/analyze')
      .set('Authorization', 'Bearer valid-key')
      .send(validBody);

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: 'Monthly scan limit reached' });
  });
});

describe('GET /api/v1/scan/:id', () => {
  it('returns the queued scan immediately after submission', async () => {
    mockSingle.mockResolvedValue({ data: validUser });
    mockGetScan.mockResolvedValue(queuedScanRow);

    const res = await request(app)
      .get(`/api/v1/scan/${validBody.scanId}`)
      .set('Authorization', 'Bearer valid-key');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: validBody.scanId,
      status: 'queued',
      repoUrl: validBody.repoUrl,
    });
  });

  it('returns 404 for a scan belonging to another user', async () => {
    mockSingle.mockResolvedValue({ data: validUser });
    // getScan returns null when user_id does not match
    mockGetScan.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/v1/scan/00000000-0000-0000-0000-000000000099')
      .set('Authorization', 'Bearer valid-key');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: 'Scan not found' });
  });
});
