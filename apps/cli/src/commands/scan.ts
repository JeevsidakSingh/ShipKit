import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { cloneRepo, buildFileTree, detectFramework, runStaticAnalysis } from '@shipkit/analyzer';
import { isGitHubUrl, getDirSizeBytes, cloneWithTimeout, IngestionError } from '../ingestion/ingest.js';
import { buildScanPayload } from '../payload/builder.js';
import { submitPayload, SubmitError } from '../payload/submit.js';
import { loadConfig } from '../config.js';

const MAX_REPO_SIZE_MB = 200;
const MAX_REPO_SIZE_BYTES = MAX_REPO_SIZE_MB * 1024 * 1024;

/**
 * Creates the `shipkit scan <url>` command.
 * @returns The configured Command instance.
 */
export function createScanCommand(): Command {
  return new Command('scan')
    .description('Scan a GitHub repository for production-readiness issues')
    .argument('<url>', 'GitHub repository URL to scan')
    .option('--token <token>', 'GitHub token for private repositories')
    .action(async (url: string, opts: { token?: string }) => {
      await runScan(url, opts.token);
    });
}

/**
 * Orchestrates the full scan pipeline: clone → file tree → framework detection
 * → static analysis → payload build → submit → print poll URL.
 * Prints progress using ora spinners (steps 1–5).
 * Exits the process with code 1 on any error.
 * @param url - GitHub repository URL.
 * @param token - Optional GitHub token.
 */
export async function runScan(url: string, token?: string): Promise<void> {
  if (!isGitHubUrl(url)) {
    console.error(chalk.red('Error: Not a valid GitHub URL.'));
    console.error(chalk.dim('  Expected: https://github.com/owner/repo'));
    process.exit(1);
  }

  // ── Step 1: Clone ──────────────────────────────────────────────────────────
  const s1 = ora({ text: chalk.bold('[1/5]') + ' Cloning repository...', color: 'cyan' }).start();
  const t1 = Date.now();
  let repoPath: string;
  try {
    repoPath = await cloneWithTimeout(cloneRepo, url, token);
  } catch (err) {
    if (err instanceof IngestionError) {
      s1.fail(chalk.bold('[1/5]') + ' Cloning repository  ' + chalk.red(err.message));
      process.exit(1);
    }
    s1.fail(chalk.bold('[1/5]') + ' Cloning repository  ' + chalk.red('Clone failed — repository not found or access denied.'));
    process.exit(1);
  }
  s1.succeed(chalk.bold('[1/5]') + ' Cloning repository  ' + chalk.green(`done (${elapsed(t1)})`));

  // ── Size guard ─────────────────────────────────────────────────────────────
  const sizeBytes = getDirSizeBytes(repoPath);
  if (sizeBytes > MAX_REPO_SIZE_BYTES) {
    const sizeMb = Math.round(sizeBytes / 1024 / 1024);
    console.error(
      chalk.yellow(
        `Warning: Repository is ${sizeMb}MB (limit: ${MAX_REPO_SIZE_MB}MB). ` +
          `Use --path to scan a local checkout instead.`,
      ),
    );
    process.exit(1);
  }

  // ── Step 2: File tree ──────────────────────────────────────────────────────
  const s2 = ora({ text: chalk.bold('[2/5]') + ' Building file tree...', color: 'cyan' }).start();
  const t2 = Date.now();
  const files = buildFileTree(repoPath);
  s2.succeed(chalk.bold('[2/5]') + ' Building file tree  ' + chalk.green(`done (${elapsed(t2)}) — ${files.length} files`));

  // ── Step 3: Framework detection ────────────────────────────────────────────
  const s3 = ora({ text: chalk.bold('[3/5]') + ' Detecting framework...', color: 'cyan' }).start();
  const t3 = Date.now();
  const framework = detectFramework(repoPath);
  s3.succeed(chalk.bold('[3/5]') + ' Detecting framework  ' + chalk.green(`done (${elapsed(t3)}) — ${framework}`));

  // ── Step 4: Static analysis ────────────────────────────────────────────────
  const s4 = ora({ text: chalk.bold('[4/5]') + ' Running static analysis...', color: 'cyan' }).start();
  const t4 = Date.now();
  let staticResult: Awaited<ReturnType<typeof runStaticAnalysis>>;
  try {
    staticResult = await runStaticAnalysis(repoPath);
  } catch (err) {
    s4.fail(chalk.bold('[4/5]') + ' Static analysis  ' + chalk.red(`failed: ${err instanceof Error ? err.message : String(err)}`));
    process.exit(1);
  }
  s4.succeed(
    chalk.bold('[4/5]') + ' Static analysis  ' +
    chalk.green(`done (${elapsed(t4)}) — ${staticResult.findings.length} findings`),
  );

  // ── Step 5: Build payload + submit ─────────────────────────────────────────
  const s5 = ora({ text: chalk.bold('[5/5]') + ' Submitting scan...', color: 'cyan' }).start();
  const t5 = Date.now();

  const config = loadConfig();
  const apiKey = config.apiKey ?? undefined;

  const payload = await buildScanPayload(repoPath, framework, staticResult, url, files);

  let scanId: string;
  let pollUrl: string;
  try {
    ({ scanId, pollUrl } = await submitPayload(payload, apiKey));
  } catch (err) {
    if (err instanceof SubmitError) {
      s5.fail(chalk.bold('[5/5]') + ' Submitting scan  ' + chalk.red(err.message));
      process.exit(1);
    }
    s5.fail(chalk.bold('[5/5]') + ' Submitting scan  ' + chalk.red('Unexpected error during submission.'));
    process.exit(1);
  }

  s5.succeed(chalk.bold('[5/5]') + ' Submitting scan  ' + chalk.green(`done (${elapsed(t5)})`));

  console.log('');
  console.log(chalk.bold('Scan submitted!'));
  console.log(chalk.dim(`  Scan ID : `) + chalk.cyan(scanId));
  console.log(chalk.dim(`  Poll URL: `) + chalk.cyan(pollUrl));
  if (!apiKey) {
    console.log('');
    console.log(chalk.yellow('  Running in free mode — static report only.'));
    console.log(chalk.yellow('  Add an API key for full LLM review: shipkit login'));
  }
}

function elapsed(startMs: number): string {
  return `${((Date.now() - startMs) / 1000).toFixed(1)}s`;
}
