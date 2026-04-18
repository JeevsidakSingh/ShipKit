import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding } from '@shipkit/types';
import { checkMissingAuth } from './rules/auth.js';
import { checkUnhandledRejections } from './rules/errors.js';
import { checkRawSQL } from './rules/sql.js';

/** File extensions eligible for AST analysis */
const ELIGIBLE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  'dist',
  'build',
  'out',
  '.turbo',
  'coverage',
]);

const MAX_FILE_BYTES = 200 * 1024;

/**
 * Walks a repository tree and applies all AST analysis rules to each eligible source file.
 * Skips node_modules, build artifacts, and files > 200 KB.
 * @param repoPath - Absolute path to the root of the repository
 * @returns Array of StaticFinding entries for all issues detected via AST analysis
 */
export async function runASTAnalysis(repoPath: string): Promise<StaticFinding[]> {
  const findings: StaticFinding[] = [];
  await walkDir(repoPath, repoPath, findings);
  return findings;
}

async function walkDir(
  baseDir: string,
  currentDir: string,
  findings: StaticFinding[]
): Promise<void> {
  let entries: Awaited<ReturnType<typeof fs.readdir>>;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  await Promise.all(
    entries.map(async (entry) => {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          await walkDir(baseDir, path.join(currentDir, entry.name), findings);
        }
      } else if (entry.isFile()) {
        const fileFindings = await analyzeFile(baseDir, path.join(currentDir, entry.name));
        findings.push(...fileFindings);
      }
    })
  );
}

async function analyzeFile(baseDir: string, filePath: string): Promise<StaticFinding[]> {
  const ext = path.extname(filePath);
  if (!ELIGIBLE_EXTENSIONS.has(ext)) return [];

  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    stat = await fs.stat(filePath);
  } catch {
    return [];
  }
  if (stat.size > MAX_FILE_BYTES) return [];

  let source: string;
  try {
    source = await fs.readFile(filePath, 'utf-8');
  } catch {
    return [];
  }

  const relPath = path.relative(baseDir, filePath);

  return [
    ...checkMissingAuth(relPath, source),
    ...checkUnhandledRejections(relPath, source),
    ...checkRawSQL(relPath, source),
  ];
}
