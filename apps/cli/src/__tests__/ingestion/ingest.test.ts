import { describe, it, expect } from 'vitest';
import { isGitHubUrl, getDirSizeBytes, cloneWithTimeout, IngestionError } from '../../ingestion/ingest.js';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('isGitHubUrl', () => {
  it('accepts a valid github.com HTTPS URL', () => {
    expect(isGitHubUrl('https://github.com/owner/repo')).toBe(true);
  });

  it('accepts URL with trailing slash', () => {
    expect(isGitHubUrl('https://github.com/owner/repo/')).toBe(true);
  });

  it('accepts URL with .git suffix', () => {
    expect(isGitHubUrl('https://github.com/owner/repo.git')).toBe(true);
  });

  it('rejects non-github URLs', () => {
    expect(isGitHubUrl('https://gitlab.com/owner/repo')).toBe(false);
  });

  it('rejects plain strings', () => {
    expect(isGitHubUrl('not-a-url')).toBe(false);
  });

  it('rejects http (not https)', () => {
    expect(isGitHubUrl('http://github.com/owner/repo')).toBe(false);
  });
});

describe('getDirSizeBytes', () => {
  it('returns total byte count of files in a directory', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shipkit-size-test-'));
    try {
      fs.writeFileSync(path.join(tmpDir, 'a.txt'), 'hello');
      fs.writeFileSync(path.join(tmpDir, 'b.txt'), 'world!');
      const size = getDirSizeBytes(tmpDir);
      expect(size).toBe(5 + 6); // 'hello' = 5, 'world!' = 6
    } finally {
      fs.rmSync(tmpDir, { recursive: true });
    }
  });

  it('recurses into subdirectories', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shipkit-size-test-'));
    try {
      const sub = path.join(tmpDir, 'sub');
      fs.mkdirSync(sub);
      fs.writeFileSync(path.join(tmpDir, 'root.txt'), '12345'); // 5
      fs.writeFileSync(path.join(sub, 'nested.txt'), '123456789'); // 9
      expect(getDirSizeBytes(tmpDir)).toBe(14);
    } finally {
      fs.rmSync(tmpDir, { recursive: true });
    }
  });
});

describe('cloneWithTimeout', () => {
  it('resolves with the path returned by the clone function', async () => {
    const fakeClone = async (_url: string) => '/tmp/fake-repo';
    const result = await cloneWithTimeout(fakeClone, 'https://github.com/owner/repo');
    expect(result).toBe('/tmp/fake-repo');
  });

  it('rejects with IngestionError(timeout) when clone exceeds the timeout', async () => {
    const slowClone = () => new Promise<string>((resolve) => setTimeout(() => resolve('/tmp/x'), 500));
    await expect(
      cloneWithTimeout(slowClone, 'https://github.com/owner/repo', undefined, 10),
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('propagates clone errors as-is', async () => {
    const failClone = async () => { throw new Error('not found'); };
    await expect(
      cloneWithTimeout(failClone, 'https://github.com/owner/repo'),
    ).rejects.toThrow('not found');
  });
});
