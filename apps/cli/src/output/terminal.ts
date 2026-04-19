import chalk from 'chalk';
import type { Issue, GeneratedFix } from '@shipkit/types';
import { scoreToTrafficLight } from '@shipkit/report';

const DIVIDER = '─'.repeat(54);

/** Returns str with chalk applied, unless NO_COLOR is set in the environment. */
function c(str: string, fn: (s: string) => string): string {
  return process.env['NO_COLOR'] !== undefined ? str : fn(str);
}

/** Applies the severity-appropriate colour, or returns plain text under NO_COLOR. */
function colourSeverity(severity: string, str: string): string {
  if (process.env['NO_COLOR'] !== undefined) return str;
  if (severity === 'critical') return chalk.red(str);
  if (severity === 'high') return chalk.hex('#FF8C00')(str);
  if (severity === 'medium') return chalk.yellow(str);
  return chalk.gray(str);
}

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  secrets: 'Secrets',
  auth: 'Auth',
  deployment: 'Deploy',
  errors: 'Errors',
  database: 'Database',
  deps: 'Deps',
  config: 'Config',
};

const CATEGORY_ORDER: readonly string[] = [
  'secrets',
  'auth',
  'deployment',
  'errors',
  'database',
  'deps',
  'config',
];

const SEVERITY_ORDER: readonly string[] = ['critical', 'high', 'medium', 'low'];

/**
 * Renders a full-width score banner with score, traffic-light label, and category grades.
 * Uses box-drawing characters (─) for the divider line.
 * @param score - Overall production-readiness score 0–100
 * @param grades - Map of category name to letter grade (A–F or '-' for unscored)
 */
export function renderScoreBanner(
  score: number,
  grades: Readonly<Record<string, string>>,
): void {
  const { label, color } = scoreToTrafficLight(score);
  const upperLabel = label.toUpperCase();

  const styledLabel =
    process.env['NO_COLOR'] !== undefined
      ? upperLabel
      : color === 'green'
      ? chalk.green.bold(upperLabel)
      : color === 'yellow'
      ? chalk.yellow.bold(upperLabel)
      : chalk.red.bold(upperLabel);

  console.log('');
  console.log(c(DIVIDER, chalk.dim));
  console.log(
    `${c('Production Readiness Score:', chalk.bold)} ${score} / 100 | ${styledLabel}`,
  );
  console.log(c(DIVIDER, chalk.dim));

  const gradeParts = CATEGORY_ORDER.map((cat) => {
    const displayLabel = CATEGORY_LABELS[cat] ?? cat;
    const grade = grades[cat] ?? '-';
    return `${displayLabel}: ${grade}`;
  });

  // Two rows: first 3 categories, remaining
  console.log(gradeParts.slice(0, 3).join('  '));
  console.log(gradeParts.slice(3).join('  '));
  console.log(c(DIVIDER, chalk.dim));
}

/**
 * Renders the issue list grouped by severity (critical → high → medium → low).
 * Critical and high issues include their full description.
 * Medium and low issues show a one-line summary only.
 * @param issues - All issues to display
 */
export function renderIssueList(issues: readonly Issue[]): void {
  for (const severity of SEVERITY_ORDER) {
    const group = issues.filter(
      (i) => i.severity === severity && !i.is_false_positive,
    );
    if (group.length === 0) continue;

    console.log('');
    console.log(colourSeverity(severity, `${severity.toUpperCase()} (${group.length})`));
    console.log('');

    for (const issue of group) {
      const location = issue.line != null ? `${issue.file}:${issue.line}` : issue.file;
      console.log(`  ● ${issue.title}  ${c(location, chalk.dim)}`);

      if (severity === 'critical' || severity === 'high') {
        console.log(`    ${c(issue.description, chalk.dim)}`);
        console.log('');
      }
    }
  }
}

/**
 * Renders a single step-progress line.
 * Format: "[N/5] Step name...  status  detail"
 * @param step - Step label, e.g. "[1/5] Cloning repository..."
 * @param status - Status text, e.g. "done", "skipped"
 * @param detail - Optional extra detail, e.g. "(1.2s)" or "Next.js App Router"
 */
export function renderStepProgress(step: string, status: string, detail?: string): void {
  const parts: string[] = [step, '  ', status];
  if (detail !== undefined) {
    parts.push('  ', detail);
  }
  console.log(parts.join(''));
}

type EnquirerLike = {
  prompt<T>(options: Record<string, unknown>): Promise<T>;
};

/**
 * Prompts the user (via enquirer) to confirm generating fix PRs.
 * Lists each fix with confidence indicator before asking.
 * Returns true if the user confirms, false otherwise.
 * @param fixes - Generated fixes to offer
 */
export async function renderFixPrompt(fixes: readonly GeneratedFix[]): Promise<boolean> {
  if (fixes.length === 0) return false;

  console.log('');
  for (let i = 0; i < fixes.length; i++) {
    const fix = fixes[i];
    if (fix === undefined) continue;
    const confLabel =
      fix.confidence >= 0.8
        ? c('HIGH', chalk.green)
        : c('NEEDS REVIEW', chalk.yellow);
    console.log(
      `  [${i + 1}/${fixes.length}] ${fix.description}  ` +
        `confidence: ${fix.confidence.toFixed(2)}  ${confLabel}`,
    );
  }
  console.log('');

  const mod = await import('enquirer');
  const enq = (
    (mod as unknown as { default?: EnquirerLike }).default ?? (mod as unknown as EnquirerLike)
  );
  const response = await enq.prompt<{ value: boolean }>({
    type: 'confirm',
    name: 'value',
    message: `Generate fix PRs for ${fixes.length} issues?`,
    initial: false,
  });

  return response.value;
}
