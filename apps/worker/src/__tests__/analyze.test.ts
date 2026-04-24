import { vi, describe, it, expect, beforeEach } from 'vitest';

// ── Hoisted mock functions ────────────────────────────────────────────────────
const mockProcess = vi.hoisted(() => vi.fn());
const mockAnalyzeAuth = vi.hoisted(() => vi.fn());
const mockAnalyzeDeployment = vi.hoisted(() => vi.fn());
const mockGenerateFix = vi.hoisted(() => vi.fn());
const mockUpdateScanStatus = vi.hoisted(() => vi.fn());
const mockPersistIssues = vi.hoisted(() => vi.fn());
const mockComputeScore = vi.hoisted(() => vi.fn());

// ── Mock Bull to capture the job processor ────────────────────────────────────
vi.mock('bull', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      process: mockProcess,
    })),
  };
});

// ── Mock LLM modules ──────────────────────────────────────────────────────────
vi.mock('../llm/auth', () => ({
  analyzeAuth: mockAnalyzeAuth,
}));

vi.mock('../llm/deployment', () => ({
  analyzeDeployment: mockAnalyzeDeployment,
}));

vi.mock('../llm/fix', () => ({
  generateFix: mockGenerateFix,
}));

// ── Mock DB helpers ───────────────────────────────────────────────────────────
vi.mock('../db/scans', () => ({
  updateScanStatus: mockUpdateScanStatus,
  persistIssues: mockPersistIssues,
}));

// ── Mock @shipkit/report ──────────────────────────────────────────────────────
vi.mock('@shipkit/report', () => ({
  computeScore: mockComputeScore,
}));

// ── Side-effect import registers the processor ────────────────────────────────
import '../jobs/analyze';
import type { ScanPayload } from '@shipkit/types';
import type { LLMIssue } from '../llm/auth';

// Capture the handler once at import time — clearAllMocks() wipes call history
// so we must grab this before any beforeEach runs.
type JobHandler = (job: { data: unknown }) => Promise<unknown>;
const capturedHandler: JobHandler = mockProcess.mock.calls[0]?.[1] as JobHandler;

// ── Helpers ───────────────────────────────────────────────────────────────────

function makePayload(overrides: Partial<ScanPayload> = {}): ScanPayload {
  return {
    scanId: '00000000-0000-0000-0000-000000000001',
    apiKey: 'test-key',
    repoUrl: 'https://github.com/example/repo',
    repoName: 'example/repo',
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
    hasGitignore: false,
    routeCount: 0,
    packageJson: { name: 'test-app', scripts: {}, dependencies: {} },
    ...overrides,
  };
}

function makeLLMIssue(overrides: Partial<LLMIssue> = {}): LLMIssue {
  return {
    severity: 'high',
    file: 'app/api/route.ts',
    line: 10,
    issue: 'Missing auth check',
    explanation: 'Route has no authentication',
    confidence: 0.9,
    ...overrides,
  };
}

/** Returns the job handler that was registered when the module was first loaded */
function getHandler(): JobHandler {
  return capturedHandler;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('analyze job processor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAnalyzeAuth.mockResolvedValue([]);
    mockAnalyzeDeployment.mockResolvedValue([]);
    mockComputeScore.mockReturnValue(75);
    mockUpdateScanStatus.mockResolvedValue(undefined);
    mockPersistIssues.mockResolvedValue(undefined);
    mockGenerateFix.mockResolvedValue({
      issueId: 'some-id',
      patch: null,
      description: 'Manual fix required',
      confidence: 0,
      warnings: [],
      additionalSteps: [],
      type: 'instructions-only',
    });
  });

  it('transitions scan status queued -> analyzing -> complete', async () => {
    mockComputeScore.mockReturnValue(100);
    const payload = makePayload();
    const handler = getHandler();

    await handler({ data: { payload, userId: 'user-1', plan: 'free' } });

    expect(mockUpdateScanStatus).toHaveBeenCalledWith(payload.scanId, 'analyzing');
    expect(mockUpdateScanStatus).toHaveBeenCalledWith(
      payload.scanId,
      'complete',
      expect.objectContaining({ score: 100 }),
    );
  });

  it('merges auth + deployment LLM issues with static findings', async () => {
    const authIssue = makeLLMIssue({ file: 'app/api/auth-route.ts', issue: 'Missing auth' });
    const deployIssue = makeLLMIssue({ file: 'Dockerfile', issue: 'No healthcheck' });

    mockAnalyzeAuth.mockResolvedValue([authIssue]);
    mockAnalyzeDeployment.mockResolvedValue([deployIssue]);

    const payload = makePayload({
      staticFindings: [
        {
          ruleId: 'secrets-001',
          severity: 'critical',
          category: 'secrets',
          message: 'Hardcoded API key',
          source: 'static',
          file: 'src/config.ts',
        },
      ],
    });

    const handler = getHandler();
    await handler({ data: { payload, userId: 'user-1', plan: 'free' } });

    expect(mockPersistIssues).toHaveBeenCalledWith(
      payload.scanId,
      expect.arrayContaining([
        expect.objectContaining({ category: 'auth', title: 'Missing auth' }),
        expect.objectContaining({ category: 'deployment', title: 'No healthcheck' }),
        expect.objectContaining({ category: 'secrets', title: 'Hardcoded API key' }),
      ]),
    );
    const [, issues] = mockPersistIssues.mock.calls[0] as [string, unknown[]];
    expect(issues).toHaveLength(3);
  });

  it('calls generateFix for critical+high issues on pro plan', async () => {
    const criticalIssue = makeLLMIssue({ severity: 'critical', file: 'app/api/route.ts', issue: 'SQL injection' });
    mockAnalyzeAuth.mockResolvedValue([criticalIssue]);

    const payload = makePayload({
      routeSnippets: [
        { file: 'app/api/route.ts', startLine: 1, code: 'const q = db.query(`SELECT * WHERE id=${id}`)', purpose: 'route-handler' },
      ],
    });

    const handler = getHandler();
    await handler({ data: { payload, userId: 'user-1', plan: 'pro' } });

    expect(mockGenerateFix).toHaveBeenCalledTimes(1);
    expect(mockGenerateFix).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'critical', title: 'SQL injection' }),
      'const q = db.query(`SELECT * WHERE id=${id}`)',
    );
  });

  it('does NOT call generateFix on free plan', async () => {
    const criticalIssue = makeLLMIssue({ severity: 'critical', issue: 'Exposed secret' });
    mockAnalyzeAuth.mockResolvedValue([criticalIssue]);

    const handler = getHandler();
    await handler({ data: { payload: makePayload(), userId: 'user-1', plan: 'free' } });

    expect(mockGenerateFix).not.toHaveBeenCalled();
  });

  it('marks scan failed and rethrows on error', async () => {
    mockAnalyzeAuth.mockRejectedValue(new Error('LLM unreachable'));

    const payload = makePayload();
    const handler = getHandler();

    await expect(handler({ data: { payload, userId: 'user-1', plan: 'free' } })).rejects.toThrow(
      'LLM unreachable',
    );

    expect(mockUpdateScanStatus).toHaveBeenCalledWith(
      payload.scanId,
      'failed',
      { error_message: 'LLM unreachable' },
    );
  });
});
