import { describe, it, expect } from 'vitest';
import {
  IssueSchema,
  SeveritySchema,
  CategorySchema,
} from '../issue.js';
import {
  GeneratedFixSchema,
  FixTypeSchema,
} from '../fix.js';
import {
  ScanPayloadSchema,
  CodeSnippetSchema,
  StaticFindingSchema,
  FrameworkTypeSchema,
} from '../payload.js';
import {
  ScanResultSchema,
  ScanScoreSchema,
  ScanStatusSchema,
} from '../scan.js';
import { UserSchema, PlanSchema } from '../user.js';

// ── issue ────────────────────────────────────────────────────────────────────

describe('SeveritySchema', () => {
  it('accepts valid severities', () => {
    expect(SeveritySchema.parse('critical')).toBe('critical');
    expect(SeveritySchema.parse('low')).toBe('low');
  });
  it('rejects unknown severity', () => {
    expect(() => SeveritySchema.parse('blocker')).toThrow();
  });
});

describe('CategorySchema', () => {
  it('accepts all valid categories', () => {
    const cats = ['secrets', 'auth', 'deployment', 'errors', 'database', 'deps', 'config'] as const;
    for (const c of cats) {
      expect(CategorySchema.parse(c)).toBe(c);
    }
  });
});

describe('IssueSchema', () => {
  const valid = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    severity: 'high' as const,
    category: 'secrets' as const,
    title: 'Hardcoded API key',
    description: 'A secret was found in source code.',
    file: 'src/config.ts',
    fixable: true,
  };

  it('parses a valid issue', () => {
    const result = IssueSchema.parse(valid);
    expect(result.id).toBe(valid.id);
  });

  it('accepts optional snippet up to 800 chars', () => {
    const snippet = 'x'.repeat(800);
    expect(IssueSchema.parse({ ...valid, snippet }).snippet).toHaveLength(800);
  });

  it('rejects snippet over 800 chars', () => {
    expect(() => IssueSchema.parse({ ...valid, snippet: 'x'.repeat(801) })).toThrow();
  });

  it('rejects non-UUID id', () => {
    expect(() => IssueSchema.parse({ ...valid, id: 'not-a-uuid' })).toThrow();
  });
});

// ── fix ──────────────────────────────────────────────────────────────────────

describe('FixTypeSchema', () => {
  it('accepts valid fix types', () => {
    expect(FixTypeSchema.parse('patch')).toBe('patch');
    expect(FixTypeSchema.parse('instructions-only')).toBe('instructions-only');
  });
});

describe('GeneratedFixSchema', () => {
  const valid = {
    issueId: '123e4567-e89b-12d3-a456-426614174000',
    patch: '--- a/src/config.ts\n+++ b/src/config.ts',
    description: 'Move key to env var',
    confidence: 0.9,
    warnings: ['Test coverage may be affected'],
    additionalSteps: ['Update .env.example'],
    type: 'patch' as const,
  };

  it('parses a valid fix', () => {
    const result = GeneratedFixSchema.parse(valid);
    expect(result.confidence).toBe(0.9);
  });

  it('accepts null patch for instructions-only', () => {
    const result = GeneratedFixSchema.parse({ ...valid, patch: null, type: 'instructions-only' });
    expect(result.patch).toBeNull();
  });

  it('rejects confidence > 1', () => {
    expect(() => GeneratedFixSchema.parse({ ...valid, confidence: 1.1 })).toThrow();
  });
});

// ── payload ──────────────────────────────────────────────────────────────────

describe('FrameworkTypeSchema', () => {
  it('accepts all framework types', () => {
    const frameworks = ['nextjs-app', 'nextjs-pages', 'react-vite', 'express', 'sveltekit', 'unknown'] as const;
    for (const f of frameworks) {
      expect(FrameworkTypeSchema.parse(f)).toBe(f);
    }
  });
});

describe('CodeSnippetSchema', () => {
  const valid = {
    file: 'src/app/api/users/route.ts',
    startLine: 10,
    code: 'export async function GET() {}',
    purpose: 'route-handler' as const,
  };

  it('parses a valid snippet', () => {
    expect(CodeSnippetSchema.parse(valid).file).toBe(valid.file);
  });

  it('rejects code over 800 chars', () => {
    expect(() => CodeSnippetSchema.parse({ ...valid, code: 'x'.repeat(801) })).toThrow();
  });
});

