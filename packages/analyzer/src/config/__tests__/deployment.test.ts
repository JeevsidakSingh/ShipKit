import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { checkDeploymentConfig } from '../deployment.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-deploy-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function writeMinimalPkg(dir: string, scripts: Record<string, string> = {}): Promise<void> {
  await fs.writeFile(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'test', scripts }),
  );
}

describe('checkDeploymentConfig', () => {
  it('flags missing build script in package.json', async () => {
    await writeMinimalPkg(tmpDir, { start: 'node server.js' });
    await fs.writeFile(path.join(tmpDir, 'vercel.json'), '{}');

    const findings = await checkDeploymentConfig(tmpDir, 'unknown');

    const missing = findings.find((f) => f.ruleId === 'missing-build-script');
    expect(missing).toBeDefined();
    expect(missing?.severity).toBe('medium');
    expect(missing?.category).toBe('deployment');
    expect(missing?.source).toBe('static');
  });

  it('flags missing start script in package.json', async () => {
    await writeMinimalPkg(tmpDir, { build: 'tsc' });
    await fs.writeFile(path.join(tmpDir, 'vercel.json'), '{}');

    const findings = await checkDeploymentConfig(tmpDir, 'unknown');

    const missing = findings.find((f) => f.ruleId === 'missing-start-script');
    expect(missing).toBeDefined();
    expect(missing?.severity).toBe('high');
  });

  it('does NOT flag a repo that has vercel.json for missing-deployment-config', async () => {
    await writeMinimalPkg(tmpDir, { build: 'next build', start: 'next start' });
    await fs.writeFile(path.join(tmpDir, 'vercel.json'), JSON.stringify({ version: 2 }));

    // Provide a health route so that check passes too
    await fs.mkdir(path.join(tmpDir, 'app', 'health'), { recursive: true });
    await fs.writeFile(path.join(tmpDir, 'app', 'health', 'route.ts'), 'export function GET() { return Response.json({ ok: true }); }');

    const findings = await checkDeploymentConfig(tmpDir, 'nextjs-app');

    expect(findings.find((f) => f.ruleId === 'missing-deployment-config')).toBeUndefined();
  });

  it('does NOT flag missing-deployment-config when Dockerfile is present', async () => {
    await writeMinimalPkg(tmpDir, { build: 'tsc', start: 'node dist/server.js' });
    await fs.writeFile(path.join(tmpDir, 'Dockerfile'), 'FROM node:20\n');
    // Health check via pattern in source
    await fs.writeFile(path.join(tmpDir, 'server.ts'), `app.get('/health', () => 'ok');\n`);

    const findings = await checkDeploymentConfig(tmpDir, 'express');

    expect(findings.find((f) => f.ruleId === 'missing-deployment-config')).toBeUndefined();
  });

  it('flags missing deployment config when none of the config files exist', async () => {
    await writeMinimalPkg(tmpDir, { build: 'tsc', start: 'node dist/index.js' });
    await fs.writeFile(path.join(tmpDir, 'server.ts'), `app.get('/health', () => 'ok');\n`);

    const findings = await checkDeploymentConfig(tmpDir, 'express');

    const missing = findings.find((f) => f.ruleId === 'missing-deployment-config');
    expect(missing).toBeDefined();
    expect(missing?.severity).toBe('high');
  });

  it('flags missing health check endpoint', async () => {
    await writeMinimalPkg(tmpDir, { build: 'tsc', start: 'node dist/index.js' });
    await fs.writeFile(path.join(tmpDir, 'Dockerfile'), 'FROM node:20\n');
    await fs.writeFile(path.join(tmpDir, 'server.ts'), 'app.get("/api/data", () => {});\n');

    const findings = await checkDeploymentConfig(tmpDir, 'express');

    const missing = findings.find((f) => f.ruleId === 'missing-health-check');
    expect(missing).toBeDefined();
    expect(missing?.severity).toBe('medium');
  });
});
