import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mock heavy deps before any imports ────────────────────────────────────────

vi.mock('@shipkit/analyzer', () => ({
  cloneRepo: vi.fn().mockResolvedValue('/tmp/fake-repo'),
  buildFileTree: vi.fn().mockReturnValue(['src/index.ts', 'package.json']),
  detectFramework: vi.fn().mockReturnValue('nextjs-app'),
  runStaticAnalysis: vi.fn().mockResolvedValue({
    findings: [],
    framework: 'nextjs-app',
    authLibDetected: null,
    dbLibDetected: null,
  }),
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

// ── Stub payload builder and submitter ────────────────────────────────────────
vi.mock('../../payload/builder.js', () => ({
  buildScanPayload: vi.fn().mockResolvedValue({
    scanId: 'test-scan-id',
    repoUrl: 'https://github.com/owner/repo',
    repoName: 'owner/repo',
    framework: 'nextjs-app',
    authLibDetected: null,
    dbLibDetected: null,
    staticFindings: [],
    routeSnippets: [],
    configSnippets: [],
    errorSnippets: [],
    hasDockerfile: false,
    hasEnvExample: false,
    hasHealthCheck: false,
    hasGitignore: true,
    routeCount: 0,
    packageJson: { name: 'test', scripts: {}, dependencies: {} },
  }),
}));

vi.mock('../../payload/submit.js', () => ({
  submitPayload: vi.fn().mockResolvedValue({
    scanId: 'test-scan-id',
    pollUrl: 'https://api.shipkit.dev/api/v1/scan/test-scan-id/status',
  }),
  SubmitError: class SubmitError extends Error {
    code: string;
    constructor(msg: string, code: string) {
      super(msg);
      this.code = code;
    }
  },
}));

vi.mock('../../config.js', () => ({
  loadConfig: vi.fn().mockReturnValue({ apiKey: null }),
}));

// ── Import after mocks ─────────────────────────────────────────────────────────
import { runScan } from '../../commands/scan.js';

describe('runScan', () => {
  // Use vi.Mock type to avoid strict MockInstance generic conflicts
  let exitMock: { mock: { calls: unknown[][] }; mockRestore: () => void };
  let consoleErrorMock: { mock: { calls: unknown[][] }; mockRestore: () => void };
  let consoleLogMock: { mock: { calls: unknown[][] }; mockRestore: () => void };

  beforeEach(() => {
    // Prevent process.exit from actually exiting; capture code instead
    exitMock = vi.spyOn(process, 'exit').mockImplementation(
      (code?: string | number | null) => { throw new Error(`process.exit(${code ?? 0})`); }
    ) as unknown as typeof exitMock;
    consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {}) as unknown as typeof consoleErrorMock;
    consoleLogMock = vi.spyOn(console, 'log').mockImplementation(() => {}) as unknown as typeof consoleLogMock;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes all 5 steps without error for a valid GitHub URL', async () => {
    await runScan('https://github.com/owner/repo');

    // process.exit should NOT have been called (no error)
    expect(exitMock).not.toHaveBeenCalled();
    // Poll URL should be printed
    expect(consoleLogMock).toHaveBeenCalledWith(expect.stringContaining('test-scan-id'));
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
