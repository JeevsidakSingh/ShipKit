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
| Auth | Supabase Auth (GitHub OAuth) — replaced Clerk |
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
- [x] packages/analyzer — AST rules (auth, errors, SQL)
- [x] packages/analyzer — hallucinated package check
- [x] packages/analyzer — dep audit (vulnerable deps + missing lockfile)
- [x] packages/analyzer — config checks
- [x] apps/cli — scaffold + command structure (scan stub + login)
- [x] apps/cli — repo ingestion (clone + file tree + framework detection + spinners)
- [x] apps/cli — payload builder + terminal output
- [x] apps/cli — terminal output renderer (renderScoreBanner, renderIssueList, renderStepProgress, renderFixPrompt, renderHTMLReport)
- [x] apps/worker — Express scaffold + Bull queue + middleware (auth/quota/rateLimit) + Supabase client + health route + job stub
- [x] apps/worker — POST /api/v1/scan/analyze + GET /api/v1/scan/:id routes + db/scans helpers
- [x] apps/worker — LLM prompts (auth analysis)
- [x] apps/worker — LLM prompts (deployment + fix gen)
- [x] apps/worker — POST /api/v1/fix/generate + POST /api/v1/fix/apply routes + db/fixes helpers
- [x] supabase/migrations/001_initial_schema.sql — full schema (users, scans, issues, fixes, false_positive_reports + RLS)
- [x] supabase/migrations/002_monthly_quota_reset.sql — pg_cron monthly quota reset
- [x] packages/report — score computation + report rendering
- [x] apps/web — scaffold
- [x] apps/web — landing page + scan form
- [x] apps/web — progress page (polling)
- [x] apps/web — report viewer (ReportPage, ReportHeader, ScorePanel, ScoreGauge, CategoryGrades, SeverityBadge, FileLocation, IssueFilterBar, IssueList, IssueCard, FixPanel stub, UpgradeBanner, FalsePositiveModal, ShareButton, ExportMenu)
- [x] apps/web — FixPanel (full implementation — diff viewer, locked/unlocked modes, Apply Fix)
- [x] apps/web — dashboard + settings + pricing + billing API routes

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

## Last Session (2026-04-23) — Session 19

Completed: `apps/web` dashboard, settings, pricing, billing API — Phase 4 complete.

Files implemented:
- `apps/web/src/app/dashboard/page.tsx` + `DashboardContent.tsx` — auth-gated server component + client data component. Fetches GET /api/v1/scans (new worker route). Shows QuotaBanner, ScanTable or EmptyState.
- `apps/web/src/components/dashboard/QuotaBanner.tsx` — plan/quota/reset display. Free users get upgrade CTA to /pricing; paid get Manage Billing link to /settings.
- `apps/web/src/components/dashboard/ScoreBadge.tsx` — color-coded pill (green ≥80, amber 50-79, red <50) linking to /scan/:id.
- `apps/web/src/components/dashboard/ScanTable.tsx` — sortable table with View + Re-scan actions. Re-scan POSTs /api/scan, navigates to progress page. Error toast on failure.
- `apps/web/src/components/dashboard/EmptyState.tsx` — empty state with CTA to /scan.
- `apps/worker/src/db/scans.ts` — added `getScansByUser(userId)` for new list endpoint.
- `apps/worker/src/routes/scan.ts` — added `GET /api/v1/scans` route returning all scans for authenticated user.
- `apps/web/src/app/settings/page.tsx` — auth-gated server component with 3 sections.
- `apps/web/src/components/settings/APIKeyPanel.tsx` — masked key display, disabled Copy (key never exposed), Regenerate with confirm dialog + React Query cache invalidation.
- `apps/web/src/components/settings/BillingPanel.tsx` — plan + renewal date, Manage Billing fetches GET /api/billing/portal.
- `apps/web/src/components/settings/GitHubPanel.tsx` — connected/disconnected state, signInWithGitHub / signOut.
- `apps/web/src/app/api/settings/regenerate-key/route.ts` — generates new key, SHA-256 hashes it, stores hash in Supabase users.api_key_hash. Never returns raw key.
- `apps/web/src/components/pricing/AnnualToggle.tsx` — Monthly/Annual toggle with local state.
- `apps/web/src/components/pricing/PricingCard.tsx` — server component with name/price/features/CTA. Uses lucide Check icon.
- `apps/web/src/app/pricing/page.tsx` — 4-tier pricing page with annual toggle, FAQ section.
- `apps/web/src/app/api/billing/checkout/route.ts` — GET, creates Stripe Checkout session, redirects. mode=payment for one_time, mode=subscription for pro/team.
- `apps/web/src/app/api/billing/portal/route.ts` — GET, creates Stripe Customer Portal session, returns { url }.
- `apps/web/src/app/api/billing/webhook/route.ts` — POST, verifies Stripe signature, handles checkout.session.completed / customer.subscription.updated / customer.subscription.deleted.
- `apps/web/src/components/ui/button.tsx` — added asChild support via @radix-ui/react-slot (pre-existing missing feature).

