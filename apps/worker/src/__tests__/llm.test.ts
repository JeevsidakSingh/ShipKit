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
import { callHaiku, _resetClientForTests } from '../llm/client';
import type { ScanPayload } from '@shipkit/types';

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
    expect(result.issues[0].id).toBe(1);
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
    expect(result.issues[0].id).toBe(99);
  });

  it('strips plain ``` fences before parsing', () => {
    const raw = '```\n{"issues":[{"id":42}]}\n```';
    const result = parseLLMResponse(raw, SimpleSchema);
    expect(result.issues[0].id).toBe(42);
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
    expect(issues[0].confidence).toBe(0.9);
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
