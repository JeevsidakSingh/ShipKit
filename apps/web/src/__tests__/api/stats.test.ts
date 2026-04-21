import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from '@/app/api/stats/route';

// Mock next/headers (used by createSupabaseServerClient → cookies())
vi.mock('next/headers', () => ({
  cookies: () => ({
    getAll: () => [],
    set: vi.fn(),
  }),
}));

const mockSupabase = {
  from: vi.fn(),
};

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: () => mockSupabase,
}));

/** Builds a chainable Supabase query mock that resolves to the given result */
function makeQueryMock(result: { count: number | null; error: null | { message: string } }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    then: undefined as unknown,
  };
  // Make it thenable so Promise.all can await it
  (chain as unknown as Promise<typeof result>).then = (
    resolve: (value: typeof result) => void,
  ) => Promise.resolve(result).then(resolve);
  return chain;
}

describe('GET /api/stats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns counts from Supabase when queries succeed', async () => {
    let callCount = 0;
    mockSupabase.from.mockImplementation(() => {
      callCount++;
      const counts = [42, 300, 17];
      return makeQueryMock({ count: counts[callCount - 1] ?? 0, error: null });
    });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.scansCount).toBe(42);
    expect(data.issuesCount).toBe(300);
    expect(data.fixesCount).toBe(17);
  });

  it('returns fallback values when Supabase queries fail', async () => {
    mockSupabase.from.mockImplementation(() =>
      makeQueryMock({ count: null, error: { message: 'connection refused' } }),
    );

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.scansCount).toBe(1240);
    expect(data.issuesCount).toBe(8491);
    expect(data.fixesCount).toBe(412);
  });

  it('returns fallback values when Supabase client throws', async () => {
    mockSupabase.from.mockImplementation(() => {
      throw new Error('DB is down');
    });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.scansCount).toBe(1240);
    expect(data.issuesCount).toBe(8491);
    expect(data.fixesCount).toBe(412);
  });
});
