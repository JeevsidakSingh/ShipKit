import { vi, describe, it, expect, beforeEach } from 'vitest';
import { z } from 'zod';

// ── Mock Anthropic client ─────────────────────────────────────────────────────
const mockMessagesCreate = vi.hoisted(() => vi.fn());

vi.mock('@anthropic-ai/sdk', () => {
  class RateLimitError extends Error {
    constructor() {
      super('Rate limit exceeded');
      this.name = 'RateLimitError';
    }
  }
  const Anthropic = vi.fn().mockImplementation(() => ({
    messages: { create: mockMessagesCreate },
  }));
  (Anthropic as unknown as Record<string, unknown>).RateLimitError = RateLimitError;
  return { default: Anthropic };
});

import { parseLLMResponse } from '../llm/parse';
import { buildAuthPrompt, analyzeAuth } from '../llm/auth';
import { buildDeploymentPrompt, analyzeDeployment } from '../llm/deployment';
import { callHaiku, _resetClientForTests } from '../llm/client';
import { generateFix } from '../llm/fix';
import { applyFix } from '../llm/apply';
import type { ScanPayload, Issue } from '@shipkit/types';

// ── Mock execa ────────────────────────────────────────────────────────────────
const mockExeca = vi.hoisted(() => vi.fn());
vi.mock('execa', () => ({ execa: mockExeca }));

// ── Helpers ───────────────────────────────────────────────────────────────────

function makePayload(overrides: Partial<ScanPayload> = {}): ScanPayload {
  return {
    scanId: '00000000-0000-0000-0000-000000000001',
    apiKey: 'test-key',
    repoUrl: 'https://github.com/example/repo',
    repoName: 'example/repo',
    framework: 'nextjs-app',
    authLibDetected: 'clerk',
    dbLibDetected: null,
    staticFindings: [],
    routeSnippets: [
      { file: 'app/api/user/route.ts', startLine: 1, code: 'export async function GET() {}', purpose: 'route-handler' },
    ],
    configSnippets: [],
    errorSnippets: [],
    hasDockerfile: false,
    hasEnvExample: true,
    hasHealthCheck: false,
    hasGitignore: true,
    routeCount: 3,
    packageJson: { name: 'my-app', scripts: { start: 'node server.js' }, dependencies: {} },
    ...overrides,
  };
}

// ── parseLLMResponse tests ────────────────────────────────────────────────────

describe('parseLLMResponse', () => {
  const SimpleSchema = z.object({ issues: z.array(z.object({ id: z.number() })) });

  it('correctly parses valid JSON response', () => {
    const raw = JSON.stringify({ issues: [{ id: 1 }, { id: 2 }] });
    const result = parseLLMResponse(raw, SimpleSchema);
    expect(result.issues).toHaveLength(2);
    expect(result.issues[0]!.id).toBe(1);
  });

  it('returns empty issues on invalid JSON without throwing', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = parseLLMResponse('not json at all }{', SimpleSchema);
    expect(result.issues).toEqual([]);
    consoleSpy.mockRestore();
  });

  it('strips ```json markdown fences before parsing', () => {
    const raw = '```json\n{"issues":[{"id":99}]}\n```';
    const result = parseLLMResponse(raw, SimpleSchema);
    expect(result.issues[0]!.id).toBe(99);
  });

  it('strips plain ``` fences before parsing', () => {
    const raw = '```\n{"issues":[{"id":42}]}\n```';
    const result = parseLLMResponse(raw, SimpleSchema);
    expect(result.issues[0]!.id).toBe(42);
  });

  it('returns empty issues when JSON parses but fails Zod validation', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = parseLLMResponse('{"wrong_key": true}', SimpleSchema);
    expect(result.issues).toEqual([]);
    consoleSpy.mockRestore();
  });
});

// ── buildAuthPrompt tests ─────────────────────────────────────────────────────

describe('buildAuthPrompt', () => {
  it('contains framework in output', () => {
    const prompt = buildAuthPrompt(makePayload({ framework: 'express' }));
    expect(prompt).toContain('FRAMEWORK: express');
  });

  it('contains route snippets code', () => {
    const payload = makePayload({
      routeSnippets: [
        { file: 'src/routes/users.ts', startLine: 1, code: 'router.get("/users", handler)', purpose: 'route-handler' },
      ],
    });
    const prompt = buildAuthPrompt(payload);
    expect(prompt).toContain('FILE: src/routes/users.ts');
    expect(prompt).toContain('router.get("/users", handler)');
  });

  it('lists static auth findings to avoid re-reporting', () => {
    const payload = makePayload({
      staticFindings: [
        { ruleId: 'auth-001', severity: 'high', category: 'auth', message: 'Missing auth on /admin', source: 'static' },
        { ruleId: 'dep-001', severity: 'low', category: 'deps', message: 'Outdated package', source: 'static' },
      ],
    });
    const prompt = buildAuthPrompt(payload);
    expect(prompt).toContain('Missing auth on /admin');
    expect(prompt).not.toContain('Outdated package');
  });
});

