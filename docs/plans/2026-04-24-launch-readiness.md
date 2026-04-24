# Launch Readiness Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix all blocking code issues and deploy ShipKit web (Vercel) + worker (Railway) to public subdomains.

**Architecture:** 6 code fix tasks applied locally, committed, then pushed. Deploy steps require manual account actions guided at the end.

**Tech Stack:** TypeScript, Next.js 14, Express.js, Supabase, Vercel, Railway

---

## Task 1: Fix TypeScript Dirent errors (4 files)

The pattern `let entries: Awaited<ReturnType<typeof fs.readdir>>` produces a type that conflicts with `{ withFileTypes: true }` in Node 20+ types. Fix by restructuring to use `const` with inferred type via `.catch()`.

**Files:**
- Modify: `packages/analyzer/src/ast/index.ts:42-47`
- Modify: `packages/analyzer/src/ast/visitor.ts:22`
- Modify: `packages/analyzer/src/config/deployment.ts:129-134`
- Modify: `packages/analyzer/src/config/env.ts:128-133` (same pattern)
- Modify: `packages/analyzer/src/secrets/scanner.ts:46-51`

**Step 1: Fix `ast/index.ts` — replace try/catch readdir with .catch() pattern**

In `walkDir`, replace:
```typescript
let entries: Awaited<ReturnType<typeof fs.readdir>>;
try {
  entries = await fs.readdir(currentDir, { withFileTypes: true });
} catch {
  return;
}
```
With:
```typescript
const entries = await fs.readdir(currentDir, { withFileTypes: true }).catch(() => null);
if (!entries) return;
```

**Step 2: Fix `ast/visitor.ts:22` — double-cast through unknown**

Change:
```typescript
const child = (node as Record<string, unknown>)[key];
```
To:
```typescript
const child = (node as unknown as Record<string, unknown>)[key];
```

**Step 3: Fix `config/deployment.ts` `grepDir` function (line ~129)**

Same `.catch()` pattern as Step 1:
```typescript
const entries = await fs.readdir(dirPath, { withFileTypes: true }).catch(() => null);
if (!entries) return false;
```

**Step 4: Fix `config/env.ts` (line ~128)**

Find the `walkDir`-equivalent function — same `.catch()` pattern.

**Step 5: Fix `secrets/scanner.ts` (line ~46)**

Same `.catch()` pattern.

**Step 6: Verify build passes**

Run: `pnpm --filter @shipkit/analyzer build`
Expected: exit 0, no TypeScript errors

**Step 7: Run all tests**

Run: `pnpm test`
Expected: all existing tests pass (no regressions)

**Step 8: Commit**
```bash
git add packages/analyzer/src/ast/index.ts packages/analyzer/src/ast/visitor.ts packages/analyzer/src/config/deployment.ts packages/analyzer/src/config/env.ts packages/analyzer/src/secrets/scanner.ts
git commit -m "fix(analyzer): resolve Dirent<string> and YieldExpression TS errors"
```

---

## Task 2: Add migration 003 — billing columns

The billing webhook (`apps/web/src/app/api/billing/webhook/route.ts`) writes `stripe_customer_id`, `stripe_sub_id`, and `plan` to the `users` table. Check 001_initial_schema.sql — these columns already exist there. What's missing is `email` being populated on user creation from Supabase Auth. Add a migration that ensures the `email` column has the right constraint and adds a trigger to sync it from `auth.users`.

**Files:**
- Create: `supabase/migrations/003_sync_auth_email.sql`

**Step 1: Create migration**

```sql
-- Sync email from Supabase Auth into public.users on insert/update
CREATE OR REPLACE FUNCTION sync_user_email()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.users
  SET email = NEW.email
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_email_change
  AFTER INSERT OR UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION sync_user_email();

-- Ensure users row is created on first auth sign-in
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, api_key_hash)
  VALUES (
    NEW.id,
    NEW.email,
    encode(sha256(gen_random_bytes(32)), 'hex')
  )
  ON CONFLICT (id) DO UPDATE SET email = NEW.email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();
```

