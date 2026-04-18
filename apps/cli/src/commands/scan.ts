import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { cloneRepo, buildFileTree, detectFramework } from '@shipkit/analyzer';
import { isGitHubUrl, getDirSizeBytes, cloneWithTimeout, IngestionError } from '../ingestion/ingest.js';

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
 * Orchestrates the ingestion phase of a scan: clone → file tree → framework detection.
 * Prints progress using ora spinners (steps 1–3 of 5).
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

  // Steps 4–5 (static analysis + report) are implemented in Phase 2c–2d.
  console.log(chalk.dim('\n  Static analysis coming in next phase.'));
  console.log(chalk.dim(`  Repo: ${repoPath}`));
}

function elapsed(startMs: number): string {
  return `${((Date.now() - startMs) / 1000).toFixed(1)}s`;
}
