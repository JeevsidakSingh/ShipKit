import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding } from '@shipkit/types';

const ENV_VALIDATION_LIBS = ['zod', 'envalid', '@t3-oss/env-nextjs', '@t3-oss/env-core'];

const LOCALHOST_PATTERN = /https?:\/\/localhost[:/]/;

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts']);

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  'out',
  '.turbo',
  'coverage',
]);

/**
 * Checks environment configuration for common production-readiness issues.
 * Looks for: missing .env.example, hardcoded localhost URLs, absent env-var validation.
 * @param repoPath - Absolute path to the repository root.
 * @returns StaticFinding[] for each detected issue.
 */
export async function checkEnvConfig(repoPath: string): Promise<StaticFinding[]> {
  const findings: StaticFinding[] = [];

  const [envExampleFindings, localhostFindings, validationFindings] = await Promise.all([
    checkEnvExample(repoPath),
    checkLocalhostUrls(repoPath),
    checkEnvValidation(repoPath),
  ]);

  findings.push(...envExampleFindings, ...localhostFindings, ...validationFindings);
  return findings;
}

async function checkEnvExample(repoPath: string): Promise<StaticFinding[]> {
  const envExamplePath = path.join(repoPath, '.env.example');
  try {
    await fs.access(envExamplePath);
    return [];
  } catch {
    return [
      {
        ruleId: 'missing-env-example',
        severity: 'medium',
        category: 'config',
        file: '.env.example',
        message:
          'No .env.example file found. Add one to document required environment variables for new contributors and deployments.',
        source: 'static',
      },
    ];
  }
}

async function checkLocalhostUrls(repoPath: string): Promise<StaticFinding[]> {
  const findings: StaticFinding[] = [];
  await walkSource(repoPath, repoPath, async (relPath, absPath) => {
    let content: string;
    try {
      content = await fs.readFile(absPath, 'utf-8');
    } catch {
      return;
    }

    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      if (LOCALHOST_PATTERN.test(line)) {
        findings.push({
          ruleId: 'hardcoded-localhost-url',
          severity: 'low',
          category: 'config',
          file: relPath,
          line: i + 1,
          message: `Hardcoded localhost URL detected. Use an environment variable (e.g. process.env.API_URL) instead.`,
          snippet: line.slice(0, 800),
          source: 'static',
        });
      }
    }
  });
  return findings;
}

async function checkEnvValidation(repoPath: string): Promise<StaticFinding[]> {
  const pkgPath = path.join(repoPath, 'package.json');
  let pkg: Record<string, unknown>;
  try {
    const raw = await fs.readFile(pkgPath, 'utf-8');
    pkg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return [];
  }

  const allDeps = {
    ...((pkg['dependencies'] as Record<string, string> | undefined) ?? {}),
    ...((pkg['devDependencies'] as Record<string, string> | undefined) ?? {}),
  };

  const hasValidationLib = ENV_VALIDATION_LIBS.some((lib) => lib in allDeps);
  if (hasValidationLib) return [];

  return [
    {
      ruleId: 'missing-env-validation',
      severity: 'medium',
      category: 'config',
      message:
        'No environment variable validation library detected (zod, envalid, @t3-oss/env-nextjs). Validate env vars at startup to catch missing config early.',
      source: 'static',
    },
  ];
}

async function walkSource(
  baseDir: string,
  currentDir: string,
  visitor: (relPath: string, absPath: string) => Promise<void>,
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
          await walkSource(baseDir, path.join(currentDir, entry.name), visitor);
        }
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        const absPath = path.join(currentDir, entry.name);
        const relPath = path.relative(baseDir, absPath);
        await visitor(relPath, absPath);
      }
    }),
  );
}
