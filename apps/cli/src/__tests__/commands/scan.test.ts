import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mock heavy deps before any imports ────────────────────────────────────────

vi.mock('@shipkit/analyzer', () => ({
  cloneRepo: vi.fn().mockResolvedValue('/tmp/fake-repo'),
  buildFileTree: vi.fn().mockReturnValue(['src/index.ts', 'package.json']),
  detectFramework: vi.fn().mockReturnValue('nextjs-app'),
}));

vi.mock('ora', () => ({
  default: vi.fn(() => ({
    start: vi.fn().mockReturnThis(),
    succeed: vi.fn().mockReturnThis(),
    fail: vi.fn().mockReturnThis(),
  })),
}));

vi.mock('chalk', () => {
  const id = (s: unknown) => String(s);
  const proxy: unknown = new Proxy(id, {
    get: () => proxy,
    apply: (_t, _th, args: unknown[]) => String(args[0]),
  });
  return { default: proxy };
});

// ── Stub getDirSizeBytes so size check always passes ──────────────────────────
vi.mock('../../ingestion/ingest.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../ingestion/ingest.js')>();
  return {
    ...real,
    getDirSizeBytes: vi.fn().mockReturnValue(1024), // 1 KB — well under 200 MB
  };
});

// ── Import after mocks ─────────────────────────────────────────────────────────
import { runScan } from '../../commands/scan.js';

describe('runScan', () => {
  let exitMock: ReturnType<typeof vi.spyOn>;
  let consoleErrorMock: ReturnType<typeof vi.spyOn>;
  let consoleLogMock: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Prevent process.exit from actually exiting; capture code instead
    exitMock = vi.spyOn(process, 'exit').mockImplementation((code?: number | string) => {
      throw new Error(`process.exit(${code ?? 0})`);
    });
    consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
    consoleLogMock = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes all 3 ingestion steps without error for a valid GitHub URL', async () => {
    await runScan('https://github.com/owner/repo');

    // process.exit should NOT have been called (no error)
    expect(exitMock).not.toHaveBeenCalled();
  });

  it('exits with code 1 and prints an error for an invalid URL', async () => {
    await expect(runScan('not-a-github-url')).rejects.toThrow('process.exit(1)');

    expect(exitMock).toHaveBeenCalledWith(1);
    expect(consoleErrorMock).toHaveBeenCalledWith(expect.stringContaining('Not a valid GitHub URL'));
  });

  it('exits with code 1 and clear message for a non-GitHub domain', async () => {
    await expect(runScan('https://gitlab.com/owner/repo')).rejects.toThrow('process.exit(1)');

    expect(exitMock).toHaveBeenCalledWith(1);
  });
});