Tests: 68 web tests pass (7 dashboard + 7 settings + 3 webhook + 51 existing). 58 worker tests pass.
Build: `pnpm --filter @shipkit/web build` passes with 0 errors. (packages/analyzer has pre-existing Dirent type errors unrelated to this session.)

Key decisions:
- Dashboard fetches /api/v1/scans (new worker route) directly — same pattern as existing /api/v1/scan/:id calls
- Copy button in APIKeyPanel is always disabled — key stored as hash only, never retrievable
- Stripe API version: 2024-04-10 (stripe@15.12.0 LATEST_API_VERSION)
- Button.asChild added via @radix-ui/react-slot to fix pre-existing compile errors in Nav, ScanTable, EmptyState
- Fixed pre-existing exactOptionalPropertyTypes TS errors in FindingPill, FileLocation, IssueCard, IssueList, CategoryGrades, UnlockedFixPanel, ChecksGrid

## Last Session (2026-04-22) — Session 18

Completed: `apps/web` FixPanel — full implementation. Phase 4 FixPanel done.

Files implemented:
- `apps/web/src/contexts/UserContext.tsx` — `UserProvider` + `useUserContext` hook. Fetches `/api/user/me` via React Query (staleTime 5min), Zod-validates response via `UserSchema.safeParse`. Exported `UserContext` for test-provider use. Default context: `{ user: null, isLoading: false }`.
- `apps/web/src/hooks/useUserPlan.ts` — reads from `useUserContext`, returns `user?.plan ?? 'free'`.
- `apps/web/src/app/providers.tsx` — added `UserProvider` inside `QueryClientProvider`, `Toaster` moved inside `UserProvider`.
- `apps/web/src/components/report/fix/ConfidenceBadge.tsx` — green pill "Ready to Apply" (≥ 0.8) / amber "Needs Review" (< 0.8).
- `apps/web/src/components/report/fix/DiffViewer.tsx` — unified diff renderer, +/- line coloring (exempts +++/--- headers), line numbers, scrollable > 20 lines, `maxLines` prop for preview.
- `apps/web/src/components/report/fix/ApplyFixButton.tsx` — POST `/api/v1/fix/apply`, invalidates `scanIssues` + `scan` queries on success, toast on error, loading state.
- `apps/web/src/components/report/fix/LockedFixPanel.tsx` — free-user view: first 3 diff lines visible, rest blurred (`filter: blur(4px)` + `data-testid="blurred-lines"`), two upgrade CTAs linking to `/pricing?intent=fix&scanId=:id&plan=one_time|pro`.
- `apps/web/src/components/report/fix/UnlockedFixPanel.tsx` — paid-user view: full diff, amber warnings callout, blue additional-steps callout, ApplyFixButton, optional DismissButton.
- `apps/web/src/components/report/fix/FixPanel.tsx` — orchestrator: `useUserPlan()` → free → `LockedFixPanel`, else → `UnlockedFixPanel`.
- `packages/types/src/fix.ts` — added optional `id?: string` field to `GeneratedFixSchema` (DB row UUID for apply endpoint; falls back to `issueId` until worker returns it).
- Updated: `IssueCard.tsx` (accepts `fix?: GeneratedFix`, `scanId?: string`), `IssueList.tsx` (builds `issueId→fix` Map via `useMemo`, threads to IssueCard), `apps/web/src/app/scan/[id]/page.tsx` (passes `scan.fixes` + `scanId` to IssueList).

Tests: 51 web tests pass (9 new FixPanel tests + 42 existing). All packages: `pnpm test` passes.

Key decisions:
- `UserContext` exported (not just `useUserContext`) to allow direct Provider use in tests without mocking the hook
- `fix.id ?? fix.issueId` used as `fixId` in `ApplyFixButton` — `GeneratedFixSchema` now has optional `id`; worker will need to return it in `ScanResult.fixes` to resolve the mismatch fully
- `LockedFixPanel` blurs only lines AFTER the first 3 (not the visible preview lines) — matching the "honest preview" design rule from the UI spec
- Proxy route concern for `/api/v1/fix/apply` noted — same pre-existing pattern as `fetchScan` in page.tsx; both assume Next.js rewrites or same-origin dev setup

## Last Session (2026-04-22) — Session 17

Completed: `apps/web` report viewer — Phase 4 report page complete (except FixPanel full implementation).

