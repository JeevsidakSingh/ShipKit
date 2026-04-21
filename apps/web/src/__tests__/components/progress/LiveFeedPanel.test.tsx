import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LiveFeedPanel } from '@/components/progress/LiveFeedPanel';

const makeIssues = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `issue-${i}`,
    severity: 'high',
    title: `Issue number ${i}`,
  }));

describe('LiveFeedPanel', () => {
  it('renders findings as they arrive', () => {
    const issues = [
      { id: '1', severity: 'critical', title: 'Hardcoded secret in config.ts' },
      { id: '2', severity: 'high', title: 'Missing auth on POST /api/data' },
      { id: '3', severity: 'medium', title: 'No .env.example present' },
    ];

    render(<LiveFeedPanel issues={issues} scanId="scan-abc" isComplete={false} />);

    expect(screen.getByText('Hardcoded secret in config.ts')).toBeInTheDocument();
    expect(screen.getByText('Missing auth on POST /api/data')).toBeInTheDocument();
    expect(screen.getByText('No .env.example present')).toBeInTheDocument();
  });

  it('shows empty state when no issues', () => {
    render(<LiveFeedPanel issues={[]} scanId="scan-abc" isComplete={false} />);

    expect(screen.getByText(/no issues found yet/i)).toBeInTheDocument();
  });

  it('caps at 5 visible, newest on top', () => {
    const issues = makeIssues(7);

    render(<LiveFeedPanel issues={issues} scanId="scan-abc" isComplete={false} />);

    // Newest first = indices 6,5,4,3,2 visible; 0,1 not visible
    const pills = screen.getAllByText(/issue number/i);
    expect(pills).toHaveLength(5);

    // Newest (index 6) should be first in DOM
    expect(pills[0].textContent).toContain('Issue number 6');
    expect(pills[4].textContent).toContain('Issue number 2');

    // Oldest two should NOT be visible
    expect(screen.queryByText('Issue number 0')).not.toBeInTheDocument();
    expect(screen.queryByText('Issue number 1')).not.toBeInTheDocument();
  });
});
