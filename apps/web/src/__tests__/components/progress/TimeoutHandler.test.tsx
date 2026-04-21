import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ProgressPage from '@/app/scan/[id]/progress/page';

const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ id: 'scan-123' }),
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('TimeoutHandler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'analyzing', repoUrl: 'https://github.com/u/r' }),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('appears after 90s of running status', async () => {
    renderWithClient(<ProgressPage />);

    // Flush the initial fetch + React Query state update
    await act(async () => {
      await vi.runAllTicks();
    });

    // Advance past the 90-second threshold while status is 'running'
    await act(async () => {
      vi.advanceTimersByTime(91000);
      await vi.runAllTicks();
    });

    expect(screen.getByText(/taking longer than expected/i)).toBeInTheDocument();
  });
});