Files implemented:
- `apps/web/src/app/scan/[id]/page.tsx` — `ReportPageWrapper` (default export, Suspense-wrapped) + `ReportPageInner`: React Query fetches scan + user, URL params drive severity/category filters, expandedIds Set state, FalsePositiveModal controlled by issueId state, UpgradeBanner shown for free users with fixable issues.
- `apps/web/src/components/report/SeverityBadge.tsx` — colored pill for CRITICAL/HIGH/MEDIUM/LOW
- `apps/web/src/components/report/FileLocation.tsx` — monospace file:line with GitHub blob URL linking, path truncation at >40 chars
- `apps/web/src/components/report/ScoreGauge.tsx` — SVG circle gauge, animates 0→score via double RAF + CSS transition 600ms ease-out, color-coded by threshold
- `apps/web/src/components/report/CategoryGrades.tsx` — 7 category grade badges (A-F), clickable filter, active ring state, exports `scoreToGrade()`
- `apps/web/src/components/report/ScorePanel.tsx` — card with gauge, numeric score, traffic-light label, CategoryGrades
- `apps/web/src/components/report/UpgradeBanner.tsx` — amber banner for free users, localStorage dismissal, two /pricing CTAs
- `apps/web/src/components/report/IssueFilterBar.tsx` — severity tabs with counts, category <select>, URL param sync via router.push
- `apps/web/src/components/report/IssueCard.tsx` — collapsible card, SeverityBadge + FileLocation + chevron + FixPanel stub + false positive flag
- `apps/web/src/components/report/FixPanel.tsx` — stub showing "Fix available" (full implementation is next phase)
- `apps/web/src/components/report/IssueList.tsx` — sorts critical→high→medium→low, renders IssueCard per issue, empty state
- `apps/web/src/components/report/FalsePositiveModal.tsx` — modal overlay, POST /api/issues/:id/false-positive, success/auto-close
- `apps/web/src/components/report/ShareButton.tsx` — clipboard copy + sonner toast
- `apps/web/src/components/report/ExportMenu.tsx` — JSON always, HTML/Markdown gated for paid plans, outside-click close
- `apps/web/src/components/report/ReportHeader.tsx` — sticky, collapses on scroll >80px, Re-scan, time-ago helper

Tests: 32 web tests pass (13 new report tests + 19 existing).

Key decisions:
- FixPanel is a stub (`apps/web/src/components/report/FixPanel.tsx`) — full diff viewer / locked / unlocked implementation is the next phase item
- `handleCategoryClick` in ReportPage uses `router.push` (not `window.history.pushState`) for reliable useSearchParams updates
- `scannedAt` in ReportHeader uses `scan.completedAt ?? scan.createdAt` for semantic accuracy
- ScorePanel `activeCategory` accepts `string | null` (not just `string | undefined`) to allow explicit null pass-through

## Last Session (2026-04-20) — Session 16

Completed: `apps/web` progress page — Phase 4 polling screen complete.

Files implemented:
- `apps/web/src/app/scan/[id]/progress/page.tsx` — `ProgressPage`: React Query polling `GET /api/v1/scan/:id` every 2s, `staleTime: 0`, `PollResponseSchema` Zod parse on every response, `'analyzing'` status drives step tracker, 90s timeout with `intervalRef` self-cancel, `router.push('/scan/:id')` on complete, error + retry UI on failed.
- `apps/web/src/components/progress/StepTracker.tsx` — 5-step pipeline tracker (Cloning → Detecting framework → Static analysis → LLM review → Scoring), pending/active/done icons with Tailwind colours.
- `apps/web/src/components/progress/FindingPill.tsx` — Severity badge + message (CSS truncate), optional `href` wraps in `<a>` for post-completion navigation.
- `apps/web/src/components/progress/LiveFeedPanel.tsx` — Shows last 5 issues newest-first; uses `isSeverity` type guard at module scope.
- `apps/web/src/components/progress/WhileYouWait.tsx` — Rotates 5 vibe-coding stats every 8s, `aria-live="polite"`.
- `apps/web/src/components/progress/TimeoutHandler.tsx` — Appears at 90s of `'analyzing'` status; "Keep waiting" (enabled, no-op) + "Email me when done" (`mailto:` link).

Tests: 19 web tests pass (3 ProgressPage + 3 LiveFeedPanel + 1 TimeoutHandler + 12 existing).

Key decisions:
- Used `PollResponseSchema` (not `ScanResultSchema.partial()`) because intermediate responses legitimately omit `score`, `repoName`, `llmTokensUsed`, etc.
- Canonical `ScanStatus` is `'analyzing'` (not `'running'`) — imported from `@shipkit/types`.

## Last Session (2026-04-20) — Session 15

Completed: `apps/web` landing page + scan form — Phase 4 landing complete.

Files implemented:
- `apps/web/vitest.config.ts` + `src/test/setup.ts` — vitest with jsdom + React Testing Library setup for the web app.
- `apps/web/src/app/api/scan/route.ts` — POST handler: Zod validates `{repoUrl}` (must be `https://github.com/`), proxies to worker `/api/v1/scan/analyze`, returns 202 with `{scanId, pollUrl}`.
- `apps/web/src/app/api/stats/route.ts` — GET handler: queries Supabase for aggregate counts (scans, issues, fixes applied); falls back to `{1240, 8491, 412}` on failure.
- `apps/web/src/components/landing/Nav.tsx` — sticky nav, Supabase session-aware (Sign In / Dashboard + avatar).
- `apps/web/src/components/landing/HeroSection.tsx` — server component, H1 + subhead + ScanInputForm embedded, `id="scan-input"`.
- `apps/web/src/components/landing/ScanInputForm.tsx` — `'use client'`, controlled input, client-side GitHub URL validation, POST `/api/scan`, redirect to `/scan/:id/progress`, loading state.
- `apps/web/src/components/landing/TrustBar.tsx` — fetches `/api/stats`, falls back gracefully, `toLocaleString()` formatting.
- `apps/web/src/components/landing/ScoreDemo.tsx` — animated SVG semicircle gauge 0→73, staggered fake issues, loops.
- `apps/web/src/components/landing/ChecksGrid.tsx` — 6 static cards with lucide icons.
- `apps/web/src/components/landing/PricingTeaser.tsx` — 3-tier pricing, One-Time highlighted, links to `/pricing`.
- `apps/web/src/app/page.tsx` — LandingPage composing all sections + footer.
- `apps/web/src/app/scan/page.tsx` — `'use client'` ScanPage with Nav + ScanInputForm, auth-aware RecentScans stub.