**Step 2: Commit**
```bash
git add supabase/migrations/003_sync_auth_email.sql
git commit -m "feat(db): migration 003 — sync email from auth.users, auto-create user row on sign-in"
```

---

## Task 3: Add deployment configs

**Files:**
- Create: `vercel.json` (repo root)
- Create: `apps/worker/railway.toml`

**Step 1: Create `vercel.json`**

```json
{
  "buildCommand": "pnpm --filter @shipkit/web build",
  "outputDirectory": "apps/web/.next",
  "installCommand": "pnpm install",
  "framework": "nextjs",
  "rewrites": [
    {
      "source": "/api/v1/:path*",
      "destination": "https://placeholder-worker-url.railway.app/api/v1/:path*"
    }
  ]
}
```

Note: The `destination` rewrite URL will be updated after Railway deploys. For now leave as placeholder — it's only needed in production where the env var `SHIPKIT_WORKER_URL` is set on the server side.

Actually, the Next.js app uses server-side env vars (`SHIPKIT_WORKER_URL`) for worker calls — no Vercel rewrite needed. Simplify `vercel.json`:

```json
{
  "buildCommand": "pnpm --filter @shipkit/web build",
  "outputDirectory": "apps/web/.next",
  "installCommand": "pnpm install",
  "framework": "nextjs"
}
```

**Step 2: Create `apps/worker/railway.toml`**

```toml
[build]
builder = "NIXPACKS"

[deploy]
startCommand = "node dist/index.js"
healthcheckPath = "/health"
healthcheckTimeout = 30
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

**Step 3: Verify worker builds**

Run: `pnpm --filter @shipkit/worker build`
Expected: exit 0

**Step 4: Commit**
```bash
git add vercel.json apps/worker/railway.toml
git commit -m "feat(deploy): add vercel.json and railway.toml deployment configs"
```

---

## Task 4: Worker hardening — CORS + .env.example

**Files:**
- Modify: `apps/worker/src/index.ts`
- Create: `apps/worker/.env.example`

**Step 1: Restrict CORS in `apps/worker/src/index.ts`**

Replace:
```typescript
app.use(cors());
```
With:
```typescript
const allowedOrigin = process.env['WEB_ORIGIN'] ?? (process.env['NODE_ENV'] === 'production' ? undefined : '*');
app.use(cors({ origin: allowedOrigin }));
```

**Step 2: Create `apps/worker/.env.example`**

```bash
# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Upstash Redis (binary protocol URL, NOT REST)
UPSTASH_REDIS_URL=rediss://...

# Supabase
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Web app origin for CORS (set to your Vercel URL in production)
WEB_ORIGIN=http://localhost:3000

# Server port
PORT=4000
```

**Step 3: Run worker tests to verify CORS change doesn't break anything**

Run: `pnpm --filter @shipkit/worker test`
Expected: all tests pass

**Step 4: Commit**
```bash
git add apps/worker/src/index.ts apps/worker/.env.example
git commit -m "fix(worker): restrict CORS to WEB_ORIGIN env var, add .env.example"
```

---

## Task 5: Web env — fix .env.local.example + Stripe graceful 503

**Files:**
- Modify: `apps/web/.env.local.example`

The Stripe checkout route already returns a clean 503 when `STRIPE_SECRET_KEY` is missing (line 42-44 of `checkout/route.ts`) and 503 when a price ID is missing (line 74). No code change needed there.

**Step 1: Rewrite `apps/web/.env.local.example`**

Replace the stale Clerk-era file with:
```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# App URL (set to your Vercel subdomain URL in production)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Worker (set to your Railway URL in production)
NEXT_PUBLIC_WORKER_URL=http://localhost:4000
SHIPKIT_WORKER_URL=http://localhost:4000

