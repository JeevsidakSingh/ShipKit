# ShipKit Launch Readiness — Design

Date: 2026-04-24
Status: Approved

## Goal

Fix all blocking and high-priority issues identified in the production readiness audit, then deploy web (Vercel) and worker (Railway) on subdomains. Stripe is intentionally deferred — checkout returns a clean 503 if price IDs are not configured.

## Section 1: Code Fixes

### 1. Fix TypeScript build errors
- `packages/analyzer/src/ast/index.ts:44,52-56` — cast Dirent types correctly
- `packages/analyzer/src/ast/visitor.ts:22` — fix YieldExpression cast
- Goal: `pnpm build` passes clean across all packages

### 2. Database schema — migration 003
- New file: `supabase/migrations/003_billing.sql`
- Adds missing columns to `users` table: `stripe_customer_id`, `stripe_sub_id`, `plan`, `email`
- Existing migrations 001/002 left untouched

### 3. Deployment configs
- `vercel.json` at repo root — builds `apps/web`, sets framework to Next.js
- `apps/worker/railway.toml` — start command, health check path `/health`, port 4000

### 4. Worker hardening
- CORS restricted to `process.env.WEB_ORIGIN` (falls back to `*` in dev only)
- `apps/worker/.env.example` with all required vars: `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEB_ORIGIN`, `PORT`

### 5. Web env
- `NEXT_PUBLIC_APP_URL` added to `apps/web/.env.local.example`
- Stripe checkout: return clean 503 `{ error: "Payments not configured" }` if any price ID env var is missing

### 6. CLI package.json
- Add `publishConfig: { access: "public" }`, `files` array, `prepublishOnly` script

## Section 2: Deploy Steps (requires manual account setup)

### 1. Vercel — web app
- Import GitHub repo, root directory: `apps/web`, framework: Next.js
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL` (Vercel subdomain)

### 2. Railway — worker
- Import GitHub repo, root directory: `apps/worker`
- Env vars: `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEB_ORIGIN` (Vercel URL), `PORT=4000`

### 3. Supabase migrations
- `supabase link --project-ref szredltuafhfwazufreb && supabase db push`

### 4. OAuth redirect URL
- Supabase dashboard → Authentication → URL Configuration
- Add: `https://<vercel-subdomain>.vercel.app/auth/callback`

### 5. Wire web → worker
- Set `NEXT_PUBLIC_WORKER_URL` + `SHIPKIT_WORKER_URL` in Vercel env vars to Railway URL

## Out of Scope
- Stripe account creation and price configuration (deferred)
- Custom domain
- CI/CD workflows