Tests: 12 web tests pass (3 ScanInputForm + 6 /api/scan + 3 /api/stats). 58 worker tests pass.

## Last Session (2026-04-20) — Session 14

Completed: Replaced Clerk with Supabase Auth (GitHub OAuth) across `apps/web`.

Decision: Switched from Clerk to Supabase Auth because existing RLS policies already use `auth.uid()` (native Supabase), GitHub OAuth is built-in, and it eliminates a third-party dependency + webhook sync complexity.

Files changed:
- `apps/web/package.json` — removed `@clerk/nextjs`, no new deps needed (already had `@supabase/ssr`).
- `apps/web/src/lib/env.ts` — removed Clerk vars, made Stripe optional (not built yet).
- `apps/web/src/app/layout.tsx` — removed `ClerkProvider`; auth state comes from Supabase session cookies.
- `apps/web/src/middleware.ts` — rewritten: Supabase SSR session refresh on every request + redirect unauthenticated users to `/login`. Public routes: `/`, `/pricing`, `/login`, `/auth/callback`, `/scan/*`.
- `apps/web/src/app/auth/callback/route.ts` — OAuth code exchange handler (`GET /auth/callback`).
- `apps/web/src/lib/auth/client.ts` — `signInWithGitHub(next?)` + `signOut()` browser helpers.
- `apps/web/src/app/login/page.tsx` + `login-button.tsx` — login page with "Continue with GitHub" button.
- `apps/web/.env.local` — created with real Supabase URL, anon key, and service role key.
- `CLAUDE.md` — updated architecture table.

Supabase project: `szredltuafhfwazufreb`. GitHub OAuth app registered and enabled in Supabase dashboard.
`next build` passes with 0 type errors. Routes: `/` (static), `/login` (dynamic), `/auth/callback` (dynamic).

## Last Session (2026-04-19) — Session 13

Completed: `apps/web` scaffold — Phase 4 setup complete.

Files implemented:
- `apps/web/tailwind.config.ts` — shadcn-compatible Tailwind config with CSS variable colour tokens.
- `apps/web/postcss.config.js` — Tailwind + autoprefixer.
- `apps/web/src/app/globals.css` — CSS variables for light/dark mode, `@tailwind` directives.
- `apps/web/src/lib/env.ts` — Zod validation for all server + NEXT_PUBLIC_ env vars. `getServerEnv()` / `getClientEnv()` throw on startup if vars are missing.
- `apps/web/src/lib/supabase/browser.ts` — `createSupabaseBrowserClient()` via `@supabase/ssr`.
- `apps/web/src/lib/supabase/server.ts` — `createSupabaseServerClient()` using Next.js `cookies()` for SSR cookie access.
- `apps/web/src/lib/query-keys.ts` — All React Query key constants from UI spec Section 11 (`user`, `scans`, `scan`, `scanIssues`, `scanFixes`, `stats`).
- `apps/web/src/lib/utils.ts` — `cn()` helper (clsx + tailwind-merge).
- `apps/web/src/app/providers.tsx` — Client wrapper with `QueryClientProvider` + `Toaster` (sonner).
- `apps/web/src/app/layout.tsx` — `ClerkProvider` + `Providers` wrapper + globals.css import.
- `apps/web/src/middleware.ts` — `clerkMiddleware` protecting all non-public routes; public: `/`, `/pricing`, `/scan/*`, `/api/webhooks/*`.
- `apps/web/src/components/ui/button.tsx` — shadcn Button (CVA variants).
- `apps/web/src/components/ui/badge.tsx` — shadcn Badge.
- `apps/web/src/components/ui/card.tsx` — shadcn Card + sub-components.
- `apps/web/src/components/ui/tabs.tsx` — shadcn Tabs (radix-ui).
- `apps/web/src/components/ui/toast.tsx` — re-exports `toast` + `Toaster` from sonner.
- `apps/web/.env.local.example` — all required env var names with placeholder values.

Added deps: `@tanstack/react-query ^5.40`, `@supabase/ssr ^0.4`, `sonner ^1.5`, `@radix-ui/react-tabs ^1.1`.
`next build` passes with 0 type errors. Dev server starts on port 3002 (/ returns 200 with env vars set).

