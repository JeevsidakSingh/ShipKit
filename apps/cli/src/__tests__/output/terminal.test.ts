import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Issue } from '@shipkit/types';
import { renderScoreBanner, renderIssueList } from '../../output/terminal.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Strip ANSI escape codes from a string. */
const stripAnsi = (str: string): string => str.replace(/\u001b\[[0-9;]*m/g, '');

/** Capture all console.log calls made during fn() as a single string. */
function captureOutput(fn: () => void): string {
  const lines: string[] = [];
  const spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  });
  try {
    fn();
  } finally {
    spy.mockRestore();
  }
  return lines.join('\n');
}

/** Make a minimal valid Issue for testing. */
function makeIssue(overrides: Partial<Issue> & Pick<Issue, 'severity'>): Issue {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    severity: overrides.severity,
    category: 'secrets',
    title: overrides.title ?? 'Test issue title',
    description: overrides.description ?? 'Detailed explanation of the problem.',
    file: overrides.file ?? 'src/lib/test.ts',
    line: overrides.line,
    fixable: overrides.fixable ?? false,
    is_false_positive: overrides.is_false_positive,
    snippet: overrides.snippet,
  };
}

// ── renderScoreBanner ─────────────────────────────────────────────────────────

describe('renderScoreBanner', () => {
  afterEach(() => {
    delete process.env['NO_COLOR'];
  });

  it('shows SHIP-READY label for score 90', () => {
    const output = stripAnsi(captureOutput(() => renderScoreBanner(90, {})));
    expect(output).toContain('SHIP-READY');
  });

  it('shows NEEDS FIXES label for score 65', () => {
    const output = stripAnsi(captureOutput(() => renderScoreBanner(65, {})));
    expect(output).toContain('NEEDS FIXES');
  });

  it('shows CRITICAL BLOCKERS label for score 40', () => {
    const output = stripAnsi(captureOutput(() => renderScoreBanner(40, {})));
    expect(output).toContain('CRITICAL BLOCKERS');
  });

  it('renders category grades when provided', () => {
    const grades = { secrets: 'C', auth: 'D', deployment: 'B' };
    const output = stripAnsi(captureOutput(() => renderScoreBanner(60, grades)));
    expect(output).toContain('Secrets: C');
    expect(output).toContain('Auth: D');
    expect(output).toContain('Deploy: B');
  });

  it('shows dash for categories with no grade', () => {
    const output = stripAnsi(captureOutput(() => renderScoreBanner(80, {})));
    expect(output).toContain('Secrets: -');
    expect(output).toContain('Auth: -');
  });

  it('uses box-drawing divider character (─), not hyphens', () => {
    const output = captureOutput(() => renderScoreBanner(70, {}));
    expect(output).toContain('─');
    // Ensure no runs of plain hyphens used as dividers
    expect(output).not.toMatch(/-----/);
  });
});

// ── renderIssueList ───────────────────────────────────────────────────────────

describe('renderIssueList', () => {
  afterEach(() => {
    delete process.env['NO_COLOR'];
  });

  it('prints full description for critical issues', () => {
    const issue = makeIssue({
      severity: 'critical',
      title: 'Hardcoded API key',
      description: 'Your OpenAI API key is hardcoded in source.',
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([issue])));
    expect(output).toContain('CRITICAL');
    expect(output).toContain('Hardcoded API key');
    expect(output).toContain('Your OpenAI API key is hardcoded in source.');
  });

  it('prints full description for high severity issues', () => {
    const issue = makeIssue({
      severity: 'high',
      title: 'Missing auth on POST /api/orders',
      description: 'Route handler has no session check.',
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([issue])));
    expect(output).toContain('HIGH');
    expect(output).toContain('Missing auth on POST /api/orders');
    expect(output).toContain('Route handler has no session check.');
  });

  it('prints one-line summary only for medium issues (no description)', () => {
    const issue = makeIssue({
      severity: 'medium',
      title: 'Unhandled promise rejection',
      description: 'This is a detailed description that should NOT appear.',
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([issue])));
    expect(output).toContain('MEDIUM');
    expect(output).toContain('Unhandled promise rejection');
    expect(output).not.toContain('This is a detailed description that should NOT appear.');
  });

  it('prints one-line summary only for low issues (no description)', () => {
    const issue = makeIssue({
      severity: 'low',
      title: 'console.log in production',
      description: 'Should be removed before shipping.',
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([issue])));
    expect(output).toContain('LOW');
    expect(output).toContain('console.log in production');
    expect(output).not.toContain('Should be removed before shipping.');
  });

  it('groups issues by severity with correct counts', () => {
    const critical = makeIssue({ severity: 'critical', title: 'Critical A' });
    const medium1 = makeIssue({ severity: 'medium', title: 'Medium A' });
    const medium2 = makeIssue({ severity: 'medium', title: 'Medium B' });
    const output = stripAnsi(captureOutput(() => renderIssueList([critical, medium1, medium2])));
    expect(output).toContain('CRITICAL (1)');
    expect(output).toContain('MEDIUM (2)');
  });

  it('skips false-positive issues', () => {
    const real = makeIssue({ severity: 'critical', title: 'Real issue' });
    const fp = makeIssue({
      severity: 'critical',
      title: 'False positive',
      is_false_positive: true,
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([real, fp])));
    expect(output).toContain('Real issue');
    expect(output).not.toContain('False positive');
    expect(output).toContain('CRITICAL (1)');
  });

  it('renders file:line location when line is present', () => {
    const issue = makeIssue({
      severity: 'critical',
      title: 'Key leak',
      file: 'src/lib/openai.ts',
      line: 3,
    });
    const output = stripAnsi(captureOutput(() => renderIssueList([issue])));
    expect(output).toContain('src/lib/openai.ts:3');
  });
});

// ── NO_COLOR ──────────────────────────────────────────────────────────────────

describe('NO_COLOR env var', () => {
  const ANSI_PATTERN = /\u001b\[[0-9;]*m/;

  afterEach(() => {
    delete process.env['NO_COLOR'];
  });

  it('renderScoreBanner produces no ANSI codes when NO_COLOR is set', () => {
    process.env['NO_COLOR'] = '1';
    const output = captureOutput(() => renderScoreBanner(65, { secrets: 'C' }));
    expect(ANSI_PATTERN.test(output)).toBe(false);
  });

  it('renderIssueList produces no ANSI codes when NO_COLOR is set', () => {
    process.env['NO_COLOR'] = '1';
    const critical = makeIssue({
      severity: 'critical',
      title: 'API key leak',
      description: 'Key is hardcoded.',
    });
    const medium = makeIssue({ severity: 'medium', title: 'Unhandled rejection' });
    const output = captureOutput(() => renderIssueList([critical, medium]));
    expect(ANSI_PATTERN.test(output)).toBe(false);
  });
});
