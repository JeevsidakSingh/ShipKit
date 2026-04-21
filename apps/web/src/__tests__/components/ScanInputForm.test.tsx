import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScanInputForm } from '@/components/landing/ScanInputForm';

// --- Mocks ---

const { mockPush, mockToastError } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('sonner', () => ({
  toast: { error: mockToastError },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// --- Tests ---

describe('ScanInputForm', () => {
  it('submits valid GitHub URL to POST /api/scan and redirects on 202', async () => {
    const user = userEvent.setup();

    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      status: 202,
      ok: true,
      json: async () => ({ scanId: 'abc123' }),
    });

    render(<ScanInputForm />);

    const input = screen.getByRole('textbox', { name: /github repository url/i });
    await user.type(input, 'https://github.com/user/repo');

    const button = screen.getByRole('button', { name: /scan free/i });
    await user.click(button);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledOnce();
      expect(fetch).toHaveBeenCalledWith('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl: 'https://github.com/user/repo' }),
      });
      expect(mockPush).toHaveBeenCalledWith('/scan/abc123/progress');
    });
  });

  it('shows inline error for non-GitHub URL without calling fetch', async () => {
    const user = userEvent.setup();

    render(<ScanInputForm />);

    const input = screen.getByRole('textbox', { name: /github repository url/i });
    await user.type(input, 'https://example.com/user/repo');

    const button = screen.getByRole('button', { name: /scan free/i });
    await user.click(button);

    // Error message must appear
    expect(
      await screen.findByText(/please enter a valid github url/i),
    ).toBeInTheDocument();

    // fetch must NOT have been called
    expect(fetch).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows loading state during submission (button disabled, text changes)', async () => {
    const user = userEvent.setup();

    // Never-resolving promise so we can inspect mid-flight state
    let resolve: (value: unknown) => void;
    const pending = new Promise((r) => {
      resolve = r;
    });

    (fetch as ReturnType<typeof vi.fn>).mockReturnValueOnce(pending);

    render(<ScanInputForm />);

    const input = screen.getByRole('textbox', { name: /github repository url/i });
    await user.type(input, 'https://github.com/user/repo');

    const button = screen.getByRole('button', { name: /scan free/i });

    // Click — don't await (fetch is still pending)
    await user.click(button);

    // Button should now show loading text and be disabled
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /scanning/i })).toBeDisabled();
    });

    // Resolve the fetch so the component finishes
    act(() => {
      resolve({
        status: 202,
        ok: true,
        json: async () => ({ scanId: 'xyz' }),
      });
    });

    await waitFor(() => {
      // Button text reverts after completion
      expect(screen.getByRole('button', { name: /scan free/i })).toBeInTheDocument();
    });
  });
});
