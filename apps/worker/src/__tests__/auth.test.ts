import { vi, describe, it, expect } from 'vitest';

// Mock the supabase module before importing auth
vi.mock('../db/supabase', () => ({
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn(),
        }),
      }),
    }),
  },
}));

import { verifyApiKey } from '../middleware/auth';
import { supabase } from '../db/supabase';

/** Helper to create mock req/res/next objects */
function mockReqResNext(headers: Record<string, string> = {}): {
  req: Record<string, unknown>;
  res: { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
  next: ReturnType<typeof vi.fn>;
} {
  const req: Record<string, unknown> = { headers };
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  const next = vi.fn();
  return { req, res, next };
}

describe('verifyApiKey', () => {
  it('returns 401 when Authorization header is missing', async () => {
    const { req, res, next } = mockReqResNext();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing API key' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when Authorization header has no Bearer prefix', async () => {
    const { req, res, next } = mockReqResNext({ authorization: 'Basic abc123' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when API key is invalid (no user found)', async () => {
    const mockSingle = vi.fn().mockResolvedValue({ data: null });
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ single: mockSingle }),
      }),
    });
    const { req, res, next } = mockReqResNext({ authorization: 'Bearer bad-key' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid API key' });
    expect(next).not.toHaveBeenCalled();
  });

  it('attaches req.user and calls next() when key is valid', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: { id: 'user-1', plan: 'pro', scans_this_month: 5 },
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ single: mockSingle }),
      }),
    });
    const { req, res, next } = mockReqResNext({ authorization: 'Bearer valid-key' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(next).toHaveBeenCalled();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((req as any).user).toEqual({ id: 'user-1', plan: 'pro', scansThisMonth: 5 });
  });

  it('returns 503 when Supabase returns an unexpected error', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'NETWORK_ERROR', message: 'timeout' },
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ single: mockSingle }),
      }),
    });
    const { req, res, next } = mockReqResNext({ authorization: 'Bearer some-key' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 (not 503) when Supabase returns PGRST116 (no rows found)', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST116', message: 'no rows found' },
    });
    (supabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ single: mockSingle }),
      }),
    });
    const { req, res, next } = mockReqResNext({ authorization: 'Bearer unknown-key' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await verifyApiKey(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
