import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

vi.mock('child_process');

import { checkVulnerableDeps } from '../audit.js';
import * as childProcess from 'child_process';

const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'npm-audit.json');

let tmpDir: string;
let auditFixtureJson: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-audit-test-'));
  auditFixtureJson = await fs.readFile(FIXTURE_PATH, 'utf-8');
  vi.resetAllMocks();
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

function stubExec(stdout: string, error?: Error): void {
  vi.mocked(childProcess.exec).mockImplementation(
    (_cmd: string, _opts: unknown, callback: unknown) => {
      const cb = callback as (err: Error | null, stdout: string, stderr: string) => void;
      if (error) {
        cb(error, stdout, '');
      } else {
        cb(null, stdout, '');
      }
      return {} as ReturnType<typeof childProcess.exec>;
    },
  );
}

describe('checkVulnerableDeps', () => {
  it('returns a missing-lockfile finding when package-lock.json is absent', async () => {
    const findings = await checkVulnerableDeps(tmpDir);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe('missing-lockfile');
    expect(findings[0]?.severity).toBe('high');
    expect(findings[0]?.category).toBe('deps');
    expect(findings[0]?.source).toBe('static');
  });

  it('maps critical vulnerabilities to severity high', async () => {
    await fs.writeFile(path.join(tmpDir, 'package-lock.json'), '{}');
    stubExec(auditFixtureJson);

    const findings = await checkVulnerableDeps(tmpDir);

    const criticalFindings = findings.filter((f) => f.severity === 'high');
    expect(criticalFindings.length).toBeGreaterThan(0);
    const lodash = criticalFindings.find((f) => f.message.includes('lodash'));
    expect(lodash).toBeDefined();
    expect(lodash?.ruleId).toBe('vulnerable-dependency');
  });

  it('maps high vulnerabilities to severity medium', async () => {
    await fs.writeFile(path.join(tmpDir, 'package-lock.json'), '{}');
    stubExec(auditFixtureJson);

    const findings = await checkVulnerableDeps(tmpDir);

    const mediumFindings = findings.filter((f) => f.severity === 'medium');
    expect(mediumFindings.length).toBeGreaterThan(0);
    const express = mediumFindings.find((f) => f.message.includes('express'));
    expect(express).toBeDefined();
  });

  it('ignores moderate and lower vulnerabilities', async () => {
    await fs.writeFile(path.join(tmpDir, 'package-lock.json'), '{}');
    stubExec(auditFixtureJson);

    const findings = await checkVulnerableDeps(tmpDir);

    const chalk = findings.find((f) => f.message.includes('chalk'));
    expect(chalk).toBeUndefined();
  });

  it('returns empty array when npm audit fails and logs the error', async () => {
    await fs.writeFile(path.join(tmpDir, 'package-lock.json'), '{}');
    stubExec('', new Error('npm audit failed'));

    const findings = await checkVulnerableDeps(tmpDir);

    expect(findings).toHaveLength(0);
  });
});
