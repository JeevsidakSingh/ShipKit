import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IssueCard } from '@/components/report/IssueCard';
import type { Issue } from '@shipkit/types';

const mockIssue: Issue = {
  id: '11111111-1111-1111-1111-111111111111',
  severity: 'high',
  category: 'auth',
  title: 'Missing authentication guard',
  description: 'The API route lacks an auth check. Any user can access protected data.',
  file: 'src/app/api/data/route.ts',
  line: 12,
  fixable: false,
  is_false_positive: false,
};

describe('IssueCard', () => {
  it('description is visible when isExpanded=true', () => {
    render(
      <IssueCard
        issue={mockIssue}
        isExpanded={true}
        onToggle={vi.fn()}
        onFlagFalsePositive={vi.fn()}
      />,
    );

    expect(
      screen.getByText('The API route lacks an auth check. Any user can access protected data.'),
    ).toBeInTheDocument();
  });

  it('description is NOT in DOM when isExpanded=false', () => {
    render(
      <IssueCard
        issue={mockIssue}
        isExpanded={false}
        onToggle={vi.fn()}
        onFlagFalsePositive={vi.fn()}
      />,
    );

    expect(
      screen.queryByText('The API route lacks an auth check. Any user can access protected data.'),
    ).not.toBeInTheDocument();
  });

  it('onToggle is called when the header button is clicked', async () => {
    const onToggle = vi.fn();

    render(
      <IssueCard
        issue={mockIssue}
        isExpanded={false}
        onToggle={onToggle}
        onFlagFalsePositive={vi.fn()}
      />,
    );

    // The header is a <button> that contains the issue title
    const header = screen.getByRole('button', { name: /missing authentication guard/i });
    await userEvent.click(header);

    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
