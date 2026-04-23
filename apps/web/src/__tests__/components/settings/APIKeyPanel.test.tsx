import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Mock } from 'vitest';
import type { User } from '@shipkit/types';

vi.mock('@/contexts/UserContext', () => ({
  useUserContext: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const mockInvalidateQueries = vi.fn();
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

vi.mock('@/lib/query-keys', () => ({
  queryKeys: { user: () => ['user'] },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    title,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    title?: string;
  }) => (
    <button onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  ),
}));

import { useUserContext } from '@/contexts/UserContext';
import { APIKeyPanel } from '@/components/settings/APIKeyPanel';
import { toast } from 'sonner';

const mockUser: User = {
  id: 'abcdef12-3456-7890-abcd-ef1234567890',
  email: 'test@example.com',
  plan: 'pro',
  scansThisMonth: 2,
  quotaResetAt: '2026-05-01T00:00:00.000Z',
  githubId: '12345',
  githubUsername: 'testuser',
  stripeCustomerId: 'cus_test',
  stripeSubId: 'sub_test',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('APIKeyPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useUserContext as Mock).mockReturnValue({ user: mockUser, isLoading: false });
  });

  it('renders the masked API key using last 4 chars of user id', () => {
    render(<APIKeyPanel />);
    const maskedKey = screen.getByTestId('masked-key');
    expect(maskedKey.textContent).toContain('sk-ship-');
    // last 4 chars of mockUser.id
    expect(maskedKey.textContent).toContain('7890');
  });

  it('Copy button is always disabled with tooltip explaining why', () => {
    render(<APIKeyPanel />);
    const copyBtn = screen.getByText('Copy');
    expect(copyBtn).toBeDisabled();
    expect(copyBtn).toHaveAttribute(
      'title',
      'Key can only be copied immediately after generation — regenerate to get a new key',
    );
  });

  it('regenerate shows confirmation warning before calling endpoint', async () => {
    window.confirm = vi.fn().mockReturnValue(true);
    global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response);

    render(<APIKeyPanel />);
    const regenerateBtn = screen.getByText('Regenerate Key');
    fireEvent.click(regenerateBtn);

    await waitFor(() => {
      expect(window.confirm).toHaveBeenCalledWith(
        expect.stringMatching(/invalid/i),
      );
    });

    expect(global.fetch).toHaveBeenCalledWith('/api/settings/regenerate-key', {
      method: 'POST',
    });
  });

  it('regenerate does NOT call endpoint when user cancels confirmation', async () => {
    window.confirm = vi.fn().mockReturnValue(false);
    global.fetch = vi.fn();

    render(<APIKeyPanel />);
    const regenerateBtn = screen.getByText('Regenerate Key');
    fireEvent.click(regenerateBtn);

    expect(window.confirm).toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('shows success toast after successful regeneration', async () => {
    window.confirm = vi.fn().mockReturnValue(true);
    global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response);

    render(<APIKeyPanel />);
    fireEvent.click(screen.getByText('Regenerate Key'));

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('API key regenerated');
    });
  });

  it('invalidates user query cache after successful regeneration', async () => {
    window.confirm = vi.fn().mockReturnValue(true);
    global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response);

    render(<APIKeyPanel />);
    fireEvent.click(screen.getByText('Regenerate Key'));

    await waitFor(() => {
      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: ['user'] });
    });
  });

  it('shows error toast when regeneration fails', async () => {
    window.confirm = vi.fn().mockReturnValue(true);
    global.fetch = vi.fn().mockResolvedValue({ ok: false } as Response);

    render(<APIKeyPanel />);
    fireEvent.click(screen.getByText('Regenerate Key'));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to regenerate key');
    });
  });
});
