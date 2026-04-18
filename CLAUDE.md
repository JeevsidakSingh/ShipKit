# ShipKit — Claude Code Instructions

## On every session start, do this automatically:
1. Read this file completely
2. Read docs/02-technical-architecture.md
3. Check the Current Status checklist below
4. Tell me: "Session ready. Last completed: X. Next task: Y."
5. Wait for my instruction before writing any code

> Read this file at the start of every session before touching any code.

## What ShipKit Is

Production-readiness scanner for AI-generated ("vibe-coded") apps.
Scans a GitHub repo, produces a scored Production Readiness Report,
and generates auto-fix PRs for every issue found.
Think: Google Lighthouse, but for deployment-readiness not performance.

## Full Documentation

- `docs/01-product-and-business.md` — PRD, ICP, pricing, GTM
- `docs/02-technical-architecture.md` — full system spec, schemas, prompts, cost model
- `docs/03-ui-spec.md` — all user flows, component trees, state map, wireframes

## Architecture Decisions (final)

| Decision | Choice |
|---|---|
| CLI execution | Hybrid: static analysis runs LOCAL, LLM review server-side |
| Fix generation | LLM patches + "review before applying" warning (v1) |
| Monorepo | Turborepo + pnpm workspaces |
| Web app | Next.js 14 App Router + Tailwind + shadcn/ui |
| Worker | Express.js on Railway (no Vercel timeout limit) |
| CLI | Node.js + TypeScript, published to npm as `shipkit` |
| Auth | Clerk (GitHub OAuth) |
| Database | Supabase (Postgres + RLS) |
| Queue | Bull + Upstash Redis |
| Payments | Stripe |
| LLM — analysis | Claude Haiku (fast, cheap pattern checks) |
| LLM — fix gen | Claude Sonnet (paid tiers only) |
| Hosting web | Vercel |
| Hosting worker | Railway |

## Coding Rules (follow on every task)

- TypeScript strict mode everywhere — no `any`, no implicit returns
- Every function gets a JSDoc comment with @param and @returns
- Zod for all external input validation (API payloads, CLI args, LLM responses)
- No full file contents in ScanPayload — snippets only, max 800 chars each
- All secrets via environment variables — never hardcoded (we are the irony police)
- **Write unit tests for every function before marking a phase complete**
- **Do not commit or mark a phase done until `pnpm test` passes**
- When generating a fix patch: always run `git apply --check` before presenting it

## Monorepo Structure

```
shipkit/
├── apps/
│   ├── web/          # Next.js 14 — dashboard, report viewer, landing page
│   ├── worker/       # Express.js — LLM jobs, API endpoints
│   └── cli/          # npm package: shipkit
├── packages/
│   ├── analyzer/     # Static analysis engine (runs locally in CLI)
│   ├── types/        # Shared TypeScript types
│   └── report/       # Score computation + report rendering
├── semgrep/          # Custom Semgrep YAML rules
├── turbo.json
├── pnpm-workspace.yaml
└── SHIPKIT_CONTEXT.md
```

## Build Order (follow strictly)

- [ ] **Phase 1** — `packages/analyzer`: secret scanner, AST rules, hallucinated pkg check, dep audit
- [ ] **Phase 2** — `apps/cli`: ingestion, framework detection, payload builder, terminal output
- [ ] **Phase 3** — `apps/worker`: Express API, Bull queue, LLM prompts (auth + deployment + fix gen)
- [ ] **packages/report**: score computation, grade mapping, report rendering
- [ ] **Phase 4** — `apps/web`: landing page, scan submission, progress page, report viewer, dashboard

## Current Status

> Update this section at the end of every session.

- [x] Monorepo scaffold
- [x] packages/types — all shared TypeScript interfaces + Zod schemas (Issue, Fix, Payload, Scan, User)
- [x] packages/analyzer — secret scanner
- [ ] packages/analyzer — AST rules (auth, errors, SQL)
- [ ] packages/analyzer — hallucinated package check
- [ ] packages/analyzer — dep audit + config checks
- [ ] apps/cli — scaffold + ingestion + framework detection
- [ ] apps/cli — payload builder + terminal output
- [ ] apps/worker — Express scaffold + Bull queue
- [ ] apps/worker — LLM prompts (auth analysis)
- [ ] apps/worker — LLM prompts (deployment + fix gen)
- [ ] packages/report — score computation
- [ ] apps/web — scaffold
- [ ] apps/web — landing page + scan form
- [ ] apps/web — progress page (polling)
- [ ] apps/web — report viewer + FixPanel
- [ ] apps/web — dashboard + settings

## Key Type: ScanPayload

Defined in `packages/types/src/payload.ts`.
The CLI builds this locally and POSTs it to the worker.
Never send full file contents — only snippets (max 800 chars each).
See `docs/02-technical-architecture.md` Section 05 for full schema.

## Key Type: Issue Severity + Scoring

```
Severity weights: critical=25, high=10, medium=4, low=1
Category weights: secrets=0.30, auth=0.25, deployment=0.15,
                  errors=0.10, database=0.10, deps=0.05, config=0.05
Any critical issue: score capped at 40
Score >= 80: Ship-Ready (green)
Score 50-79: Needs Fixes (amber)
Score < 50:  Critical Blockers (red)
```

See `docs/02-technical-architecture.md` Section 09 for full schema + scoring code.

## Recommended First Prompt for Each Session

```
Read SHIPKIT_CONTEXT.md. What's the current build status?
Then: [specific task for this session]
```

## Last Session (2026-04-17)

Completed: `packages/analyzer` secret scanner — Section 4.1 of the technical architecture.

Three files implemented with full TDD (red → green): `patterns.ts` (120 regex patterns covering OpenAI, Anthropic, Stripe, AWS, GCP, GitHub, GitLab, Slack, Discord, SendGrid, Mailgun, Twilio, MongoDB/Postgres/Redis URIs, private keys, JWT, Shopify, Notion, Linear, Planetscale, generic hardcoded credential assignments, and more — each tagged `high`/`medium` confidence), `entropy.ts` (Shannon entropy function + `findHighEntropyStrings` that flags strings > 4.5 entropy and > 20 chars in variable assignments), and `scanner.ts` (`scanForSecrets(repoPath)` that walks the file tree, skips node_modules/lockfiles/*.min.js/*.map/>200 KB, and returns `StaticFinding[]`).

73 tests pass across 3 test suites. Added Vitest to the analyzer package.

## On every session end, do this automatically:
1. Update the Current Status checklist in this file
2. Add a "Last session" note with what was completed and any new decisions made
3. Commit CLAUDE.md with message: "chore: update session status"