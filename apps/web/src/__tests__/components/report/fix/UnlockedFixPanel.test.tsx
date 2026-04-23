import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UnlockedFixPanel } from '@/components/report/fix/UnlockedFixPanel';
import type { GeneratedFix } from '@shipkit/types';

const mockFix: GeneratedFix = {
  issueId: '11111111-1111-1111-1111-111111111111',
  patch:
    '--- a/src/lib/openai.ts\n+++ b/src/lib/openai.ts\n@@ -1,5 +1,5 @@\n-const openai = new OpenAI({\n- apiKey: "sk-proj-abc123",\n+const openai = new OpenAI({\n+ apiKey: process.env.OPENAI_API_KEY,\n });',
  description: 'Move API key to environment variable',
  confidence: 0.9,
  warnings: [],
  additionalSteps: [],
  type: 'patch',
};

const SCAN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

/**
 * Creates a fresh QueryClient per test to avoid cache bleed-over.
 */
function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ fix: { fixId: mockFix.issueId } }), { status: 200 }),
  );
});

describe('UnlockedFixPanel', () => {
  it('shows full diff (more than 3 diff-line elements)', () => {
    render(<UnlockedFixPanel fix={mockFix} scanId={SCAN_ID} />, {
      wrapper: createWrapper(),
    });
    const lines = screen.getAllByTestId('diff-line');
    expect(lines.length).toBeGreaterThan(3);
  });

  it('shows warnings callout when warnings are present', () => {
    const fixWithWarnings: GeneratedFix = {
      ...mockFix,
      warnings: ['Check env vars'],
    };
    render(<UnlockedFixPanel fix={fixWithWarnings} scanId={SCAN_ID} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText('Review before applying')).toBeInTheDocument();
    expect(screen.getByText('Check env vars')).toBeInTheDocument();
  });

  it('ApplyFixButton is present', () => {
    render(<UnlockedFixPanel fix={mockFix} scanId={SCAN_ID} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByTestId('apply-fix-button')).toBeInTheDocument();
  });

  it('DismissButton calls onDismiss when clicked', async () => {
    const onDismiss = vi.fn();
    render(<UnlockedFixPanel fix={mockFix} scanId={SCAN_ID} onDismiss={onDismiss} />, {
      wrapper: createWrapper(),
    });
    const dismissBtn = screen.getByTestId('dismiss-button');
    await userEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
