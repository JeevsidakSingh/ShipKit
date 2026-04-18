import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { detectFramework } from '../detect.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-detect-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('detectFramework', () => {
  it('returns "unknown" when no package.json exists', () => {
    expect(detectFramework(tmpDir)).toBe('unknown');
  });

  it('identifies Next.js App Router when app/layout.tsx exists', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ dependencies: { next: '^14.0.0', react: '^18.0.0' } }),
    );
    await fs.mkdir(path.join(tmpDir, 'app'), { recursive: true });
    await fs.writeFile(path.join(tmpDir, 'app', 'layout.tsx'), '');

    expect(detectFramework(tmpDir)).toBe('nextjs-app');
  });

  it('identifies Next.js App Router when src/app/layout.tsx exists', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ dependencies: { next: '^14.0.0' } }),
    );
    await fs.mkdir(path.join(tmpDir, 'src', 'app'), { recursive: true });
    await fs.writeFile(path.join(tmpDir, 'src', 'app', 'layout.tsx'), '');

    expect(detectFramework(tmpDir)).toBe('nextjs-app');
  });

  it('identifies Next.js Pages Router when no app/layout file exists', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ dependencies: { next: '^14.0.0' } }),
    );
    await fs.mkdir(path.join(tmpDir, 'pages'), { recursive: true });
    await fs.writeFile(path.join(tmpDir, 'pages', 'index.tsx'), '');

    expect(detectFramework(tmpDir)).toBe('nextjs-pages');
  });

  it('identifies React+Vite when both react and vite are in deps', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        dependencies: { react: '^18.0.0' },
        devDependencies: { vite: '^5.0.0' },
      }),
    );

    expect(detectFramework(tmpDir)).toBe('react-vite');
  });

  it('identifies Express when express is in dependencies', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ dependencies: { express: '^4.18.0' } }),
    );

    expect(detectFramework(tmpDir)).toBe('express');
  });

  it('identifies SvelteKit when @sveltejs/kit is in dependencies', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ devDependencies: { '@sveltejs/kit': '^2.0.0' } }),
    );

    expect(detectFramework(tmpDir)).toBe('sveltekit');
  });

  it('returns "unknown" for a package.json with no recognized framework', async () => {
    await fs.writeFile(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ dependencies: { lodash: '^4.17.0' } }),
    );

    expect(detectFramework(tmpDir)).toBe('unknown');
  });
});
