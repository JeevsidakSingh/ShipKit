import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding } from '@shipkit/types';
import { SECRET_PATTERNS } from './patterns.js';
import { findHighEntropyStrings } from './entropy.js';

const MAX_FILE_BYTES = 200 * 1024; // 200 KB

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

const SKIP_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'npm-shrinkwrap.json',
]);

/**
 * Walks the repository tree and applies all secret-detection rules to each eligible file.
 * Skips: node_modules, lockfiles, *.min.js, *.map, and files > 200 KB.
 * @param repoPath - Absolute path to the root of the repository
 * @returns Array of StaticFinding entries for every secret detected
 */
export async function scanForSecrets(repoPath: string): Promise<StaticFinding[]> {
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
        const fileFindings = await scanFile(baseDir, path.join(currentDir, entry.name));
        findings.push(...fileFindings);
      }
    })
  );
}

async function scanFile(baseDir: string, filePath: string): Promise<StaticFinding[]> {
  const fileName = path.basename(filePath);

  if (SKIP_FILES.has(fileName)) return [];
  if (fileName.endsWith('.min.js')) return [];
  if (fileName.endsWith('.map')) return [];

  let stat: Awaited<ReturnType<typeof fs.stat>>;
  try {
    stat = await fs.stat(filePath);
  } catch {
    return [];
  }
  if (stat.size > MAX_FILE_BYTES) return [];

  let content: string;
  try {
    content = await fs.readFile(filePath, 'utf-8');
  } catch {
    return [];
  }

  const relPath = path.relative(baseDir, filePath);
  const findings: StaticFinding[] = [];
  const lines = content.split('\n');

  for (const pattern of SECRET_PATTERNS) {
    // Strip the `g` flag — we test per line to get accurate line numbers
    const flags = pattern.regex.flags.replace('g', '');
    const re = new RegExp(pattern.regex.source, flags);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      if (re.test(line)) {
        findings.push({
          ruleId: pattern.id,
          severity: pattern.confidence === 'high' ? 'critical' : 'high',
          category: 'secrets',
          file: relPath,
          line: i + 1,
          message: `${pattern.name} detected`,
          snippet: line.slice(0, 800),
          source: 'static',
        });
      }
    }
  }

  // Entropy-based detection as a complementary pass
  findings.push(...findHighEntropyStrings(content, relPath));

  return findings;
}
