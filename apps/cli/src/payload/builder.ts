import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import type { FrameworkType, ScanPayload, CodeSnippet, PackageJsonSummary } from '@shipkit/types';
import type { StaticAnalysisResult } from '@shipkit/analyzer';

const MAX_SNIPPET_CHARS = 800;

const ROUTE_PATTERNS = [
  /\/route\.[jt]sx?$/,
  /\/api\/.+\.[jt]sx?$/,
  /\/pages\/api\/.+\.[jt]sx?$/,
];

const CONFIG_FILES = [
  'vercel.json',
  'Dockerfile',
  'next.config.js',
  'next.config.ts',
  'next.config.mjs',
  'vite.config.ts',
  'vite.config.js',
  '.env.example',
  'railway.toml',
  'render.yaml',
  'fly.toml',
];

const ERROR_PATTERNS = [/\.catch\s*\(/, /try\s*\{/, /ErrorBoundary/];

/**
 * Truncates source code to at most MAX_SNIPPET_CHARS characters.
 * Cuts at a newline boundary when possible to avoid mid-token splits.
 * @param code - Raw source code string.
 * @returns Truncated string of at most 800 characters.
 */
function truncate(code: string): string {
  if (code.length <= MAX_SNIPPET_CHARS) return code;
  const cut = code.lastIndexOf('\n', MAX_SNIPPET_CHARS - 1);
  return cut > 0 ? code.slice(0, cut) : code.slice(0, MAX_SNIPPET_CHARS);
}

/**
 * Reads a file and returns a snippet capped at 800 chars, or null on error.
 * @param filePath - Absolute path to the file.
 * @param relPath - Path relative to repo root (stored in snippet).
 * @param purpose - Snippet purpose tag.
 */
async function readSnippet(
  filePath: string,
  relPath: string,
  purpose: CodeSnippet['purpose'],
): Promise<CodeSnippet | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return { file: relPath, startLine: 1, code: truncate(raw), purpose };
  } catch {
    return null;
  }
}

/**
 * Extracts route, config, and error-handling snippets from the repository.
 * All snippets are capped at 800 chars.
 * @param repoPath - Absolute path to repository root.
 * @param files - Flat list of relative file paths (from buildFileTree).
 */
async function extractSnippets(
  repoPath: string,
  files: string[],
): Promise<{
  routeSnippets: CodeSnippet[];
  configSnippets: CodeSnippet[];
  errorSnippets: CodeSnippet[];
}> {
  const routeSnippets: CodeSnippet[] = [];
  const configSnippets: CodeSnippet[] = [];
  const errorSnippets: CodeSnippet[] = [];

  await Promise.all(
    files.map(async (relPath) => {
      const absPath = path.join(repoPath, relPath);
      const basename = path.basename(relPath);

      if (ROUTE_PATTERNS.some((p) => p.test(relPath))) {
        const snippet = await readSnippet(absPath, relPath, 'route-handler');
        if (snippet) routeSnippets.push(snippet);
        return;
      }

      if (CONFIG_FILES.includes(basename)) {
        const snippet = await readSnippet(absPath, relPath, 'config');
        if (snippet) configSnippets.push(snippet);
        return;
      }

      if (/\.[jt]sx?$/.test(relPath)) {
        try {
          const raw = await fs.readFile(absPath, 'utf-8');
          if (ERROR_PATTERNS.some((p) => p.test(raw))) {
            errorSnippets.push({ file: relPath, startLine: 1, code: truncate(raw), purpose: 'error-boundary' });
          }
        } catch {
          // skip unreadable files
        }
      }
    }),
  );

  return { routeSnippets, configSnippets, errorSnippets };
}

/**
 * Reads and summarises the root package.json for the payload.
 * @param repoPath - Absolute path to the repository root.
 */
async function readPackageJson(repoPath: string): Promise<PackageJsonSummary> {
  const pkgPath = path.join(repoPath, 'package.json');
  try {
    const raw = await fs.readFile(pkgPath, 'utf-8');
    const pkg = JSON.parse(raw) as Record<string, unknown>;
    return {
      name: typeof pkg['name'] === 'string' ? pkg['name'] : '',
      scripts: (pkg['scripts'] as Record<string, string> | undefined) ?? {},
      dependencies: (pkg['dependencies'] as Record<string, string> | undefined) ?? {},
    };
  } catch {
    return { name: '', scripts: {}, dependencies: {} };
  }
}

/**
 * Detects presence of common files in the file list.
 */
function detectMetadata(files: string[]): {
  hasDockerfile: boolean;
  hasEnvExample: boolean;
  hasHealthCheck: boolean;
  hasGitignore: boolean;
  routeCount: number;
} {
  const fileSet = new Set(files.map((f) => path.basename(f)));
  const hasDockerfile = fileSet.has('Dockerfile');
  const hasEnvExample = fileSet.has('.env.example');
  const hasGitignore = fileSet.has('.gitignore');
  const hasHealthCheck = files.some(
    (f) =>
      /\/health\.[jt]sx?$/.test(f) ||
      /\/health\/route\.[jt]sx?$/.test(f) ||
      /\/api\/health/.test(f),
  );
  const routeCount = files.filter((f) => ROUTE_PATTERNS.some((p) => p.test(f))).length;

  return { hasDockerfile, hasEnvExample, hasHealthCheck, hasGitignore, routeCount };
}

/**
 * Builds the ScanPayload by combining local static analysis results with
 * extracted code snippets and repository metadata.
 * Never includes full file contents — all snippets are capped at 800 chars.
 * @param repoPath - Absolute path to the cloned repository.
 * @param framework - Framework detected during ingestion.
 * @param staticResult - Results from runStaticAnalysis().
 * @param repoUrl - Original GitHub URL of the repository.
 * @param files - Flat list of relative file paths from buildFileTree().
 * @returns Assembled ScanPayload (without apiKey — attached by submitPayload).
 */
export async function buildScanPayload(
  repoPath: string,
  framework: FrameworkType,
  staticResult: StaticAnalysisResult,
  repoUrl: string,
  files: string[],
): Promise<Omit<ScanPayload, 'apiKey'>> {
  const [{ routeSnippets, configSnippets, errorSnippets }, packageJson] = await Promise.all([
    extractSnippets(repoPath, files),
    readPackageJson(repoPath),
  ]);

  const { hasDockerfile, hasEnvExample, hasHealthCheck, hasGitignore, routeCount } =
    detectMetadata(files);

  const repoName = repoUrl
    .replace(/^https?:\/\/github\.com\//, '')
    .replace(/\.git$/, '');

  return {
    scanId: randomUUID(),
    repoUrl,
    repoName,
    framework,
    authLibDetected: staticResult.authLibDetected,
    dbLibDetected: staticResult.dbLibDetected,
    staticFindings: staticResult.findings,
    routeSnippets,
    configSnippets,
    errorSnippets,
    hasDockerfile,
    hasEnvExample,
    hasHealthCheck,
    hasGitignore,
    routeCount,
    packageJson,
  };
}
