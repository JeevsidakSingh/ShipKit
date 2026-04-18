import { exec } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import type { StaticFinding, Severity } from '@shipkit/types';

interface NpmAuditVulnerability {
  name: string;
  severity: string;
}

interface NpmAuditOutput {
  vulnerabilities?: Record<string, NpmAuditVulnerability>;
}

/**
 * Maps npm audit severity levels to StaticFinding severity values.
 * Only critical and high are surfaced; lower severities are noise for ship-readiness.
 * @param npmSeverity - The severity string from npm audit JSON.
 * @returns Mapped severity or null to skip.
 */
function mapSeverity(npmSeverity: string): Severity | null {
  if (npmSeverity === 'critical') return 'high';
  if (npmSeverity === 'high') return 'medium';
  return null;
}

/**
 * Runs `npm audit --json` in the given repo directory and returns findings for
 * critical and high vulnerabilities.
 * Returns a single 'missing-lockfile' finding if no package-lock.json is present.
 * Logs and returns empty array if npm audit itself fails unexpectedly.
 * @param repoPath - Absolute path to the repository root.
 * @returns StaticFinding[] for actionable vulnerabilities.
 */
export async function checkVulnerableDeps(repoPath: string): Promise<StaticFinding[]> {
  const lockfilePath = path.join(repoPath, 'package-lock.json');

  try {
    await fs.access(lockfilePath);
  } catch {
    return [
      {
        ruleId: 'missing-lockfile',
        severity: 'high',
        category: 'deps',
        message:
          'No package-lock.json found. Lockfiles ensure deterministic installs and enable vulnerability auditing.',
        source: 'static',
      },
    ];
  }

  const auditJson = await runNpmAudit(repoPath);
  if (auditJson === null) return [];

  let parsed: NpmAuditOutput;
  try {
    parsed = JSON.parse(auditJson) as NpmAuditOutput;
  } catch (err) {
    console.error('[shipkit] Failed to parse npm audit output:', err);
    return [];
  }

  const findings: StaticFinding[] = [];
  const vulnerabilities = parsed.vulnerabilities ?? {};

  for (const [, vuln] of Object.entries(vulnerabilities)) {
    const severity = mapSeverity(vuln.severity);
    if (severity === null) continue;

    findings.push({
      ruleId: 'vulnerable-dependency',
      severity,
      category: 'deps',
      message: `Vulnerable dependency: ${vuln.name} (npm severity: ${vuln.severity})`,
      source: 'static',
    });
  }

  return findings;
}

/**
 * Runs npm audit --json in the given directory.
 * @param cwd - The working directory to run npm audit in.
 * @returns The stdout string or null on unexpected failure.
 */
function runNpmAudit(cwd: string): Promise<string | null> {
  return new Promise((resolve) => {
    exec('npm audit --json', { cwd }, (error, stdout) => {
      if (error && !stdout) {
        console.error('[shipkit] npm audit failed:', error.message);
        resolve(null);
        return;
      }
      resolve(stdout);
    });
  });
}
