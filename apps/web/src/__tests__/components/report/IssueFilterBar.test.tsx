import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IssueFilterBar } from '@/components/report/IssueFilterBar';
import type { Issue } from '@shipkit/types';

const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/scan/test-id',
  useSearchParams: () => new URLSearchParams(),
}));

const makeIssue = (severity: Issue['severity']): Issue => ({
  id: crypto.randomUUID(),
  severity,
  category: 'auth',
  title: 'Test issue',
  description: 'Test description',
  file: 'src/api/route.ts',
  fixable: false,
  is_false_positive: false,
});

describe('IssueFilterBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('clicking "Critical" severity tab calls router.push with severity=critical', async () => {
    const issues: Issue[] = [makeIssue('critical'), makeIssue('high')];

    render(
      <IssueFilterBar
        issues={issues}
        activeSeverity={null}
        activeCategory={null}
      />,
    );

    const criticalButton = screen.getByRole('button', { name: /critical/i });
    await userEvent.click(criticalButton);

    expect(mockPush).toHaveBeenCalledTimes(1);
    const calledUrl: string = mockPush.mock.calls[0][0] as string;
    expect(calledUrl).toContain('severity=critical');
  });

  it('clicking "All" tab when severity is active calls router.push without severity param', async () => {
    const issues: Issue[] = [makeIssue('critical')];

    render(
      <IssueFilterBar
        issues={issues}
        activeSeverity="critical"
        activeCategory={null}
      />,
    );

    const allButton = screen.getByRole('button', { name: /^all/i });
    await userEvent.click(allButton);

    expect(mockPush).toHaveBeenCalledTimes(1);
    const calledUrl: string = mockPush.mock.calls[0][0] as string;
    expect(calledUrl).not.toContain('severity=');
  });
});
