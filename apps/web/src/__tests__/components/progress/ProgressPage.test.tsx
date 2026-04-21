import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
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

describe('ProgressPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts polling on mount — calls fetch with correct scan URL', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'queued', repoUrl: 'https://github.com/u/r' }),
    });

    renderWithClient(<ProgressPage />);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/v1/scan/scan-123');
    });
  });

  it('redirects to /scan/:id when status is complete', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'complete', repoUrl: 'https://github.com/u/r' }),
    });

    renderWithClient(<ProgressPage />);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/scan/scan-123');
    });
  });

  it('shows error state when status is failed', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'failed', errorMessage: 'Repo not found' }),
    });

    renderWithClient(<ProgressPage />);

    await waitFor(() => {
      expect(screen.getByText(/repo not found/i)).toBeInTheDocument();
    });
  });
});
