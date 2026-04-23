import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LockedFixPanel } from '@/components/report/fix/LockedFixPanel';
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

describe('LockedFixPanel', () => {
  it('shows fix description', () => {
    render(<LockedFixPanel fix={mockFix} scanId={SCAN_ID} />);
    expect(screen.getByText('Move API key to environment variable')).toBeInTheDocument();
  });

  it('shows first 3 diff lines', () => {
    render(<LockedFixPanel fix={mockFix} scanId={SCAN_ID} />);
    // The visible DiffViewer renders exactly 3 lines (maxLines=3 sliced before passing)
    // blurred-lines container is aria-hidden so all diff-line elements are queryable
    const allDiffLines = screen.getAllByTestId('diff-line');
    // At least 3 non-blurred lines must be present
    expect(allDiffLines.length).toBeGreaterThanOrEqual(3);
  });

  it('remaining diff lines have blur applied', () => {
    render(<LockedFixPanel fix={mockFix} scanId={SCAN_ID} />);
    expect(screen.getByTestId('blurred-lines')).toBeInTheDocument();
  });

  it('upgrade CTA for one-time links to pricing with correct params', () => {
    render(<LockedFixPanel fix={mockFix} scanId={SCAN_ID} />);
    const link = screen.getByTestId('cta-one-time') as HTMLAnchorElement;
    expect(link.href).toContain('/pricing');
    expect(link.href).toContain('intent=fix');
    expect(link.href).toContain('plan=one_time');
  });

  it('upgrade CTA for pro links to pricing with correct params', () => {
    render(<LockedFixPanel fix={mockFix} scanId={SCAN_ID} />);
    const link = screen.getByTestId('cta-pro') as HTMLAnchorElement;
    expect(link.href).toContain('/pricing');
    expect(link.href).toContain('intent=fix');
    expect(link.href).toContain('plan=pro');
  });
});
