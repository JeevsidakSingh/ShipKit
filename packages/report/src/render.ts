import type { Issue, GeneratedFix, ScanResult, ScoreGrade } from '@shipkit/types';
import { computeScore, scoreToGrade, scoreToTrafficLight, CATEGORY_WEIGHTS } from './score.js';

/** Base scan fields, without score/issues/fixes (those are passed separately). */
export type ScanInput = Omit<ScanResult, 'score' | 'issues' | 'fixes'>;

/**
 * Derives the ScoreGrade band from a numeric score.
 * Mirrors the ScoreGrade enum: 'ship-ready' | 'needs-fixes' | 'critical-blockers'.
 */
function toScoreGrade(score: number): ScoreGrade {
  if (score >= 80) return 'ship-ready';
  if (score >= 50) return 'needs-fixes';
  return 'critical-blockers';
}

/**
 * Computes the per-category score breakdown (0–100 contribution per category).
 */
function buildBreakdown(issues: Issue[]): Record<string, number> {
  const breakdown: Record<string, number> = {};
  for (const category of Object.keys(CATEGORY_WEIGHTS)) {
    const catIssues = issues.filter((i) => i.category === category && !i.is_false_positive);
    breakdown[category] = catIssues.length === 0 ? 100 : Math.max(0, 100 - catIssues.reduce((s, i) => s + ({ critical: 25, high: 10, medium: 4, low: 1 } as const)[i.severity], 0));
  }
  return breakdown;
}

/**
 * Assembles a complete ScanResult with computed score, issues, and fixes.
 * @param scan - Base scan record (no score/issues/fixes yet)
 * @param issues - All issues from static + LLM analysis
 * @param fixes - Generated fix patches
 * @returns Fully populated ScanResult
 */
export function renderReportJSON(
  scan: ScanInput,
  issues: Issue[],
  fixes: GeneratedFix[],
): ScanResult {
  const overall = computeScore(issues);
  return {
    ...scan,
    score: {
      overall,
      grade: toScoreGrade(overall),
      breakdown: buildBreakdown(issues),
    },
    issues,
    fixes,
  };
}

/**
 * Renders a minimal HTML report (unstyled) for file download.
 * @param scan - Base scan record
 * @param issues - All issues
 * @param fixes - Generated fixes
 * @returns HTML string
 */
export function renderReportHTML(
  scan: ScanInput,
  issues: Issue[],
  fixes: GeneratedFix[],
): string {
  const overall = computeScore(issues);
  const grade = scoreToGrade(overall);
  const traffic = scoreToTrafficLight(overall);

  const issueRows = issues
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.severity)}</td><td>${escapeHtml(i.category)}</td><td>${escapeHtml(i.title)}</td><td>${escapeHtml(i.file)}</td></tr>`,
    )
    .join('\n');

  const fixRows = fixes
    .map((f) => `<tr><td>${escapeHtml(f.issueId)}</td><td>${escapeHtml(f.description)}</td></tr>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>ShipKit Report — ${escapeHtml(scan.repoName)}</title></head>
<body>
<h1>ShipKit Production Readiness Report</h1>
<p><strong>Repo:</strong> ${escapeHtml(scan.repoName)}</p>
<p><strong>Score:</strong> ${overall} / 100 — Grade ${grade} — ${escapeHtml(traffic.label)}</p>
<p><strong>Framework:</strong> ${escapeHtml(scan.framework)}</p>
<p><strong>Scanned:</strong> ${escapeHtml(scan.createdAt)}</p>
<h2>Issues (${issues.length})</h2>
<table><thead><tr><th>Severity</th><th>Category</th><th>Title</th><th>File</th></tr></thead>
<tbody>${issueRows}</tbody></table>
<h2>Fixes (${fixes.length})</h2>
<table><thead><tr><th>Issue ID</th><th>Description</th></tr></thead>
<tbody>${fixRows}</tbody></table>
</body>
</html>`;
}

/**
 * Renders a Markdown summary for GitHub Action PR comments.
 * @param scan - Base scan record
 * @param issues - All issues
 * @param fixes - Generated fixes
 * @returns Markdown string
 */
export function renderReportMarkdown(
  scan: ScanInput,
  issues: Issue[],
  fixes: GeneratedFix[],
): string {
  const overall = computeScore(issues);
  const grade = scoreToGrade(overall);
  const traffic = scoreToTrafficLight(overall);

  const issueLines = issues
    .map((i) => `| ${i.severity} | ${i.category} | ${i.title} | \`${i.file}\` |`)
    .join('\n');

  const fixLines = fixes.map((f) => `- ${f.description}`).join('\n');

  return `## ShipKit Report — ${scan.repoName}

**Score:** ${overall}/100 — Grade **${grade}** — ${traffic.label}

| Severity | Category | Title | File |
|----------|----------|-------|------|
${issueLines || '| — | — | No issues found | — |'}

${fixes.length > 0 ? `### Auto-fixes available\n\n${fixLines}` : '### No auto-fixes generated'}
`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