describe('StaticFindingSchema', () => {
  const valid = {
    ruleId: 'secret-in-source',
    severity: 'critical' as const,
    category: 'secrets' as const,
    message: 'API key found in source code',
    source: 'static' as const,
  };

  it('parses a minimal static finding', () => {
    expect(StaticFindingSchema.parse(valid).ruleId).toBe('secret-in-source');
  });

  it('rejects wrong source value', () => {
    expect(() => StaticFindingSchema.parse({ ...valid, source: 'llm' })).toThrow();
  });
});

describe('ScanPayloadSchema', () => {
  const valid = {
    scanId: '123e4567-e89b-12d3-a456-426614174000',
    apiKey: 'sk-test-key',
    repoUrl: 'https://github.com/owner/repo',
    repoName: 'owner/repo',
    framework: 'nextjs-app' as const,
    authLibDetected: 'clerk',
    dbLibDetected: null,
    staticFindings: [],
    routeSnippets: [],
    configSnippets: [],
    errorSnippets: [],
    hasDockerfile: false,
    hasEnvExample: true,
    hasHealthCheck: false,
    hasGitignore: true,
    routeCount: 5,
    packageJson: {
      name: 'my-app',
      scripts: { build: 'next build' },
      dependencies: { next: '14.0.0' },
    },
  };

  it('parses a complete valid payload', () => {
    const result = ScanPayloadSchema.parse(valid);
    expect(result.scanId).toBe(valid.scanId);
    expect(result.authLibDetected).toBe('clerk');
    expect(result.dbLibDetected).toBeNull();
  });

  it('rejects invalid repoUrl', () => {
    expect(() => ScanPayloadSchema.parse({ ...valid, repoUrl: 'not-a-url' })).toThrow();
  });
});

// ── scan ─────────────────────────────────────────────────────────────────────

describe('ScanStatusSchema', () => {
  it('accepts all scan statuses', () => {
    const statuses = ['queued', 'analyzing', 'complete', 'failed'] as const;
    for (const s of statuses) {
      expect(ScanStatusSchema.parse(s)).toBe(s);
    }
  });
});

describe('ScanScoreSchema', () => {
  const valid = {
    overall: 72,
    grade: 'needs-fixes' as const,
    breakdown: { secrets: 30, auth: 20 },
  };

  it('parses a valid score', () => {
    expect(ScanScoreSchema.parse(valid).overall).toBe(72);
  });

  it('rejects overall > 100', () => {
    expect(() => ScanScoreSchema.parse({ ...valid, overall: 101 })).toThrow();
  });
});

describe('ScanResultSchema', () => {
  const valid = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    repoUrl: 'https://github.com/owner/repo',
    repoName: 'owner/repo',
    framework: 'nextjs-app' as const,
    status: 'complete' as const,
    issues: [],
    fixes: [],
    createdAt: '2026-04-17T10:00:00.000Z',
    llmTokensUsed: 1500,
  };

  it('parses a complete scan result', () => {
    const result = ScanResultSchema.parse(valid);
    expect(result.status).toBe('complete');
    expect(result.llmTokensUsed).toBe(1500);
  });

  it('accepts optional completedAt', () => {
    const result = ScanResultSchema.parse({ ...valid, completedAt: '2026-04-17T10:01:00.000Z' });
    expect(result.completedAt).toBeDefined();
  });
});

// ── user ─────────────────────────────────────────────────────────────────────

describe('PlanSchema', () => {
  it('accepts all plans', () => {
    const plans = ['free', 'one_time', 'pro', 'team'] as const;
    for (const p of plans) {
      expect(PlanSchema.parse(p)).toBe(p);
    }
  });

  it('rejects unknown plan', () => {
    expect(() => PlanSchema.parse('enterprise')).toThrow();
  });
});

describe('UserSchema', () => {
  const valid = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'dev@example.com',
    githubId: '12345',
    githubUsername: 'devuser',
    plan: 'pro' as const,
    scansThisMonth: 4,
    quotaResetAt: '2026-05-01T00:00:00.000Z',
    stripeCustomerId: 'cus_abc123',
    stripeSubId: 'sub_xyz789',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  it('parses a complete user', () => {
    const result = UserSchema.parse(valid);
    expect(result.email).toBe('dev@example.com');
    expect(result.plan).toBe('pro');
  });

  it('accepts null optional fields', () => {
    const result = UserSchema.parse({
      ...valid,
      githubId: null,
      githubUsername: null,
      stripeCustomerId: null,
      stripeSubId: null,
    });
    expect(result.githubId).toBeNull();
  });

  it('rejects invalid email', () => {
    expect(() => UserSchema.parse({ ...valid, email: 'not-an-email' })).toThrow();
  });
});
