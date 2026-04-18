import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { checkEnvConfig } from '../env.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-env-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('checkEnvConfig', () => {
  it('flags missing .env.example with medium severity', async () => {
    // Repo has no .env.example, no package.json (skip validation check)
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { zod: '^3.0.0' } }),
    );

    const findings = await checkEnvConfig(tmpDir);

    const missing = findings.find((f) => f.ruleId === 'missing-env-example');
    expect(missing).toBeDefined();
    expect(missing?.severity).toBe('medium');
    expect(missing?.category).toBe('config');
    expect(missing?.source).toBe('static');
  });

  it('does not flag missing-env-example when .env.example exists', async () => {
    await fs.writeFile(path.join(tmpDir, '.env.example'), 'DATABASE_URL=\nAPI_KEY=\n');
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { zod: '^3.0.0' } }),
    );

    const findings = await checkEnvConfig(tmpDir);

    expect(findings.find((f) => f.ruleId === 'missing-env-example')).toBeUndefined();
  });

  it('flags hardcoded localhost URL in a source file', async () => {
    await fs.writeFile(path.join(tmpDir, '.env.example'), '');
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { zod: '^3.0.0' } }),
    );
    await fs.writeFile(
      path.join(tmpDir, 'index.ts'),
      `const API_URL = 'http://localhost:3000/api';\n`,
    );

    const findings = await checkEnvConfig(tmpDir);

    const localhost = findings.find((f) => f.ruleId === 'hardcoded-localhost-url');
    expect(localhost).toBeDefined();
    expect(localhost?.severity).toBe('low');
    expect(localhost?.line).toBe(1);
    expect(localhost?.snippet).toContain('localhost');
  });

  it('does not flag localhost in non-source files', async () => {
    await fs.writeFile(path.join(tmpDir, '.env.example'), '');
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { zod: '^3.0.0' } }),
    );
    await fs.writeFile(path.join(tmpDir, 'README.md'), '# Use http://localhost:3000 for dev\n');

    const findings = await checkEnvConfig(tmpDir);

    expect(findings.find((f) => f.ruleId === 'hardcoded-localhost-url')).toBeUndefined();
  });

  it('flags missing env validation when no known lib is in dependencies', async () => {
    await fs.writeFile(path.join(tmpDir, '.env.example'), '');
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { react: '^18.0.0' } }),
    );

    const findings = await checkEnvConfig(tmpDir);

    const validation = findings.find((f) => f.ruleId === 'missing-env-validation');
    expect(validation).toBeDefined();
    expect(validation?.severity).toBe('medium');
    expect(validation?.category).toBe('config');
  });

  it('does not flag missing-env-validation when zod is present', async () => {
    await fs.writeFile(path.join(tmpDir, '.env.example'), '');
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { zod: '^3.0.0' } }),
    );

    const findings = await checkEnvConfig(tmpDir);

    expect(findings.find((f) => f.ruleId === 'missing-env-validation')).toBeUndefined();
  });
});
