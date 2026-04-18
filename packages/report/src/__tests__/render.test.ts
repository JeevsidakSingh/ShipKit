import { describe, it, expect } from 'vitest';
import { renderReportJSON, renderReportHTML, renderReportMarkdown } from '../render.js';
import type { Issue, GeneratedFix, ScanResult } from '@shipkit/types';

type ScanInput = Omit<ScanResult, 'score' | 'issues' | 'fixes'>;

const SCAN_ID = '123e4567-e89b-12d3-a456-426614174000';
const ISSUE_ID = '223e4567-e89b-12d3-a456-426614174000';

const baseScan: ScanInput = {
  id: SCAN_ID,
  repoUrl: 'https://github.com/owner/repo',
  repoName: 'owner/repo',
  framework: 'nextjs-app',
  status: 'complete',
  createdAt: '2026-04-18T10:00:00.000Z',
  llmTokensUsed: 1200,
};

const criticalIssue: Issue = {
  id: ISSUE_ID,
  severity: 'critical',
  category: 'secrets',
  title: 'Hardcoded API key',
  description: 'Found a hardcoded API key in source code.',
  file: 'src/config.ts',
  line: 12,
  fixable: true,
};

const highIssue: Issue = {
  id: '323e4567-e89b-12d3-a456-426614174000',
  severity: 'high',
  category: 'auth',
  title: 'Missing auth check',
  description: 'Route handler has no authentication.',
  file: 'src/app/api/users/route.ts',
  fixable: true,
};

const fix: GeneratedFix = {
  issueId: ISSUE_ID,
  patch: '--- a/src/config.ts\n+++ b/src/config.ts\n@@ -12 +12 @@\n-const key = "abc";\n+const key = process.env.API_KEY!;',
  description: 'Move API key to environment variable',
  confidence: 0.9,
  warnings: [],
  additionalSteps: ['Add API_KEY to .env.example'],
  type: 'patch',
};

// ── renderReportJSON ──────────────────────────────────────────────────────────

describe('renderReportJSON', () => {
  it('returns a ScanResult with all required fields', () => {
    const report = renderReportJSON(baseScan, [criticalIssue], [fix]);
    expect(report.id).toBe(SCAN_ID);
    expect(report.repoUrl).toBe('https://github.com/owner/repo');
    expect(report.repoName).toBe('owner/repo');
    expect(report.framework).toBe('nextjs-app');
    expect(report.status).toBe('complete');
    expect(report.issues).toHaveLength(1);
    expect(report.fixes).toHaveLength(1);
    expect(report.score).toBeDefined();
    expect(report.createdAt).toBe('2026-04-18T10:00:00.000Z');
    expect(report.llmTokensUsed).toBe(1200);
  });

  it('computes the score from issues and embeds it', () => {
    const report = renderReportJSON(baseScan, [criticalIssue], []);
    expect(report.score!.overall).toBeLessThanOrEqual(40);
    expect(typeof report.score!.overall).toBe('number');
  });

  it('sets grade to ship-ready when no issues', () => {
    const report = renderReportJSON(baseScan, [], []);
    expect(report.score!.overall).toBe(100);
    expect(report.score!.grade).toBe('ship-ready');
  });

  it('sets grade to critical-blockers when score < 50', () => {
    const report = renderReportJSON(baseScan, [criticalIssue], []);
    expect(report.score!.grade).toBe('critical-blockers');
  });

  it('sets grade to needs-fixes when high issues span all categories', () => {
    // 3 high issues per category across all 7 categories → ~30 total deduction → score ~70
    const categories = ['secrets', 'auth', 'deployment', 'errors', 'database', 'deps', 'config'] as const;
    const issues: Issue[] = categories.flatMap((category, ci) =>
      Array.from({ length: 3 }, (_, i) => ({
        ...highIssue,
        id: `${ci}${i}3e4567-e89b-12d3-a456-426614174000`,
        category,
      })),
    );
    const report = renderReportJSON(baseScan, issues, []);
    expect(report.score!.grade).toBe('needs-fixes');
  });

  it('includes per-category breakdown in score', () => {
    const report = renderReportJSON(baseScan, [criticalIssue], []);
    expect(typeof report.score!.breakdown).toBe('object');
    expect(report.score!.breakdown).toHaveProperty('secrets');
  });
});

// ── renderReportMarkdown ──────────────────────────────────────────────────────

describe('renderReportMarkdown', () => {
  it('contains the score number', () => {
    const md = renderReportMarkdown(baseScan, [criticalIssue], [fix]);
    expect(md).toMatch(/\d+/);
  });

  it('contains the repo name', () => {
    const md = renderReportMarkdown(baseScan, [criticalIssue], [fix]);
    expect(md).toContain('owner/repo');
  });

  it('contains issue titles', () => {
    const md = renderReportMarkdown(baseScan, [criticalIssue, highIssue], []);
    expect(md).toContain('Hardcoded API key');
    expect(md).toContain('Missing auth check');
  });

  it('contains the letter grade', () => {
    const md = renderReportMarkdown(baseScan, [], []);
    expect(md).toMatch(/\b[A-F]\b/);
  });

  it('contains the traffic light label', () => {
    const md = renderReportMarkdown(baseScan, [], []);
    expect(md).toContain('Ship-Ready');
  });

  it('contains severity labels for issues', () => {
    const md = renderReportMarkdown(baseScan, [criticalIssue], []);
    expect(md).toContain('critical');
  });

  it('returns a non-empty string', () => {
    const md = renderReportMarkdown(baseScan, [], []);
    expect(md.length).toBeGreaterThan(0);
  });
});

// ── renderReportHTML ──────────────────────────────────────────────────────────

describe('renderReportHTML', () => {
  it('returns valid HTML with html and body tags', () => {
    const html = renderReportHTML(baseScan, [criticalIssue], [fix]);
    expect(html).toContain('<html');
    expect(html).toContain('<body');
    expect(html).toContain('</body>');
    expect(html).toContain('</html>');
  });

  it('contains the repo name', () => {
    const html = renderReportHTML(baseScan, [criticalIssue], []);
    expect(html).toContain('owner/repo');
  });

  it('contains the score', () => {
    const html = renderReportHTML(baseScan, [], []);
    expect(html).toContain('100');
  });

  it('contains issue titles', () => {
    const html = renderReportHTML(baseScan, [criticalIssue], []);
    expect(html).toContain('Hardcoded API key');
  });
});
