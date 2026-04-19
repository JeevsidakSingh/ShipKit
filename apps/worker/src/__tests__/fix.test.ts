import { vi, describe, it, expect, beforeEach } from 'vitest';

// ── Hoisted mocks ─────────────────────────────────────────────────────────────
const mockSingle = vi.hoisted(() => vi.fn());
const mockGetScan = vi.hoisted(() => vi.fn());
const mockGetIssuesByIds = vi.hoisted(() => vi.fn());
const mockPersistFix = vi.hoisted(() => vi.fn());
const mockGenerateFix = vi.hoisted(() => vi.fn());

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

// ── Mock db/scans ─────────────────────────────────────────────────────────────
vi.mock('../db/scans', () => ({
  getScan: (...args: unknown[]) => mockGetScan(...args),
  createScan: vi.fn(),
  updateScanStatus: vi.fn(),
  persistIssues: vi.fn(),
  getIssuesByScan: vi.fn().mockResolvedValue([]),
}));

// ── Mock db/fixes ─────────────────────────────────────────────────────────────
vi.mock('../db/fixes', () => ({
  getIssuesByIds: (...args: unknown[]) => mockGetIssuesByIds(...args),
  persistFix: (...args: unknown[]) => mockPersistFix(...args),
  markFixApplied: vi.fn(),
  getFixesByScan: vi.fn().mockResolvedValue([]),
}));

// ── Mock generateFix ──────────────────────────────────────────────────────────
vi.mock('../llm/fix', () => ({
  generateFix: (...args: unknown[]) => mockGenerateFix(...args),
  buildFixPrompt: vi.fn(),
}));

import request from 'supertest';
import { app } from '../index';

const SCAN_ID = '00000000-0000-0000-0000-000000000001';
const ISSUE_ID = '00000000-0000-0000-0000-000000000002';

const proUser = { id: 'user-pro', plan: 'pro', scans_this_month: 0 };
const freeUser = { id: 'user-free', plan: 'free', scans_this_month: 0 };

const mockScan = {
  id: SCAN_ID,
  user_id: 'user-pro',
  repo_url: 'https://github.com/example/repo',
  repo_name: 'example/repo',
  framework: 'nextjs-app',
  status: 'complete',
  score: 72,
  static_count: 3,
  llm_count: 2,
  error_message: null,
  llm_tokens_used: 0,
  created_at: '2026-04-19T00:00:00.000Z',
  completed_at: '2026-04-19T00:01:00.000Z',
};

const mockIssueRow = {
  id: ISSUE_ID,
  message: 'Missing auth check',
  explanation: 'Route handler has no auth guard',
  severity: 'high',
  file_path: 'src/app/api/route.ts',
  line_number: 12,
};

const mockFix = {
  issueId: ISSUE_ID,
  patch: '--- a/src/app/api/route.ts\n+++ b/src/app/api/route.ts',
  description: 'Add auth guard to route handler',
  confidence: 0.9,
  warnings: [],
  additionalSteps: [],
  type: 'patch' as const,
};

const mockDbFix = {
  id: '00000000-0000-0000-0000-000000000003',
  issue_id: ISSUE_ID,
  ...mockFix,
  fix_type: 'patch',
  status: 'pending',
  applied_at: null,
  created_at: '2026-04-19T00:02:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGenerateFix.mockResolvedValue(mockFix);
  mockPersistFix.mockResolvedValue(mockDbFix);
});

describe('POST /api/v1/fix/generate', () => {
  it('returns 403 for free plan users', async () => {
    mockSingle.mockResolvedValue({ data: freeUser });

    const res = await request(app)
      .post('/api/v1/fix/generate')
      .set('Authorization', 'Bearer free-key')
      .send({ scanId: SCAN_ID, issueIds: [ISSUE_ID] });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: expect.stringContaining('Pro or Team') });
  });

  it('returns generated fixes for a pro user with a valid scanId', async () => {
    mockSingle.mockResolvedValue({ data: proUser });
    mockGetScan.mockResolvedValue(mockScan);
    mockGetIssuesByIds.mockResolvedValue([mockIssueRow]);

    const res = await request(app)
      .post('/api/v1/fix/generate')
      .set('Authorization', 'Bearer pro-key')
      .send({ scanId: SCAN_ID, issueIds: [ISSUE_ID] });

    expect(res.status).toBe(200);
    expect(res.body.fixes).toHaveLength(1);
    expect(res.body.fixes[0]).toMatchObject({
      issueId: ISSUE_ID,
      description: 'Add auth guard to route handler',
      confidence: 0.9,
    });
    expect(mockGenerateFix).toHaveBeenCalledOnce();
    expect(mockPersistFix).toHaveBeenCalledWith(mockFix, ISSUE_ID);
  });

  it('returns 404 for an invalid scanId (scan not found)', async () => {
    mockSingle.mockResolvedValue({ data: proUser });
    mockGetScan.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/fix/generate')
      .set('Authorization', 'Bearer pro-key')
      .send({ scanId: SCAN_ID, issueIds: [ISSUE_ID] });

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: 'Scan not found' });
  });
});
