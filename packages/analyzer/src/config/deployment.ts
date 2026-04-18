import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding } from '@shipkit/types';
import type { FrameworkType } from '../ingestion/detect.js';

const DEPLOYMENT_CONFIG_FILES = ['Dockerfile', 'vercel.json', 'railway.toml', 'fly.toml'];

const HEALTH_CHECK_PATTERNS = [/\/health/, /\/healthz/, /\/ping/, /\/ready/, /\/live/];

/**
 * Checks deployment configuration for production-readiness issues.
 * Looks for: missing deployment config, missing health check, missing build/start scripts.
 * @param repoPath - Absolute path to the repository root.
 * @param framework - Detected framework (used to tune checks).
 * @returns StaticFinding[] for each detected issue.
 */
export async function checkDeploymentConfig(
  repoPath: string,
  framework: FrameworkType,
): Promise<StaticFinding[]> {
  const [configFindings, healthFindings, scriptFindings] = await Promise.all([
    checkDeploymentFiles(repoPath),
    checkHealthEndpoint(repoPath, framework),
    checkPackageScripts(repoPath),
  ]);

  return [...configFindings, ...healthFindings, ...scriptFindings];
}

async function checkDeploymentFiles(repoPath: string): Promise<StaticFinding[]> {
  const checks = await Promise.all(
    DEPLOYMENT_CONFIG_FILES.map(async (file) => {
      try {
        await fs.access(path.join(repoPath, file));
        return true;
      } catch {
        return false;
      }
    }),
  );

  const hasAny = checks.some(Boolean);
  if (hasAny) return [];

  return [
    {
      ruleId: 'missing-deployment-config',
      severity: 'high',
      category: 'deployment',
      message: `No deployment configuration found. Add one of: ${DEPLOYMENT_CONFIG_FILES.join(', ')}.`,
      source: 'static',
    },
  ];
}

async function checkHealthEndpoint(
  repoPath: string,
  framework: FrameworkType,
): Promise<StaticFinding[]> {
  const hasHealth = await detectHealthCheck(repoPath, framework);
  if (hasHealth) return [];

  return [
    {
      ruleId: 'missing-health-check',
      severity: 'medium',
      category: 'deployment',
      message:
        'No health check endpoint detected. Add a /health or /healthz route so load balancers and container orchestrators can verify the app is running.',
      source: 'static',
    },
  ];
}

async function detectHealthCheck(repoPath: string, framework: FrameworkType): Promise<boolean> {
  const candidates = getHealthCheckCandidates(repoPath, framework);

  for (const candidatePath of candidates) {
    try {
      await fs.access(candidatePath);
      return true;
    } catch {
      // continue
    }
  }

  // Fall back: search source for health route patterns
  return searchForHealthPattern(repoPath);
}

function getHealthCheckCandidates(repoPath: string, framework: FrameworkType): string[] {
  const candidates: string[] = [];

  if (framework === 'nextjs-app') {
    candidates.push(
      path.join(repoPath, 'app', 'health', 'route.ts'),
      path.join(repoPath, 'app', 'health', 'route.js'),
      path.join(repoPath, 'app', 'healthz', 'route.ts'),
      path.join(repoPath, 'src', 'app', 'health', 'route.ts'),
      path.join(repoPath, 'src', 'app', 'health', 'route.js'),
    );
  } else if (framework === 'nextjs-pages') {
    candidates.push(
      path.join(repoPath, 'pages', 'api', 'health.ts'),
      path.join(repoPath, 'pages', 'api', 'health.js'),
      path.join(repoPath, 'pages', 'api', 'healthz.ts'),
      path.join(repoPath, 'src', 'pages', 'api', 'health.ts'),
    );
  } else if (framework === 'express') {
    // Express: fall through to pattern search
  }

  return candidates;
}

async function searchForHealthPattern(repoPath: string): Promise<boolean> {
  const dirs = ['src', 'app', 'pages', 'routes', 'server'];

  for (const dir of dirs) {
    const dirPath = path.join(repoPath, dir);
    const found = await grepDir(dirPath);
    if (found) return true;
  }

  return grepDir(repoPath);
}

async function grepDir(dirPath: string): Promise<boolean> {
  let entries: Awaited<ReturnType<typeof fs.readdir>>;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return false;
  }

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name);
    if (!['.ts', '.tsx', '.js', '.jsx'].includes(ext)) continue;

    const filePath = path.join(dirPath, entry.name);
    let content: string;
    try {
      content = await fs.readFile(filePath, 'utf-8');
    } catch {
      continue;
    }

    if (HEALTH_CHECK_PATTERNS.some((re) => re.test(content))) return true;
  }

  return false;
}

async function checkPackageScripts(repoPath: string): Promise<StaticFinding[]> {
  const pkgPath = path.join(repoPath, 'package.json');
  let pkg: Record<string, unknown>;
  try {
    const raw = await fs.readFile(pkgPath, 'utf-8');
    pkg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return [];
  }

  const scripts = (pkg['scripts'] as Record<string, string> | undefined) ?? {};
  const findings: StaticFinding[] = [];

  if (!scripts['build']) {
    findings.push({
      ruleId: 'missing-build-script',
      severity: 'medium',
      category: 'deployment',
      file: 'package.json',
      message:
        'No "build" script in package.json. Most deployment platforms run `npm run build` automatically.',
      source: 'static',
    });
  }

  if (!scripts['start']) {
    findings.push({
      ruleId: 'missing-start-script',
      severity: 'high',
      category: 'deployment',
      file: 'package.json',
      message:
        'No "start" script in package.json. Deployment platforms need a start script to launch the production server.',
      source: 'static',
    });
  }

  return findings;
}
