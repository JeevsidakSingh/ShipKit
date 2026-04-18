import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding } from '@shipkit/types';
import { scanForSecrets } from './secrets/scanner.js';
import { runASTAnalysis } from './ast/index.js';
import { checkEnvConfig } from './config/env.js';
import { checkDeploymentConfig } from './config/deployment.js';
import { checkVulnerableDeps } from './deps/audit.js';
import { checkHallucinatedPackages } from './deps/hallucinated.js';
import { detectFramework, type FrameworkType } from './ingestion/detect.js';
import { cloneRepo, buildFileTree } from './ingestion/clone.js';

export { cloneRepo, buildFileTree, detectFramework };
export type { FrameworkType };

const AUTH_LIBS = ['next-auth', '@auth/core', 'clerk', '@clerk/nextjs', 'lucia', 'passport'];
const DB_LIBS = ['prisma', '@prisma/client', 'drizzle-orm', 'pg', 'mysql2', 'mongoose', 'typeorm'];

export interface StaticAnalysisResult {
  findings: StaticFinding[];
  framework: FrameworkType;
  authLibDetected: string | null;
  dbLibDetected: string | null;
}

/**
 * Runs all static sub-analyzers in parallel and merges their findings.
 * Deduplicates by ruleId+file+line. Detects framework, auth lib, and DB lib.
 * @param repoPath - Absolute path to the repository root.
 * @returns Merged StaticAnalysisResult with deduplicated findings.
 */
export async function runStaticAnalysis(repoPath: string): Promise<StaticAnalysisResult> {
  const framework = detectFramework(repoPath);
  const { authLibDetected, dbLibDetected } = await detectLibraries(repoPath);

  const pkgJsonPath = path.join(repoPath, 'package.json');

  const [secretFindings, astFindings, envFindings, deploymentFindings, auditFindings, hallucinatedFindings] =
    await Promise.all([
      scanForSecrets(repoPath),
      runASTAnalysis(repoPath),
      checkEnvConfig(repoPath),
      checkDeploymentConfig(repoPath, framework),
      checkVulnerableDeps(repoPath),
      checkHallucinatedPackages(pkgJsonPath).catch(() => [] as StaticFinding[]),
    ]);

  const all: StaticFinding[] = [
    ...secretFindings,
    ...astFindings,
    ...envFindings,
    ...deploymentFindings,
    ...auditFindings,
    ...hallucinatedFindings,
  ];

  const findings = deduplicate(all);

  return { findings, framework, authLibDetected, dbLibDetected };
}

function deduplicate(findings: StaticFinding[]): StaticFinding[] {
  const seen = new Set<string>();
  return findings.filter((f) => {
    const key = `${f.ruleId}:${f.file ?? ''}:${f.line ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function detectLibraries(
  repoPath: string,
): Promise<{ authLibDetected: string | null; dbLibDetected: string | null }> {
  const pkgPath = path.join(repoPath, 'package.json');
  try {
    const raw = await fs.readFile(pkgPath, 'utf-8');
    const pkg = JSON.parse(raw) as Record<string, unknown>;
    const allDeps: Record<string, string> = {
      ...((pkg['dependencies'] as Record<string, string> | undefined) ?? {}),
      ...((pkg['devDependencies'] as Record<string, string> | undefined) ?? {}),
    };

    const authLibDetected = AUTH_LIBS.find((lib) => lib in allDeps) ?? null;
    const dbLibDetected = DB_LIBS.find((lib) => lib in allDeps) ?? null;

    return { authLibDetected, dbLibDetected };
  } catch {
    return { authLibDetected: null, dbLibDetected: null };
  }
}