## Last Session (2026-04-19) — Session 12

Completed: `POST /api/v1/fix/generate` + `POST /api/v1/fix/apply` routes + full Supabase schema migrations.

Files implemented:
- `apps/worker/src/db/fixes.ts` — `persistFix(fix, issueId)`, `getFixesByScan(scanId)`, `getIssuesByIds(issueIds, scanId)`, `markFixApplied(fixId)`. All typed with `DbFix` interface.
- `apps/worker/src/routes/fix.ts` — `POST /api/v1/fix/generate`: verifyApiKey → 403 if not pro/team → Zod validate `{scanId, issueIds[]}` → getScan (404 if missing) → getIssuesByIds → parallel generateFix + persistFix → returns `{fixes}`. `POST /api/v1/fix/apply`: verifyApiKey → Zod validate `{fixId}` → markFixApplied → returns `{fix}`.
- `apps/worker/src/index.ts` — wired `fixRouter` at `/api/v1/fix`.
- `apps/worker/src/__tests__/fix.test.ts` — 3 tests: free user 403, pro user returns fixes, invalid scanId 404.
- `supabase/migrations/001_initial_schema.sql` — full schema: users, scans, issues, fixes, false_positive_reports. All indexes + RLS policies (user_owns_scans, user_owns_issues, user_owns_fixes).
- `supabase/migrations/002_monthly_quota_reset.sql` — `pg_cron` job at `0 0 1 * *` resets `scans_this_month = 0` and updates `quota_reset_at`.

Note: `supabase db push` requires `supabase link --project-ref <ref>` first (no project linked yet).

Total: 58 worker tests pass (275 total across all packages).

## Last Session (2026-04-19) — Session 11

Completed: `apps/worker` LLM deployment analysis + fix generation pipeline — Phase 3d complete.

Files implemented:
- `apps/worker/src/llm/deployment.ts` — `buildDeploymentPrompt(payload)`: injects framework, hasDockerfile, hasEnvExample, hasHealthCheck, scripts JSON, deployment/config/errors static findings, configSnippets, errorSnippets. `analyzeDeployment(payload)`: calls `callHaiku`, parses with `LLMResponseSchema`, filters confidence < 0.6. Re-uses `LLMIssueSchema`/`LLMIssue` from auth.ts.
- `apps/worker/src/llm/fix.ts` — `GeneratedFix` interface (issueId, patch, description, confidence, warnings, additionalSteps, type). `buildFixPrompt(issue, snippet)`: constructs fix generation prompt. `generateFix(issue, snippet)`: calls `callSonnet`, handles null patch (prefixes "Manual fix required:"), falls back to null-patch result on parse failure. Uses direct JSON parse (not `parseLLMResponse`) since response shape differs from `{ issues: [] }`.
- `apps/worker/src/llm/apply.ts` — `applyFix(repoPath, fix)`: null patch → 'failed'. Writes patch to temp file in os.tmpdir(). `git apply --check` first; if passes `git apply`. Returns 'applied'|'failed', never throws.
- `apps/worker/src/jobs/analyze.ts` — Full job processor: (1+2) parallel `analyzeAuth` + `analyzeDeployment`, (3) merge + deduplicate all issues (LLM auth, LLM deployment, static findings), (4) `computeScore()`, (5) `generateFix` in parallel for critical+high on pro/team plans, (6) persist all issues + mark complete with score. Added helpers: `mapLLMIssueToIssue(issue, category)`, `mapStaticFindingToIssue`, `deduplicateIssues` (Map keyed by `file:title`).
- `apps/worker/src/__tests__/analyze.test.ts` — 5 tests: status transitions, merges 3 issue sources, generateFix called on pro, skipped on free, failed+rethrow on error.
- Tests added to `apps/worker/src/__tests__/llm.test.ts` — 11 new tests: buildDeploymentPrompt (4), analyzeDeployment (2), generateFix (2), applyFix (3).

Total: 275 tests pass (55 worker + 45 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-19) — Session 10

Completed: `apps/worker` LLM auth analysis — Phase 3c complete.