// ── analyzeAuth tests ─────────────────────────────────────────────────────────

describe('analyzeAuth', () => {
  beforeEach(() => {
    _resetClientForTests();
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    mockMessagesCreate.mockReset();
  });

  it('filters out issues with confidence below 0.6', async () => {
    const responseBody = JSON.stringify({
      issues: [
        { severity: 'high', file: 'route.ts', line: 5, issue: 'No auth', explanation: 'Open endpoint', confidence: 0.9 },
        { severity: 'medium', file: 'other.ts', line: 2, issue: 'Weak check', explanation: 'Could bypass', confidence: 0.4 },
        { severity: 'low', file: 'third.ts', line: 10, issue: 'Minor', explanation: 'Low risk', confidence: 0.59 },
      ],
    });
    mockMessagesCreate.mockResolvedValue({ content: [{ type: 'text', text: responseBody }] });

    const issues = await analyzeAuth(makePayload());
    expect(issues).toHaveLength(1);
    expect(issues[0]!.confidence).toBe(0.9);
  });

  it('returns empty array when LLM returns no issues', async () => {
    mockMessagesCreate.mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify({ issues: [] }) }],
    });

    const issues = await analyzeAuth(makePayload());
    expect(issues).toHaveLength(0);
  });

  it('returns empty array when LLM response is unparseable', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockMessagesCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Sorry, I cannot help with that.' }],
    });

    const issues = await analyzeAuth(makePayload());
    expect(issues).toHaveLength(0);
    consoleSpy.mockRestore();
  });
});

// ── buildDeploymentPrompt tests ───────────────────────────────────────────────

describe('buildDeploymentPrompt', () => {
  it('contains hasDockerfile in output', () => {
    const prompt = buildDeploymentPrompt(makePayload({ hasDockerfile: false }));
    expect(prompt).toContain('HAS_DOCKERFILE: false');
  });

  it('contains scripts JSON in output', () => {
    const payload = makePayload({
      packageJson: { name: 'my-app', scripts: { start: 'node server.js', build: 'tsc' }, dependencies: {} },
    });
    const prompt = buildDeploymentPrompt(payload);
    expect(prompt).toContain(JSON.stringify({ start: 'node server.js', build: 'tsc' }));
  });

  it('contains config snippets with FILE prefix and code', () => {
    const payload = makePayload({
      configSnippets: [
        { file: 'next.config.js', startLine: 1, code: 'module.exports = { output: "standalone" }', purpose: 'config' },
      ],
    });
    const prompt = buildDeploymentPrompt(payload);
    expect(prompt).toContain('FILE: next.config.js');
    expect(prompt).toContain('module.exports = { output: "standalone" }');
  });

  it('filters static findings to deployment/config/errors categories only', () => {
    const payload = makePayload({
      staticFindings: [
        { ruleId: 'dep-001', severity: 'high', category: 'deployment', message: 'Missing Dockerfile', source: 'static' },
        { ruleId: 'cfg-001', severity: 'medium', category: 'config', message: 'Missing .env.example', source: 'static' },
        { ruleId: 'err-001', severity: 'low', category: 'errors', message: 'Unhandled promise', source: 'static' },
        { ruleId: 'auth-001', severity: 'high', category: 'auth', message: 'Missing auth check', source: 'static' },
        { ruleId: 'sec-001', severity: 'critical', category: 'secrets', message: 'Hardcoded API key', source: 'static' },
      ],
    });
    const prompt = buildDeploymentPrompt(payload);
    expect(prompt).toContain('Missing Dockerfile');
    expect(prompt).toContain('Missing .env.example');
    expect(prompt).toContain('Unhandled promise');
    expect(prompt).not.toContain('Missing auth check');
    expect(prompt).not.toContain('Hardcoded API key');
  });
});

// ── analyzeDeployment tests ───────────────────────────────────────────────────

