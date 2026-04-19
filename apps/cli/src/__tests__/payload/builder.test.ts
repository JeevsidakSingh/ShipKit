import { describe, it, expect, vi, beforeEach } from 'vitest';
import path from 'path';
import os from 'os';
import fs from 'fs/promises';
import { ScanPayloadSchema } from '@shipkit/types';
import type { StaticAnalysisResult } from '@shipkit/analyzer';

// ── Import after any global setup ──────────────────────────────────────────────
import { buildScanPayload } from '../../payload/builder.js';

const makeStaticResult = (overrides?: Partial<StaticAnalysisResult>): StaticAnalysisResult => ({
  findings: [],
  framework: 'nextjs-app',
  authLibDetected: 'next-auth',
  dbLibDetected: 'prisma',
  ...overrides,
});

async function makeTempRepo(
  files: Record<string, string> = {},
): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-builder-test-'));
  await Promise.all(
    Object.entries(files).map(async ([rel, content]) => {
      const abs = path.join(dir, rel);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, content, 'utf-8');
    }),
  );
  return dir;
}

describe('buildScanPayload', () => {
  it('returns an object matching the ScanPayload schema (minus apiKey)', async () => {
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'test-app', scripts: { start: 'node index.js' }, dependencies: {} }),
      'src/app/api/users/route.ts': 'export async function GET() { return Response.json([]); }',
      'vercel.json': '{"version":2}',
    });

    const result = await buildScanPayload(
      repoPath,
      'nextjs-app',
      makeStaticResult(),
      'https://github.com/owner/repo',
      ['package.json', 'src/app/api/users/route.ts', 'vercel.json'],
    );

    // Validate against schema by adding a dummy apiKey
    const fullPayload = { ...result, apiKey: 'sk-test' };
    expect(() => ScanPayloadSchema.parse(fullPayload)).not.toThrow();
  });

  it('truncates all snippets to at most 800 characters', async () => {
    const longCode = 'x'.repeat(2000);
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'app', scripts: {}, dependencies: {} }),
      'src/app/api/big/route.ts': longCode,
      'vercel.json': longCode,
      'src/handler.ts': `try { ${longCode} } catch(e) {}`,
    });

    const result = await buildScanPayload(
      repoPath,
      'nextjs-app',
      makeStaticResult(),
      'https://github.com/owner/repo',
      ['package.json', 'src/app/api/big/route.ts', 'vercel.json', 'src/handler.ts'],
    );

    for (const snippet of [...result.routeSnippets, ...result.configSnippets, ...result.errorSnippets]) {
      expect(snippet.code.length).toBeLessThanOrEqual(800);
    }
  });

  it('correctly sets hasDockerfile, hasEnvExample, hasGitignore, hasHealthCheck', async () => {
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'app', scripts: {}, dependencies: {} }),
      'Dockerfile': 'FROM node:20',
      '.env.example': 'SECRET=',
      '.gitignore': 'node_modules',
      'src/app/api/health/route.ts': 'export function GET() {}',
    });

    const files = ['package.json', 'Dockerfile', '.env.example', '.gitignore', 'src/app/api/health/route.ts'];
    const result = await buildScanPayload(
      repoPath,
      'nextjs-app',
      makeStaticResult(),
      'https://github.com/owner/repo',
      files,
    );

    expect(result.hasDockerfile).toBe(true);
    expect(result.hasEnvExample).toBe(true);
    expect(result.hasGitignore).toBe(true);
    expect(result.hasHealthCheck).toBe(true);
  });

  it('generates a valid UUID for scanId on each call', async () => {
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'app', scripts: {}, dependencies: {} }),
    });

    const r1 = await buildScanPayload(repoPath, 'express', makeStaticResult(), 'https://github.com/a/b', ['package.json']);
    const r2 = await buildScanPayload(repoPath, 'express', makeStaticResult(), 'https://github.com/a/b', ['package.json']);

    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(r1.scanId).toMatch(uuidRe);
    expect(r2.scanId).toMatch(uuidRe);
    expect(r1.scanId).not.toBe(r2.scanId);
  });

  it('derives repoName from the URL', async () => {
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'app', scripts: {}, dependencies: {} }),
    });

    const result = await buildScanPayload(
      repoPath,
      'express',
      makeStaticResult(),
      'https://github.com/acme/my-service',
      ['package.json'],
    );

    expect(result.repoName).toBe('acme/my-service');
  });

  it('counts route files correctly', async () => {
    const repoPath = await makeTempRepo({
      'package.json': JSON.stringify({ name: 'app', scripts: {}, dependencies: {} }),
      'src/app/api/users/route.ts': 'export function GET() {}',
      'src/app/api/posts/route.ts': 'export function GET() {}',
      'src/utils/helper.ts': 'export const x = 1;',
    });

    const result = await buildScanPayload(
      repoPath,
      'nextjs-app',
      makeStaticResult(),
      'https://github.com/owner/repo',
      ['package.json', 'src/app/api/users/route.ts', 'src/app/api/posts/route.ts', 'src/utils/helper.ts'],
    );

    expect(result.routeCount).toBe(2);
  });
});
