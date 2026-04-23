import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Mock } from 'vitest';
import type { ScanResult, User } from '@shipkit/types';

// --- Hoisted mocks ---
const { mockPush, mockRedirect } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRedirect: vi.fn().mockImplementation(() => { throw new Error('NEXT_REDIRECT'); }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/dashboard',
  redirect: mockRedirect,
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQuery: vi.fn(),
  };
});

vi.mock('@/contexts/UserContext', () => ({
  useUserContext: vi.fn(),
  UserContext: React.createContext({ user: null, isLoading: false }),
}));

const mockGetUser = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
  })),
}));

vi.mock('@/components/landing/Nav', () => ({
  Nav: () => <nav data-testid="nav" />,
}));

// Import after mocks
import { useQuery } from '@tanstack/react-query';
import { useUserContext } from '@/contexts/UserContext';
import { DashboardContent } from '@/app/dashboard/DashboardContent';
import DashboardPage from '@/app/dashboard/page';

// --- Fixtures ---
const mockUser: User = {
  id: '11111111-1111-1111-1111-111111111111',
  email: 'test@test.com',
  plan: 'free',
  scansThisMonth: 1,
  quotaResetAt: '2026-05-01T00:00:00.000Z',
  githubId: null,
  githubUsername: null,
  stripeCustomerId: null,
  stripeSubId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const mockScan: ScanResult = {
  id: '22222222-2222-2222-2222-222222222222',
  repoUrl: 'https://github.com/user/repo',
  repoName: 'user/repo',
  framework: 'nextjs-app',
  status: 'complete',
  score: {
    overall: 75,
    grade: 'needs-fixes',
    breakdown: { auth: 60 },
  },
  issues: [],
  fixes: [],
  createdAt: '2026-04-20T10:00:00.000Z',
  completedAt: '2026-04-20T10:01:00.000Z',
  llmTokensUsed: 0,
};

describe('DashboardPage (server component auth gate)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls redirect("/login") when Supabase returns no user', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    // Next.js redirect() throws a special NEXT_REDIRECT error; wrap in try/catch
    try {
      await DashboardPage();
    } catch {
      // expected — redirect throws in Next.js 14
    }

    expect(mockRedirect).toHaveBeenCalledWith('/login');
  });
});

describe('DashboardContent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows EmptyState when scans array is empty', () => {
    (useUserContext as Mock).mockReturnValue({ user: mockUser, isLoading: false });
    (useQuery as Mock).mockReturnValue({ data: [], isLoading: false, isError: false });

    render(<DashboardContent />);

    expect(screen.getByText(/no scans yet/i)).toBeInTheDocument();
  });

  it('shows scan rows when scans exist', () => {
    (useUserContext as Mock).mockReturnValue({ user: mockUser, isLoading: false });
    (useQuery as Mock).mockReturnValue({ data: [mockScan], isLoading: false, isError: false });

    render(<DashboardContent />);

    expect(screen.getByText('user/repo')).toBeInTheDocument();
  });

  it('shows loading state while data is fetching', () => {
    (useUserContext as Mock).mockReturnValue({ user: null, isLoading: true });
    (useQuery as Mock).mockReturnValue({ data: undefined, isLoading: true, isError: false });

    render(<DashboardContent />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });
});
