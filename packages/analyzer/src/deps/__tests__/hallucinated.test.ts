import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import { checkHallucinatedPackages } from '../hallucinated.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shipkit-hal-test-'));
  mockFetch.mockReset();
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('checkHallucinatedPackages', () => {
  it('returns no findings for a known real package', async () => {
    const pkgPath = path.join(tmpDir, 'package.json');
    await fs.writeFile(pkgPath, JSON.stringify({ dependencies: { react: '^18.0.0' } }));
    mockFetch.mockResolvedValueOnce({ status: 200 });

    const findings = await checkHallucinatedPackages(pkgPath);

    expect(findings).toHaveLength(0);
  });

  it('returns a critical finding for a hallucinated package', async () => {
    const pkgPath = path.join(tmpDir, 'package.json');
    await fs.writeFile(
      pkgPath,
      JSON.stringify({ dependencies: { 'totally-fake-pkg-xyz-99999': '^1.0.0' } }),
    );
    mockFetch.mockResolvedValueOnce({ status: 404 });

    const findings = await checkHallucinatedPackages(pkgPath);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe('critical');
    expect(findings[0]?.ruleId).toBe('hallucinated-package');
    expect(findings[0]?.category).toBe('deps');
    expect(findings[0]?.source).toBe('static');
    expect(findings[0]?.message).toContain('totally-fake-pkg-xyz-99999');
  });

  it('silently skips a package that times out — no finding, no throw', async () => {
    const pkgPath = path.join(tmpDir, 'package.json');
    await fs.writeFile(pkgPath, JSON.stringify({ dependencies: { 'slow-pkg': '^1.0.0' } }));
    mockFetch.mockRejectedValueOnce(new DOMException('signal timed out', 'TimeoutError'));

    const findings = await checkHallucinatedPackages(pkgPath);

    expect(findings).toHaveLength(0);
  });

  it('checks both dependencies and devDependencies', async () => {
    const pkgPath = path.join(tmpDir, 'package.json');
    await fs.writeFile(
      pkgPath,
      JSON.stringify({
        dependencies: { react: '^18.0.0' },
        devDependencies: { 'fake-dev-tool-xyz-99999': '^1.0.0' },
      }),
    );
    mockFetch
      .mockResolvedValueOnce({ status: 200 }) // react
      .mockResolvedValueOnce({ status: 404 }); // fake-dev-tool

    const findings = await checkHallucinatedPackages(pkgPath);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain('fake-dev-tool-xyz-99999');
  });

  it('returns empty array when package.json has no dependencies', async () => {
    const pkgPath = path.join(tmpDir, 'package.json');
    await fs.writeFile(pkgPath, JSON.stringify({ name: 'my-app', version: '1.0.0' }));

    const findings = await checkHallucinatedPackages(pkgPath);

    expect(findings).toHaveLength(0);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