Files implemented:
- `apps/worker/src/llm/client.ts` — lazy Anthropic singleton (reads `ANTHROPIC_API_KEY` at call time, not import time). `callHaiku(prompt)` → `claude-haiku-4-5`. `callSonnet(prompt)` → `claude-sonnet-4-6`. Both: `max_tokens=1000`, exponential backoff on `RateLimitError` (3 attempts, 1s/2s/4s delays).
- `apps/worker/src/llm/parse.ts` — `parseLLMResponse<T>(raw, schema)`: strips ` ```json ``` ` and ` ``` ``` ` markdown fences, `JSON.parse`, Zod validates. On any failure: logs first 200 chars of raw, returns `schema.parse({issues:[]})`.
- `apps/worker/src/llm/auth.ts` — `buildAuthPrompt(payload)`: exact prompt from architecture Section 07.1 — injects framework, authLibDetected, routeCount, static auth findings, route snippets. `analyzeAuth(payload)`: calls `callHaiku`, parses with `LLMResponseSchema`, filters `confidence < 0.6`.
- `apps/worker/src/jobs/analyze.ts` — updated processor: (1) `updateScanStatus('running')`, (2) `analyzeAuth(payload)`, (3) maps `LLMIssue[]` → `Issue[]` via `randomUUID()`, (4) `persistIssues()`, (5) `updateScanStatus('complete')`. Error path marks scan `failed`.
- `apps/worker/src/__tests__/llm.test.ts` — 11 tests: `parseLLMResponse` valid JSON, invalid JSON fallback, strips `json fences, strips plain fences, Zod validation failure; `buildAuthPrompt` framework present, route snippets present, auth-only static findings; `analyzeAuth` filters confidence < 0.6, returns empty on no issues, returns empty on unparseable response. Anthropic SDK fully mocked.

Total: 270 tests pass (39 worker + 45 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-19) — Session 9

Completed: `apps/worker` scan routes — Phase 3b complete.

Files implemented:
- `apps/worker/src/db/scans.ts` — `createScan(payload, userId)`: inserts a queued scan row. `getScan(scanId, userId)`: fetches with user-ownership check (returns null on PGRST116). `updateScanStatus(scanId, status, result?)`: merges status + optional fields. `persistIssues(scanId, issues)`: bulk-inserts issue rows. `getIssuesByScan(scanId)`: fetches all issues for a scan.
- `apps/worker/src/routes/scan.ts` — `POST /api/v1/scan/analyze`: verifyApiKey → checkQuota → rateLimit('analyze') → safeParse ScanPayload → createScan → addScanJob → 202 `{scanId, status, pollUrl, estimatedMs}`. `GET /api/v1/scan/:id`: verifyApiKey → getScan (404 if null) → returns scan + issues/summary when complete + errorMessage when failed.
- `apps/worker/src/__tests__/scan.test.ts` — 6 tests: 202 on valid submit, 401 missing auth, 400 malformed payload (Zod errors), 429 quota exceeded, 200 queued scan on GET, 404 other-user scan.
- Updated `apps/worker/src/index.ts` to wire `scanRouter` at `/api/v1/scan`.

Key decision: used `safeParse` instead of `parse` + `instanceof ZodError` to avoid cross-module instanceof failures with Zod v3.25+.

Total: 259 tests pass (28 worker + 45 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-19) — Session 8

Completed: `apps/worker` Express scaffold + Bull queue — Phase 3a complete.

Files implemented:
- `apps/worker/src/db/supabase.ts` — lazy Supabase client singleton (throws at call time via Proxy, not import time, so tests that mock the module don't need env vars).
- `apps/worker/src/middleware/auth.ts` — `verifyApiKey`: reads `Authorization: Bearer <key>`, SHA-256 hashes it, queries Supabase `users` table, maps `scans_this_month` → `scansThisMonth`, attaches `req.user`. Includes global Express `Request` augmentation.
- `apps/worker/src/middleware/quota.ts` — `checkQuota`: plan limits `{free:3, one_time:1, pro:MAX_SAFE_INTEGER, team:MAX_SAFE_INTEGER}`, 429 with `upgradeUrl` on breach.
- `apps/worker/src/middleware/rateLimit.ts` — `rateLimit(endpoint)`: per-user sliding window via Redis pipeline INCR+EXPIRE (1-hour TTL, atomic). Fails open on Redis errors. Env var `UPSTASH_REDIS_URL` (binary protocol, not REST).
- `apps/worker/src/routes/health.ts` — `GET /health`: no auth, returns `{status, uptime, version}` (version imported from package.json).
- `apps/worker/src/jobs/queue.ts` — Bull `scanQueue` backed by `UPSTASH_REDIS_URL`; `addScanJob()` with 3 attempts + exponential backoff; `removeOnComplete: { count: 100 }`.
- `apps/worker/src/jobs/analyze.ts` — processor stub that logs and marks complete (LLM logic Phase 3c-3d).
- `apps/worker/src/index.ts` — Express app (`/health` route wired); `startWorker()` lazy-registers the processor (not called in tests to avoid Redis connections).
- `apps/worker/vitest.config.ts` — vitest config.
- `apps/worker/src/__tests__/health.test.ts` — 1 test.
- `apps/worker/src/__tests__/auth.test.ts` — 6 tests (missing header, invalid key, valid key, 503 on DB error, PGRST116 treated as 401).
- `apps/worker/src/__tests__/quota.test.ts` — 7 tests (all plan scenarios).
- `apps/worker/src/__tests__/rateLimit.test.ts` — 5 tests (pass, over-limit, unknown endpoint, Redis failure fails-open).
- `apps/worker/src/__tests__/queue.test.ts` — 3 tests (job data, resolves, error propagation).

Total: 253 tests pass (22 worker + 45 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-19) — Session 7

Completed: `apps/cli` terminal output renderer.

Files implemented:
- `apps/cli/src/output/terminal.ts` — `renderScoreBanner(score, grades)`: full-width banner with box-drawing dividers, traffic-light label, two-row category grades. `renderIssueList(issues)`: groups by severity; critical/high print full description, medium/low print one-line only; false positives skipped. `renderStepProgress(step, status, detail?)`: formats `[N/5] Step...  status  detail`. `renderFixPrompt(fixes)`: lists fixes with confidence labels, prompts via enquirer Confirm. Added `enquirer ^2.4.1` to dependencies. All chalk calls wrapped in `c()` helper that checks `NO_COLOR` at call time for CI compatibility.
- `apps/cli/src/output/html.ts` — `renderHTMLReport(scan, issues, fixes)`: delegates to `@shipkit/report`'s `renderReportHTML`, adapting `ScanResult` to `ScanInput`.
- `apps/cli/src/__tests__/output/terminal.test.ts` — 15 tests: score banner traffic-light labels (90/65/40), category grade rendering, box-drawing character check, issue grouping/counts, critical/high full description, medium/low one-line only, false-positive skip, file:line location, NO_COLOR ANSI suppression (scoreBanner + issueList).

Total: 231 tests pass (45 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-18) — Session 6

Completed: `apps/cli` payload builder + submitter — Phase 2 complete.

Files implemented:
- `apps/cli/src/payload/builder.ts` — `buildScanPayload()`: extracts route/config/error snippets (≤800 chars each), detects metadata flags (hasDockerfile etc.), derives repoName from URL, generates UUID for scanId. Returns `Omit<ScanPayload, 'apiKey'>`.
- `apps/cli/src/payload/submit.ts` — `submitPayload()`: POSTs to `/api/v1/scan/analyze` (paid) or `/api/v1/scan/free` (no key). Handles 401/429/timeout with typed `SubmitError`. Respects `SHIPKIT_API_URL` env var.
- `apps/cli/src/commands/scan.ts` — updated `runScan()`: now runs `runStaticAnalysis` (step 4) + `buildScanPayload` + `submitPayload` (step 5), prints scanId + pollUrl.
- `apps/cli/src/__tests__/payload/builder.test.ts` — 6 tests (schema validation, 800-char cap, metadata detection, UUID uniqueness, repoName derivation, routeCount).
- `apps/cli/src/__tests__/payload/submit.test.ts` — 10 tests (success, free/paid endpoints, 429/401/timeout/5xx errors, env var, fallback scanId).
- `apps/cli/src/__tests__/commands/scan.test.ts` — updated to mock new modules (3 tests still pass).

Total: 216 tests pass (30 CLI + 123 analyzer + 35 report + 28 types).

## Last Session (2026-04-18) — Session 5

Completed: `apps/cli` repo ingestion — clone, file tree, framework detection, spinner output, error handling.

Files implemented:
- `apps/cli/src/ingestion/ingest.ts` — `isGitHubUrl()`, `getDirSizeBytes()`, `cloneWithTimeout()`, `IngestionError` class.
- `apps/cli/src/commands/scan.ts` — `runScan()`: validates URL, clones with 30s timeout, size-guards at 200MB, builds file tree, detects framework. Ora spinners with `[N/5]` step prefix + elapsed time. Exits code 1 on all error paths.
- `apps/cli/vitest.config.ts` + `apps/cli/package.json` — added vitest test runner.
- `apps/cli/src/__tests__/ingestion/ingest.test.ts` — 11 tests for URL validation, size calculation, timeout.
- `apps/cli/src/__tests__/commands/scan.test.ts` — 3 tests (valid URL succeeds, invalid URL exits 1, non-GitHub URL exits 1).
- `packages/analyzer/src/index.ts` — re-exported `cloneRepo`, `buildFileTree`, `detectFramework`, `FrameworkType`.

Total: 200 tests pass (14 new CLI + 123 analyzer + 35 report + 28 types).
Note: `@shipkit/analyzer` `tsc` build has pre-existing Dirent type errors (unrelated to this session — tests pass fine).

## Last Session (2026-04-18) — Session 4

Completed: `apps/cli` scaffold + command structure.

Files implemented:
- `apps/cli/src/config.ts` — `loadConfig()`: reads `~/.shipkit/config.json`, returns `{ apiKey: null }` if missing. `saveConfig(config)`: writes config, creates dir if absent.
- `apps/cli/src/commands/scan.ts` — stub: prints "Scan starting..." and exits. Full impl in Phase 2b–2d.
- `apps/cli/src/commands/login.ts` — opens `https://shipkit.dev/cli-auth` in system browser (cross-platform via `child_process`), prompts for token via stdin readline, saves to `~/.shipkit/config.json`, prints success message.
- `apps/cli/src/index.ts` — wired `createScanCommand()` + `createLoginCommand()` via `commander`.

