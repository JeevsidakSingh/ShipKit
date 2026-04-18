import { describe, it, expect } from 'vitest';
import { computeScore, scoreToGrade, scoreToTrafficLight } from '../score.js';
import type { Issue } from '@shipkit/types';

function makeIssue(overrides: Partial<Issue> & Pick<Issue, 'severity' | 'category'>): Issue {
  return {
    id: crypto.randomUUID(),
    title: 'Test issue',
    description: 'Test description',
    file: 'src/index.ts',
    fixable: false,
    ...overrides,
  };
}

// ── computeScore ──────────────────────────────────────────────────────────────

describe('computeScore', () => {
  it('returns 100 when there are no issues', () => {
    expect(computeScore([])).toBe(100);
  });

  it('caps score at 40 when there is one non-false-positive critical issue', () => {
    const issue = makeIssue({ severity: 'critical', category: 'secrets' });
    const score = computeScore([issue]);
    expect(score).toBeLessThanOrEqual(40);
  });

  it('does not cap score at 40 for a critical issue marked as false positive', () => {
    const issue = makeIssue({ severity: 'critical', category: 'secrets', is_false_positive: true });
    expect(computeScore([issue])).toBe(100);
  });

  it('excludes false positive issues from score deduction', () => {
    const fp = makeIssue({ severity: 'high', category: 'auth', is_false_positive: true });
    expect(computeScore([fp])).toBe(100);
  });

  it('deducts points for high severity issues without capping', () => {
    const issue = makeIssue({ severity: 'high', category: 'auth' });
    const score = computeScore([issue]);
    expect(score).toBeLessThan(100);
    expect(score).toBeGreaterThan(40);
  });

  it('returns a non-negative score for many issues', () => {
    const issues: Issue[] = Array.from({ length: 20 }, () =>
      makeIssue({ severity: 'high', category: 'secrets' }),
    );
    expect(computeScore(issues)).toBeGreaterThanOrEqual(0);
  });

  it('returns an integer score', () => {
    const issue = makeIssue({ severity: 'medium', category: 'errors' });
    const score = computeScore([issue]);
    expect(Number.isInteger(score)).toBe(true);
  });
});

// ── scoreToGrade ──────────────────────────────────────────────────────────────

describe('scoreToGrade', () => {
  it('returns A for score >= 90', () => {
    expect(scoreToGrade(90)).toBe('A');
    expect(scoreToGrade(100)).toBe('A');
  });

  it('returns B for score 75–89', () => {
    expect(scoreToGrade(75)).toBe('B');
    expect(scoreToGrade(89)).toBe('B');
  });

  it('returns C for score 60–74', () => {
    expect(scoreToGrade(60)).toBe('C');
    expect(scoreToGrade(74)).toBe('C');
  });

  it('returns D for score 45–59', () => {
    expect(scoreToGrade(45)).toBe('D');
    expect(scoreToGrade(59)).toBe('D');
  });

  it('returns F for score below 45', () => {
    expect(scoreToGrade(44)).toBe('F');
    expect(scoreToGrade(0)).toBe('F');
  });
});

// ── scoreToTrafficLight ───────────────────────────────────────────────────────

describe('scoreToTrafficLight', () => {
  it('returns Ship-Ready green for score >= 80', () => {
    const result = scoreToTrafficLight(80);
    expect(result.label).toBe('Ship-Ready');
    expect(result.color).toBe('green');
  });

  it('returns Ship-Ready green for score 100', () => {
    const result = scoreToTrafficLight(100);
    expect(result.label).toBe('Ship-Ready');
    expect(result.color).toBe('green');
  });

  it('returns Needs Fixes yellow for score 50–79', () => {
    const result = scoreToTrafficLight(65);
    expect(result.label).toBe('Needs Fixes');
    expect(result.color).toBe('yellow');
  });

  it('returns Needs Fixes yellow for score exactly 50', () => {
    const result = scoreToTrafficLight(50);
    expect(result.label).toBe('Needs Fixes');
    expect(result.color).toBe('yellow');
  });

  it('returns Critical Blockers red for score < 50', () => {
    const result = scoreToTrafficLight(49);
    expect(result.label).toBe('Critical Blockers');
    expect(result.color).toBe('red');
  });

  it('returns Critical Blockers red for score 0', () => {
    const result = scoreToTrafficLight(0);
    expect(result.label).toBe('Critical Blockers');
    expect(result.color).toBe('red');
  });
});
