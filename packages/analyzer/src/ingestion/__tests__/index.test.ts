import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

// Mock child_process so npm audit doesn't actually run
vi.mock('child_process');
import * as childProcess from 'child_process';

// Mock fetch so hallucinated package check doesn't hit npm registry
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import { runStaticAnalysis } from '../../index.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-analysis-test-'));
  vi.resetAllMocks();

  // Default: npm audit returns no vulnerabilities
  vi.mocked(childProcess.exec).mockImplementation(
    (_cmd: string, _opts: unknown, callback: unknown) => {
      const cb = callback as (err: null, stdout: string, stderr: string) => void;
      cb(null, JSON.stringify({ vulnerabilities: {} }), '');
      return {} as ReturnType<typeof childProcess.exec>;
    },
  );

  // Default: all packages exist on npm
  mockFetch.mockResolvedValue({ status: 200 });
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function writeMinimalRepo(dir: string): Promise<void> {
  await fs.writeFile(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: 'test-app',
      scripts: { build: 'tsc', start: 'node dist/index.js' },
      dependencies: { zod: '^3.0.0' },
    }),
  );
  await fs.writeFile(path.join(dir, '.env.example'), 'DATABASE_URL=\n');
  await fs.writeFile(path.join(dir, 'package-lock.json'), '{}');
  await fs.writeFile(path.join(dir, 'vercel.json'), '{}');
  await fs.writeFile(path.join(dir, 'server.ts'), `app.get('/health', () => 'ok');\n`);
}

describe('runStaticAnalysis', () => {
  it('returns the correct shape on a minimal fixture repo', async () => {
    await writeMinimalRepo(tmpDir);

    const result = await runStaticAnalysis(tmpDir);

    expect(result).toHaveProperty('findings');
    expect(result).toHaveProperty('framework');
    expect(result).toHaveProperty('authLibDetected');
    expect(result).toHaveProperty('dbLibDetected');
    expect(Array.isArray(result.findings)).toBe(true);
    expect(result.framework).toBe('unknown');
    expect(result.authLibDetected).toBeNull();
    expect(result.dbLibDetected).toBeNull();
  });

  it('detects Next.js App Router framework', async () => {
    await writeMinimalRepo(tmpDir);
    // Overwrite package.json with next dep
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        name: 'test-app',
        scripts: { build: 'next build', start: 'next start' },
        dependencies: { next: '^14.0.0', zod: '^3.0.0' },
      }),
    );
    await fs.mkdir(path.join(tmpDir, 'app'), { recursive: true });
    await fs.writeFile(path.join(tmpDir, 'app', 'layout.tsx'), '');

    const result = await runStaticAnalysis(tmpDir);

    expect(result.framework).toBe('nextjs-app');
  });

  it('detects auth library', async () => {
    await writeMinimalRepo(tmpDir);
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        name: 'test-app',
        scripts: { build: 'tsc', start: 'node dist/index.js' },
        dependencies: { zod: '^3.0.0', 'next-auth': '^5.0.0' },
      }),
    );

    const result = await runStaticAnalysis(tmpDir);

    expect(result.authLibDetected).toBe('next-auth');
  });

  it('detects DB library', async () => {
    await writeMinimalRepo(tmpDir);
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        name: 'test-app',
        scripts: { build: 'tsc', start: 'node dist/index.js' },
        dependencies: { zod: '^3.0.0', prisma: '^5.0.0' },
      }),
    );

    const result = await runStaticAnalysis(tmpDir);

    expect(result.dbLibDetected).toBe('prisma');
  });

  it('deduplicates identical findings', async () => {
    await writeMinimalRepo(tmpDir);

    const result = await runStaticAnalysis(tmpDir);

    // Each ruleId+file+line combo should appear at most once
    const keys = result.findings.map((f) => `${f.ruleId}:${f.file ?? ''}:${f.line ?? ''}`);
    const unique = new Set(keys);
    expect(keys.length).toBe(unique.size);
  });
});
