import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ScanResult } from '@shipkit/types';

// --- Hoisted mocks ---
const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/dashboard',
}));

// Import after mocks
import { ScanTable } from '@/components/dashboard/ScanTable';

/** Builds a minimal ScanResult fixture with the given score. */
function makeScan(score: number): ScanResult {
  return {
    id: `scan-${score}`,
    repoUrl: 'https://github.com/user/repo',
    repoName: 'user/repo',
    framework: 'nextjs-app',
    status: 'complete',
    score: {
      overall: score,
      grade: score >= 80 ? 'ship-ready' : score >= 50 ? 'needs-fixes' : 'critical-blockers',
      breakdown: {},
    },
    issues: [],
    fixes: [],
    createdAt: '2026-04-20T10:00:00.000Z',
    completedAt: '2026-04-20T10:01:00.000Z',
    llmTokensUsed: 0,
  };
}

describe('ScanTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders green ScoreBadge for score >= 80', () => {
    render(<ScanTable scans={[makeScan(88)]} />);

    const badge = screen.getByText('88');
    expect(badge.className).toContain('green');
  });

  it('renders amber ScoreBadge for score 50-79', () => {
    render(<ScanTable scans={[makeScan(65)]} />);

    const badge = screen.getByText('65');
    expect(badge.className).toContain('amber');
  });

  it('renders red ScoreBadge for score < 50', () => {
    render(<ScanTable scans={[makeScan(40)]} />);

    const badge = screen.getByText('40');
    expect(badge.className).toContain('red');
  });
});