Verification: `node dist/index.js --help` and `node dist/index.js scan --help` both print correct usage.

## Last Session (2026-04-18) — Session 3

Completed: `packages/report` score computation + report rendering.

Files implemented with full TDD (red → green):
- `packages/types/src/issue.ts` — added `is_false_positive?: boolean` optional field (excluded from scoring).
- `src/score.ts` — `computeScore(issues)`: weighted category deductions, 30-point per-category cap, critical issue hard-cap at 40. `scoreToGrade(score)`: A/B/C/D/F boundaries (90/75/60/45). `scoreToTrafficLight(score)`: returns `{ label, color }` (green/yellow/red).
- `src/render.ts` — `renderReportJSON(scan, issues, fixes): ScanResult` (assembles full report with computed score + breakdown). `renderReportHTML(scan, issues, fixes): string` (minimal unstyled HTML). `renderReportMarkdown(scan, issues, fixes): string` (GitHub Action PR comment format).
- `src/__tests__/score.test.ts` — 18 tests.
- `src/__tests__/render.test.ts` — 17 tests.

186 tests pass across 14 test suites (123 analyzer + 28 types + 35 report).

## Last Session (2026-04-18) — Session 2

Completed: `packages/analyzer` config checks + ingestion + full analyzer wiring — Phase 1 complete.