# Stripe (optional — checkout returns 503 if not set)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_ONE_TIME=price_...
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_PRO_ANNUAL=price_...
STRIPE_PRICE_TEAM_MONTHLY=price_...
STRIPE_PRICE_TEAM_ANNUAL=price_...
```

**Step 2: Commit**
```bash
git add apps/web/.env.local.example
git commit -m "chore(web): update .env.local.example — remove Clerk, add APP_URL and Stripe vars"
```

---

## Task 6: CLI package.json — npm publish readiness

**Files:**
- Modify: `apps/cli/package.json`

**Step 1: Add `publishConfig`, `files`, and `prepublishOnly`**

Add to `apps/cli/package.json`:
```json
{
  "publishConfig": {
    "access": "public"
  },
  "files": [
    "dist",
    "README.md"
  ],
  "scripts": {
    "prepublishOnly": "pnpm build && pnpm test"
  }
}
```
(Merge with existing `scripts` block — don't replace it.)

**Step 2: Verify CLI builds**

Run: `pnpm --filter shipkit build`
Expected: exit 0, `dist/` populated

**Step 3: Commit**
```bash
git add apps/cli/package.json
git commit -m "chore(cli): add publishConfig, files, prepublishOnly for npm publish"
```

---

## Task 7: Full build + test verification

**Step 1: Full monorepo build**

Run: `pnpm build`
Expected: all packages build clean, exit 0

**Step 2: Full test suite**

Run: `pnpm test`
Expected: all tests pass

**Step 3: Push to GitHub**
```bash
git push origin main
```

---

## Section 2: Manual Deploy Steps (guided — requires your accounts)

### Step A: Create Vercel account + deploy web

1. Go to vercel.com → sign up / log in
2. "Add New Project" → import your GitHub repo
3. Set **Root Directory** to `apps/web`
4. Framework preset: **Next.js** (auto-detected)
5. Add environment variables (from `apps/web/.env.local.example`):
   - `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — your Supabase service role key
   - `SHIPKIT_WORKER_URL` — leave blank for now (fill after Railway deploy)
   - `NEXT_PUBLIC_WORKER_URL` — leave blank for now
6. Deploy → note your Vercel URL (e.g. `shipkit-xyz.vercel.app`)
7. Come back and set `NEXT_PUBLIC_APP_URL` = `https://shipkit-xyz.vercel.app` in Vercel env vars → redeploy

### Step B: Create Railway account + deploy worker

1. Go to railway.app → sign up / log in
2. "New Project" → "Deploy from GitHub repo"
3. Select your repo, set **Root Directory** to `apps/worker`
4. Add environment variables (from `apps/worker/.env.example`):
   - `ANTHROPIC_API_KEY`
   - `UPSTASH_REDIS_URL`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `WEB_ORIGIN` = `https://shipkit-xyz.vercel.app` (your Vercel URL)
   - `PORT` = `4000`
5. Deploy → note Railway URL (e.g. `shipkit-worker.up.railway.app`)

### Step C: Wire web → worker

1. Back in Vercel → Settings → Environment Variables
2. Set `NEXT_PUBLIC_WORKER_URL` = `https://shipkit-worker.up.railway.app`
3. Set `SHIPKIT_WORKER_URL` = `https://shipkit-worker.up.railway.app`
4. Redeploy web

### Step D: Apply Supabase migrations

Run locally (requires Supabase CLI):
```bash
supabase link --project-ref szredltuafhfwazufreb
supabase db push
```
Expected: migrations 001, 002, 003 all applied.

### Step E: Configure OAuth redirect URL

1. Go to Supabase dashboard → Authentication → URL Configuration
2. Add to **Redirect URLs**: `https://shipkit-xyz.vercel.app/auth/callback`
3. Set **Site URL** to `https://shipkit-xyz.vercel.app`
4. Save

### Step F: Smoke test

1. Visit `https://shipkit-xyz.vercel.app`
2. Click "Sign in with GitHub" — should complete OAuth and land on `/dashboard`
3. Submit a small public GitHub repo URL — should navigate to progress page and poll
4. `/pricing` page should load (checkout buttons return "Billing not configured" — expected until Stripe is set up)
