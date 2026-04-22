import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Mock } from 'vitest';
import type { ScanResult, User } from '@shipkit/types';

// --- Hoisted mocks ---
const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/scan/test-id',
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQuery: vi.fn(),
  };
});

// Import after mocks are set up
import { useQuery } from '@tanstack/react-query';
import ReportPageWrapper from '@/app/scan/[id]/page';

// --- Fixtures ---
const mockScan: ScanResult = {
  id: '22222222-2222-2222-2222-222222222222',
  repoUrl: 'https://github.com/user/repo',
  repoName: 'user/repo',
  framework: 'nextjs-app',
  status: 'complete',
  score: {
    overall: 65,
    grade: 'needs-fixes',
    breakdown: { auth: 50, secrets: 80 },
  },
  issues: [
    {
      id: '33333333-3333-3333-3333-333333333333',
      severity: 'high',
      category: 'auth',
      title: 'Missing auth',
      description: 'No authentication guard on this route.',
      file: 'api/route.ts',
      fixable: true,
      is_false_positive: false,
    },
  ],
  fixes: [],
  createdAt: '2026-04-20T10:00:00.000Z',
  completedAt: '2026-04-20T10:01:00.000Z',
  llmTokensUsed: 0,
  errorMessage: undefined,
};

const mockFreeUser: User = {
  id: '44444444-4444-4444-4444-444444444444',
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

const mockProUser: User = {
  ...mockFreeUser,
  id: '55555555-5555-5555-5555-555555555555',
  plan: 'pro',
};

const pageProps = { params: { id: 'test-id' } };

/**
 * Sets up useQuery to return scan + user data based on queryKey[0].
 */
function setupUseQuery(user: User | null) {
  (useQuery as Mock).mockImplementation(({ queryKey }: { queryKey: readonly unknown[] }) => {
    if (queryKey[0] === 'scan') {
      return { data: mockScan, isLoading: false, isError: false };
    }
    if (queryKey[0] === 'user') {
      return { data: user, isLoading: false, isError: false };
    }
    return { data: undefined, isLoading: false, isError: false };
  });
}

describe('ReportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear localStorage to reset UpgradeBanner dismissed state
    localStorage.clear();
  });

  it('shows UpgradeBanner for free users when LLM-fixable issues exist', () => {
    setupUseQuery(mockFreeUser);

    render(<ReportPageWrapper {...pageProps} />);

    expect(screen.getByText(/auto-fix prs available/i)).toBeInTheDocument();
  });

  it('does NOT show UpgradeBanner for pro users', () => {
    setupUseQuery(mockProUser);

    render(<ReportPageWrapper {...pageProps} />);

    expect(screen.queryByText(/auto-fix prs available/i)).not.toBeInTheDocument();
  });
});