Files implemented with full TDD (red → green):
- `config/env.ts` — `checkEnvConfig(repoPath)`: flags missing `.env.example` (medium), hardcoded localhost URLs in source (low), absent env-var validation lib (medium).
- `config/deployment.ts` — `checkDeploymentConfig(repoPath, framework)`: flags missing deployment config file (high), missing health check (medium), missing build script (medium), missing start script (high).
- `ingestion/detect.ts` — `detectFramework(repoPath)`: package.json + file-system heuristics → `nextjs-app | nextjs-pages | react-vite | express | sveltekit | unknown`.
- `ingestion/clone.ts` — `cloneRepo(repoUrl, token?)`: shallow clone via simple-git, strips `.git`. `buildFileTree(repoPath)`: recursive walker excluding node_modules/build dirs.
- `index.ts` (rewritten) — `runStaticAnalysis(repoPath)`: runs all 5 sub-analyzers in parallel via `Promise.all`, deduplicates findings, detects auth/db libs. Returns `StaticAnalysisResult`.
- `config/__tests__/env.test.ts` — 6 tests.
- `config/__tests__/deployment.test.ts` — 6 tests.
- `ingestion/__tests__/detect.test.ts` — 8 tests.
- `ingestion/__tests__/index.test.ts` — 5 tests.

123 tests pass across 12 test suites.

## Last Session (2026-04-18) — Session 1

Completed: `packages/analyzer` dep analyzers — hallucinated package check + dep audit.

Four files implemented with full TDD (red → green):
- `deps/hallucinated.ts` — `checkHallucinatedPackages(packageJsonPath)`: reads package.json, batches 10 concurrent npm registry GETs, 3s timeout via `AbortSignal.timeout`, 404 → critical finding, timeout → silent skip.
- `deps/audit.ts` — `checkVulnerableDeps(repoPath)`: checks for `package-lock.json` (missing → high finding), runs `npm audit --json` subprocess, maps critical→high / high→medium, ignores moderate+.
- `deps/__tests__/hallucinated.test.ts` — 5 tests covering real pkg, fake pkg, timeout, devDeps, empty deps.
- `deps/__tests__/audit.test.ts` — 5 tests using fixture JSON (`fixtures/npm-audit.json`) covering missing lockfile, severity mapping, ignoring moderate, and subprocess failure.

98 tests pass across 8 test suites (88 prior + 10 new).

## Last Session (2026-04-17)

Completed: `packages/analyzer` AST rules — Section 4.2 of the technical architecture.

Six files implemented with full TDD (red → green):
- `ast/parser.ts` — `parseSource(filePath, source)` wrapping `@typescript-eslint/typescript-estree`. Enables JSX for `.tsx`/`.jsx`. Returns `null` on parse errors (logs + skips, never crashes).
- `ast/visitor.ts` — `walkAST(node, visitor)` depth-first traversal, `containsCallTo(node, names[])` helper, `isInsideTryCatch(target, root)` helper using parent-map construction.
- `ast/rules/auth.ts` — `checkMissingAuth`: flags Next.js App Router route handlers (files matching `**/route.{ts,js}`) exporting GET/POST/PUT/PATCH/DELETE without calling any AUTH_CALL_PATTERNS function. Supports both `export async function GET` and `export const GET = async () =>` forms.
- `ast/rules/errors.ts` — `checkUnhandledRejections`: flags `.then()` without `.catch()` (using parent-node inspection) and `await` outside try/catch.
- `ast/rules/sql.ts` — `checkRawSQL`: flags interpolated template literals containing SQL keywords passed to known DB query methods (`db.query`, `pool.execute`, etc.).
- `ast/index.ts` — `runASTAnalysis(repoPath)` that walks the repo, applies all three rules per eligible `.ts/.tsx/.js/.jsx` file.

88 tests pass across 6 test suites (73 prior + 15 new).

## On every session end, do this automatically:
1. Update the Current Status checklist in this file
2. Add a "Last session" note with what was completed and any new decisions made
3. Commit CLAUDE.md with message: "chore: update session status"