describe('analyzeDeployment', () => {
  beforeEach(() => {
    _resetClientForTests();
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    mockMessagesCreate.mockReset();
  });

  it('filters out issues with confidence below 0.6', async () => {
    const responseBody = JSON.stringify({
      issues: [
        { severity: 'high', file: 'Dockerfile', line: 1, issue: 'No Dockerfile', explanation: 'Cannot deploy', confidence: 0.9 },
        { severity: 'medium', file: 'server.js', line: 5, issue: 'Localhost URL', explanation: 'Will fail in prod', confidence: 0.3 },
        { severity: 'low', file: 'config.ts', line: 10, issue: 'Minor config', explanation: 'Low risk', confidence: 0.55 },
      ],
    });
    mockMessagesCreate.mockResolvedValue({ content: [{ type: 'text', text: responseBody }] });

    const issues = await analyzeDeployment(makePayload());
    expect(issues).toHaveLength(1);
    expect(issues[0]!.confidence).toBe(0.9);
  });

  it('returns empty array when LLM returns no issues', async () => {
    mockMessagesCreate.mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify({ issues: [] }) }],
    });

    const issues = await analyzeDeployment(makePayload());
    expect(issues).toHaveLength(0);
  });
});

// ── generateFix tests ─────────────────────────────────────────────────────────

function makeIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 'issue-uuid-0001',
    severity: 'high',
    category: 'auth',
    title: 'Missing auth check on /api/admin',
    description: 'The /api/admin route does not verify user identity.',
    file: 'app/api/admin/route.ts',
    line: 5,
    snippet: 'export async function GET() { return Response.json(data); }',
    fixable: true,
    ...overrides,
  };
}

describe('generateFix', () => {
  beforeEach(() => {
    _resetClientForTests();
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    mockMessagesCreate.mockReset();
  });

  it('returns null patch gracefully when LLM returns null patch', async () => {
    const responseBody = JSON.stringify({
      patch: null,
      description: 'no safe fix available',
      confidence: 0.3,
      warnings: [],
      additionalSteps: [],
      type: 'instructions-only',
    });
    mockMessagesCreate.mockResolvedValue({ content: [{ type: 'text', text: responseBody }] });

    const issue = makeIssue();
    const result = await generateFix(issue, issue.snippet ?? '');

    expect(result.patch).toBeNull();
    expect(result.description).toContain('Manual fix required');
    expect(result.issueId).toBe(issue.id);
  });

  it('returns fix with patch when LLM returns valid patch', async () => {
    const patch = '--- a/app/api/admin/route.ts\n+++ b/app/api/admin/route.ts\n@@ -1,3 +1,5 @@\n+import { auth } from "@clerk/nextjs";\n export async function GET() {';
    const responseBody = JSON.stringify({
      patch,
      description: 'Add auth() check at top of route handler.',
      confidence: 0.9,
      warnings: [],
      additionalSteps: [],
      type: 'patch',
    });
    mockMessagesCreate.mockResolvedValue({ content: [{ type: 'text', text: responseBody }] });

    const issue = makeIssue();
    const result = await generateFix(issue, issue.snippet ?? '');

    expect(result.patch).not.toBeNull();
    expect(result.issueId).toBe(issue.id);
    expect(result.confidence).toBe(0.9);
  });
});

// ── applyFix tests ────────────────────────────────────────────────────────────

describe('applyFix', () => {
  const baseFix = {
    issueId: 'issue-uuid-0001',
    patch: 'some diff content',
    description: 'Add auth check.',
    confidence: 0.9,
    warnings: [],
    additionalSteps: [],
    type: 'patch' as const,
  };

  beforeEach(() => {
    mockExeca.mockReset();
  });

  it('returns failed when fix has null patch', async () => {
    const result = await applyFix('/repo', { ...baseFix, patch: null });
    expect(result).toBe('failed');
    expect(mockExeca).not.toHaveBeenCalled();
  });

  it('returns failed when git apply --check fails (no throw)', async () => {
    mockExeca.mockRejectedValueOnce(new Error('git apply --check failed'));

    const result = await applyFix('/repo', baseFix);
    expect(result).toBe('failed');
  });

  it('returns applied when git apply succeeds', async () => {
    mockExeca.mockResolvedValueOnce({ exitCode: 0 });
    mockExeca.mockResolvedValueOnce({ exitCode: 0 });

    const result = await applyFix('/repo', baseFix);
    expect(result).toBe('applied');
  });
});
