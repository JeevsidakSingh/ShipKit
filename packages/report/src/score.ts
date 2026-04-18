import type { Issue } from '@shipkit/types';

const SEVERITY_WEIGHTS = {
  critical: 25,
  high: 10,
  medium: 4,
  low: 1,
} as const;

/** Category weights — must sum to 1.0 */
const CATEGORY_WEIGHTS = {
  secrets: 0.30,
  auth: 0.25,
  deployment: 0.15,
  errors: 0.10,
  database: 0.10,
  deps: 0.05,
  config: 0.05,
} as const;

/**
 * Computes a weighted production-readiness score 0–100.
 * Any critical (non-false-positive) issue caps the result at 40.
 * @param issues - All issues found by the analyzer
 * @returns Integer score 0–100
 */
export function computeScore(issues: Issue[]): number {
  if (issues.length === 0) return 100;

  let totalDeduction = 0;

  for (const [category, weight] of Object.entries(CATEGORY_WEIGHTS)) {
    const categoryIssues = issues.filter(
      (i) => i.category === category && !i.is_false_positive,
    );
    const rawDeduction = categoryIssues.reduce(
      (sum, i) => sum + SEVERITY_WEIGHTS[i.severity],
      0,
    );
    // Cap per-category deduction at 30 so one bad category can't zero the score
    totalDeduction += Math.min(rawDeduction, 30) * weight;
  }

  const hasCritical = issues.some(
    (i) => i.severity === 'critical' && !i.is_false_positive,
  );
  const raw = Math.max(0, 100 - totalDeduction);

  return hasCritical ? Math.min(Math.round(raw), 40) : Math.round(raw);
}

/**
 * Maps a numeric score to a letter grade A–F.
 * @param score - Integer 0–100
 * @returns Letter grade
 */
export function scoreToGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 45) return 'D';
  return 'F';
}

/**
 * Maps a numeric score to a traffic-light status object.
 * @param score - Integer 0–100
 * @returns Label and color for the report header
 */
export function scoreToTrafficLight(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Ship-Ready', color: 'green' };
  if (score >= 50) return { label: 'Needs Fixes', color: 'yellow' };
  return { label: 'Critical Blockers', color: 'red' };
}

export { SEVERITY_WEIGHTS, CATEGORY_WEIGHTS };
