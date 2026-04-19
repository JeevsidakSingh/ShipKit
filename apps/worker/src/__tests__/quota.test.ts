import { describe, it, expect, vi } from 'vitest';
import { checkQuota } from '../middleware/quota';

/** Helper to create a mock req/res/next with a user attached */
function mockReqWithUser(
  plan: string,
  scansThisMonth: number,
): {
  req: Record<string, unknown>;
  res: { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
  next: ReturnType<typeof vi.fn>;
} {
  const req: Record<string, unknown> = { user: { id: 'u1', plan, scansThisMonth } };
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  const next = vi.fn();
  return { req, res, next };
}

describe('checkQuota', () => {
  it('allows free user with 2 scans (under limit of 3)', () => {
    const { req, res, next } = mockReqWithUser('free', 2);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('blocks free user at 3 scans with 429', () => {
    const { req, res, next } = mockReqWithUser('free', 3);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Monthly scan limit reached' }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('allows pro user with 9000 scans (unlimited plan)', () => {
    const { req, res, next } = mockReqWithUser('pro', 9000);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('blocks one_time user at 1 scan with 429', () => {
    const { req, res, next } = mockReqWithUser('one_time', 1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows team user with 9999 scans (unlimited plan)', () => {
    const { req, res, next } = mockReqWithUser('team', 9999);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('allows team user with 9998 scans (unlimited plan)', () => {
    const { req, res, next } = mockReqWithUser('team', 9998);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(next).toHaveBeenCalled();
  });

  it('blocks unknown plan with 429 (defaults to 0 limit)', () => {
    const { req, res, next } = mockReqWithUser('enterprise', 1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    checkQuota(req as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(next).not.toHaveBeenCalled();
  });
});
