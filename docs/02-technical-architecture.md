+-----------------------------------------------------------------------+
| **SHIPKIT**                                                           |
|                                                                       |
| Technical Architecture                                                |
|                                                                       |
| Full System \| Data Models \| API Design \| Infra \| Cost Model       |
+-----------------------------------------------------------------------+

*Version 1.0 \| April 2026 \| Hybrid execution model \| LLM patches (review-before-apply)*

+-----------------------------------------------------------------------+
| **01 Architecture Overview**                                          |
|                                                                       |
| The hybrid model, execution boundaries, and data flow                 |
+-----------------------------------------------------------------------+

**Hybrid Execution Model**

Static analysis runs on the user\'s machine via the CLI (zero latency, zero upload, free-tier gate). The resulting scan payload --- code snippets and metadata, never full file contents --- is sent to ShipKit\'s server for LLM review and fix generation. The API key enforces the paywall at the server boundary.

+-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| **WHY HYBRID**                                                                                                                                                                                                                                                                                                                      |
|                                                                                                                                                                                                                                                                                                                                     |
| Local static analysis catches 75-80% of issues at zero cost to us. Only the hard stuff (auth pattern analysis, deployment config semantics, error handling quality) needs the LLM. Sending snippets not full files keeps payload small, reduces LLM tokens, and avoids users having to trust us with their entire codebase upfront. |
+-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+

**Full Data Flow**

+-------------------------------------------------------------------------------+
| USER MACHINE SHIPKIT SERVER EXTERNAL                                          |
|                                                                               |
| ───────────────────────────────── ───────────────────────────── ──────────    |
|                                                                               |
| shipkit scan \<repo-url\>                                                     |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[1\] Repo Ingestion                                                          |
|                                                                               |
| simple-git clone (temp dir)                                                   |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[2\] Framework Detection                                                     |
|                                                                               |
| package.json + file heuristics                                                |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[3\] Static Analysis Engine                                                  |
|                                                                               |
| ├─ Secret Scanner (regex+entropy)                                             |
|                                                                               |
| ├─ AST Analyzer (TS/JS)                                                       |
|                                                                               |
| ├─ Config Checker                                                             |
|                                                                               |
| ├─ Dep Auditor (npm audit)                                                    |
|                                                                               |
| └─ Hallucinated Pkg Detector ──────────────────────────────────► npm registry |
|                                                                               |
| │ API                                                                         |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[4\] Build Scan Payload                                                      |
|                                                                               |
| (snippets + metadata, no full                                                 |
|                                                                               |
| files sent)                                                                   |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[5\] POST /api/v1/scan/analyze ───► \[6\] Auth + Rate Limit Check            |
|                                                                               |
| { Authorization: Bearer \<key\> } │                                           |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[7\] Job Queue (Bull/Redis)                                                  |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[8\] LLM Analysis Worker                                                     |
|                                                                               |
| ├─ Auth pattern check ──────────► Claude API                                  |
|                                                                               |
| ├─ Deployment config review ────► Claude API                                  |
|                                                                               |
| ├─ Error handling assessment ───► Claude API                                  |
|                                                                               |
| └─ Fix generation ───────────────► Claude API                                 |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[9\] Score Computation                                                       |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[10\] Persist to Supabase                                                    |
|                                                                               |
| │                                                                             |
|                                                                               |
| ▼                                                                             |
|                                                                               |
| \[11\] Render Report ◄────────────── Return ScanResult JSON                   |
|                                                                               |
| terminal / HTML / JSON                                                        |
+-------------------------------------------------------------------------------+

**Execution Boundaries Summary**

  -------------------------- ---------------- ------------- -------------------------- ---------------------------------------
  **Layer**                  **Runs On**      **Cost**      **Paywall Gate**           **Tech**

  Repo Ingestion             Local (CLI)      \$0           No                         simple-git, Node.js

  Framework Detection        Local (CLI)      \$0           No                         Custom heuristics

  Static Analysis            Local (CLI)      \$0           No (free tier gets this)   Semgrep, custom AST, TruffleHog rules

  Hallucinated Pkg Check     Local → npm      \~\$0         No                         npm registry API (GET /package)

  Dep Audit                  Local (CLI)      \$0           No                         npm audit \--json

  LLM Auth Analysis          Server           \$0.05-0.15   YES --- API key required   Claude Sonnet, structured output

  LLM Deployment Review      Server           \$0.05-0.10   YES                        Claude Sonnet

  LLM Error Handling Check   Server           \$0.03-0.08   YES                        Claude Haiku (simpler task)

  Fix Generation             Server           \$0.10-0.50   YES --- paid plans only    Claude Sonnet, diff format

  Report Rendering           Local + Server   \~\$0         No                         Custom HTML/JSON generator

  Report Storage             Server           \~\$0.001     No                         Supabase Storage
  -------------------------- ---------------- ------------- -------------------------- ---------------------------------------

+-----------------------------------------------------------------------+
| **02 Monorepo Structure**                                             |
|                                                                       |
| Turborepo + pnpm workspace --- build once, share everywhere           |
+-----------------------------------------------------------------------+

**Repository Layout**

+-----------------------------------------------------------------------+
| shipkit/ \# Turborepo monorepo root                                   |
|                                                                       |
| ├── apps/                                                             |
|                                                                       |
| │ ├── web/ \# Next.js 14 web app (Vercel)                             |
|                                                                       |
| │ │ ├── app/                                                          |
|                                                                       |
| │ │ │ ├── (auth)/ \# Login, signup, OAuth callback                    |
|                                                                       |
| │ │ │ ├── dashboard/ \# Scan history, reports                         |
|                                                                       |
| │ │ │ ├── scan/\[id\]/ \# Individual scan report view                 |
|                                                                       |
| │ │ │ └── api/                                                        |
|                                                                       |
| │ │ │ ├── auth/ \# Clerk webhooks                                     |
|                                                                       |
| │ │ │ └── billing/ \# Stripe webhooks                                 |
|                                                                       |
| │ │ ├── components/                                                   |
|                                                                       |
| │ │ └── package.json                                                  |
|                                                                       |
| │ │                                                                   |
|                                                                       |
| │ ├── worker/ \# Express.js analysis worker (Railway)                 |
|                                                                       |
| │ │ ├── src/                                                          |
|                                                                       |
| │ │ │ ├── routes/                                                     |
|                                                                       |
| │ │ │ │ ├── scan.ts \# POST /api/v1/scan/analyze                      |
|                                                                       |
| │ │ │ │ └── health.ts \# GET /health                                  |
|                                                                       |
| │ │ │ ├── jobs/                                                       |
|                                                                       |
| │ │ │ │ ├── analyze.ts \# Bull job processor                          |
|                                                                       |
| │ │ │ │ └── queue.ts \# Queue setup                                   |
|                                                                       |
| │ │ │ ├── llm/                                                        |
|                                                                       |
| │ │ │ │ ├── auth.ts \# Auth analysis prompts                          |
|                                                                       |
| │ │ │ │ ├── deployment.ts \# Deployment config prompts                |
|                                                                       |
| │ │ │ │ ├── errors.ts \# Error handling prompts                       |
|                                                                       |
| │ │ │ │ └── fix.ts \# Fix generation prompts                          |
|                                                                       |
| │ │ │ └── index.ts                                                    |
|                                                                       |
| │ │ └── package.json                                                  |
|                                                                       |
| │ │                                                                   |
|                                                                       |
| │ └── cli/ \# npm package: shipkit                                    |
|                                                                       |
| │ ├── src/                                                            |
|                                                                       |
| │ │ ├── commands/                                                     |
|                                                                       |
| │ │ │ ├── scan.ts \# shipkit scan \<url\>                             |
|                                                                       |
| │ │ │ └── auth.ts \# shipkit login                                    |
|                                                                       |
| │ │ ├── ingestion/                                                    |
|                                                                       |
| │ │ │ ├── clone.ts \# Repo cloning                                    |
|                                                                       |
| │ │ │ └── detect.ts \# Framework detection                            |
|                                                                       |
| │ │ ├── output/                                                       |
|                                                                       |
| │ │ │ ├── terminal.ts \# Rich terminal output                         |
|                                                                       |
| │ │ │ └── html.ts \# HTML report                                      |
|                                                                       |
| │ │ └── index.ts \# CLI entry point (commander.js)                    |
|                                                                       |
| │ └── package.json                                                    |
|                                                                       |
| │                                                                     |
|                                                                       |
| ├── packages/                                                         |
|                                                                       |
| │ ├── analyzer/ \# Shared static analysis engine                      |
|                                                                       |
| │ │ ├── src/                                                          |
|                                                                       |
| │ │ │ ├── secrets/                                                    |
|                                                                       |
| │ │ │ │ ├── patterns.ts \# Regex patterns (120+ rules)                |
|                                                                       |
| │ │ │ │ └── entropy.ts \# Shannon entropy check                       |
|                                                                       |
| │ │ │ ├── ast/                                                        |
|                                                                       |
| │ │ │ │ ├── parser.ts \# \@typescript-eslint/typescript-estree        |
|                                                                       |
| │ │ │ │ ├── rules/                                                    |
|                                                                       |
| │ │ │ │ │ ├── auth.ts \# Missing auth on routes                       |
|                                                                       |
| │ │ │ │ │ ├── errors.ts \# Unhandled rejections                       |
|                                                                       |
| │ │ │ │ │ └── sql.ts \# Raw SQL patterns                              |
|                                                                       |
| │ │ │ │ └── visitor.ts \# AST traversal helpers                       |
|                                                                       |
| │ │ │ ├── config/                                                     |
|                                                                       |
| │ │ │ │ ├── env.ts \# .env / .env.example checks                      |
|                                                                       |
| │ │ │ │ ├── docker.ts \# Dockerfile validation                        |
|                                                                       |
| │ │ │ │ └── vercel.ts \# vercel.json validation                       |
|                                                                       |
| │ │ │ ├── deps/                                                       |
|                                                                       |
| │ │ │ │ ├── audit.ts \# npm audit wrapper                             |
|                                                                       |
| │ │ │ │ └── hallucinated.ts \# npm registry check                     |
|                                                                       |
| │ │ │ └── index.ts \# runStaticAnalysis(repoPath) → StaticResult      |
|                                                                       |
| │ │ └── package.json                                                  |
|                                                                       |
| │ │                                                                   |
|                                                                       |
| │ ├── types/ \# Shared TypeScript types (ScanPayload, Issue, Fix\...) |
|                                                                       |
| │ └── report/ \# Score computation + report rendering                 |
|                                                                       |
| │                                                                     |
|                                                                       |
| ├── semgrep/ \# Custom Semgrep YAML rules                             |
|                                                                       |
| │ ├── secrets.yml                                                     |
|                                                                       |
| │ ├── nextjs-auth.yml                                                 |
|                                                                       |
| │ ├── react-errors.yml                                                |
|                                                                       |
| │ └── sql-injection.yml                                               |
|                                                                       |
| │                                                                     |
|                                                                       |
| ├── turbo.json                                                        |
|                                                                       |
| ├── pnpm-workspace.yaml                                               |
|                                                                       |
| └── package.json                                                      |
+-----------------------------------------------------------------------+

**Turborepo Pipeline**

+-----------------------------------------------------------------------+
| // turbo.json                                                         |
|                                                                       |
| {                                                                     |
|                                                                       |
| \"pipeline\": {                                                       |
|                                                                       |
| \"build\": {                                                          |
|                                                                       |
| \"dependsOn\": \[\"\^build\"\],                                       |
|                                                                       |
| \"outputs\": \[\"dist/\*\*\", \".next/\*\*\"\]                        |
|                                                                       |
| },                                                                    |
|                                                                       |
| \"lint\": { \"dependsOn\": \[\"\^build\"\] },                         |
|                                                                       |
| \"test\": { \"dependsOn\": \[\"\^build\"\] },                         |
|                                                                       |
| \"dev\": { \"cache\": false, \"persistent\": true }                   |
|                                                                       |
| }                                                                     |
|                                                                       |
| }                                                                     |
+-----------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **03 Repo Ingestion & Framework Detection**                           |
|                                                                       |
| Cloning, shallow fetching, and identifying the stack                  |
+-----------------------------------------------------------------------+

**Repo Ingestion**

The CLI clones the target repo into a temp directory using simple-git. Shallow clone (depth=1) keeps it fast --- we only need the latest commit. Private repos use a GitHub OAuth token stored in \~/.shipkit/config.json after shipkit login.

+------------------------------------------------------------------------------------------------------+
| // packages/analyzer/src/ingestion/clone.ts                                                          |
|                                                                                                      |
| import simpleGit from \'simple-git\';                                                                |
|                                                                                                      |
| import \* as os from \'os\';                                                                         |
|                                                                                                      |
| import \* as path from \'path\';                                                                     |
|                                                                                                      |
| import \* as fs from \'fs\';                                                                         |
|                                                                                                      |
| export async function cloneRepo(repoUrl: string, token?: string): Promise\<string\> {                |
|                                                                                                      |
| const repoId = Buffer.from(repoUrl).toString(\'base64url\').slice(0, 16);                            |
|                                                                                                      |
| const tmpDir = path.join(os.tmpdir(), \'shipkit-\${repoId}\');                                       |
|                                                                                                      |
| // Clean previous scan if exists                                                                     |
|                                                                                                      |
| if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true });                                   |
|                                                                                                      |
| fs.mkdirSync(tmpDir, { recursive: true });                                                           |
|                                                                                                      |
| const git = simpleGit();                                                                             |
|                                                                                                      |
| const cloneUrl = token                                                                               |
|                                                                                                      |
| ? repoUrl.replace(\'https://\', \'https://x-access-token:\${token}@\')                               |
|                                                                                                      |
| : repoUrl;                                                                                           |
|                                                                                                      |
| await git.clone(cloneUrl, tmpDir, \[\'\--depth=1\', \'\--single-branch\'\]);                         |
|                                                                                                      |
| // Cleanup .git to save space (we don\'t need history)                                               |
|                                                                                                      |
| fs.rmSync(path.join(tmpDir, \'.git\'), { recursive: true });                                         |
|                                                                                                      |
| return tmpDir;                                                                                       |
|                                                                                                      |
| }                                                                                                    |
|                                                                                                      |
| export function buildFileTree(repoPath: string): string\[\] {                                        |
|                                                                                                      |
| // Walk directory, return relative paths                                                             |
|                                                                                                      |
| // Excludes: node_modules, .git, dist, .next, build                                                  |
|                                                                                                      |
| const EXCLUDE = new Set(\[\'node_modules\', \'.git\', \'dist\', \'.next\', \'build\', \'.turbo\'\]); |
|                                                                                                      |
| const files: string\[\] = \[\];                                                                      |
|                                                                                                      |
| function walk(dir: string) {                                                                         |
|                                                                                                      |
| for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {                                  |
|                                                                                                      |
| if (EXCLUDE.has(entry.name)) continue;                                                               |
|                                                                                                      |
| const full = path.join(dir, entry.name);                                                             |
|                                                                                                      |
| if (entry.isDirectory()) walk(full);                                                                 |
|                                                                                                      |
| else files.push(path.relative(repoPath, full));                                                      |
|                                                                                                      |
| }                                                                                                    |
|                                                                                                      |
| }                                                                                                    |
|                                                                                                      |
| walk(repoPath);                                                                                      |
|                                                                                                      |
| return files;                                                                                        |
|                                                                                                      |
| }                                                                                                    |
+------------------------------------------------------------------------------------------------------+

**Framework Detection**

Read package.json + file tree heuristics. Returns a FrameworkType used to select the correct rule set downstream.

+----------------------------------------------------------------------------------+
| // packages/analyzer/src/ingestion/detect.ts                                     |
|                                                                                  |
| export type FrameworkType = \'nextjs-app\' \| \'nextjs-pages\' \| \'react-vite\' |
|                                                                                  |
| \| \'express\' \| \'sveltekit\' \| \'unknown\';                                  |
|                                                                                  |
| export function detectFramework(repoPath: string): FrameworkType {               |
|                                                                                  |
| const pkgPath = path.join(repoPath, \'package.json\');                           |
|                                                                                  |
| if (!fs.existsSync(pkgPath)) return \'unknown\';                                 |
|                                                                                  |
| const pkg = JSON.parse(fs.readFileSync(pkgPath, \'utf8\'));                      |
|                                                                                  |
| const deps = { \...pkg.dependencies, \...pkg.devDependencies };                  |
|                                                                                  |
| if (deps\[\'next\'\]) {                                                          |
|                                                                                  |
| // Distinguish App Router vs Pages Router                                        |
|                                                                                  |
| const hasAppDir = fs.existsSync(path.join(repoPath, \'app\', \'layout.tsx\'))    |
|                                                                                  |
| \|\| fs.existsSync(path.join(repoPath, \'src\', \'app\', \'layout.tsx\'));       |
|                                                                                  |
| return hasAppDir ? \'nextjs-app\' : \'nextjs-pages\';                            |
|                                                                                  |
| }                                                                                |
|                                                                                  |
| if (deps\[\'vite\'\] && deps\[\'react\'\]) return \'react-vite\';                |
|                                                                                  |
| if (deps\[\'express\'\]) return \'express\';                                     |
|                                                                                  |
| if (deps\[\'@sveltejs/kit\'\]) return \'sveltekit\';                             |
|                                                                                  |
| return \'unknown\';                                                              |
|                                                                                  |
| }                                                                                |
+----------------------------------------------------------------------------------+

+--------------------------------------------------------------------------------------+
| **04 Static Analysis Engine**                                                        |
|                                                                                      |
| Secret scanning, AST analysis, config checks, dep audit --- all local, zero LLM cost |
+--------------------------------------------------------------------------------------+

**Layer Architecture**

Five sub-analyzers run in parallel. Each returns a StaticFinding\[\]. Results are merged, deduplicated, and ranked by severity before building the scan payload.

  ------------------------ ------------------------------------------ --------------------------------------------------------------------------- --------------------------
  **Sub-Analyzer**         **Method**                                 **Finds**                                                                   **Approx. Issues Found**

  Secret Scanner           Regex (120+ patterns) + Shannon entropy    API keys, tokens, passwords, connection strings in code/git history         30-40% of total

  AST Analyzer             typescript-estree + custom visitor rules   Missing auth, unhandled promises, raw SQL, unsafe evals                     25-30% of total

  Config Checker           File existence + schema validation         Missing .env.example, bad Dockerfile, missing vercel.json, localhost URLs   15-20% of total

  Dep Auditor              npm audit \--json subprocess               Known CVEs, missing lockfile                                                5-10% of total

  Hallucinated Pkg Check   npm registry GET /package per dependency   Packages that don\'t exist --- hallucinated by AI coding tools              5-10% of total
  ------------------------ ------------------------------------------ --------------------------------------------------------------------------- --------------------------

**4.1 Secret Scanner**

+-------------------------------------------------------------------------------------------------------+
| // packages/analyzer/src/secrets/patterns.ts                                                          |
|                                                                                                       |
| export interface SecretPattern {                                                                      |
|                                                                                                       |
| id: string;                                                                                           |
|                                                                                                       |
| name: string;                                                                                         |
|                                                                                                       |
| regex: RegExp;                                                                                        |
|                                                                                                       |
| confidence: \'high\' \| \'medium\'; // high = no false pos expected                                   |
|                                                                                                       |
| }                                                                                                     |
|                                                                                                       |
| export const SECRET_PATTERNS: SecretPattern\[\] = \                                                  |
|                                                                                                       |
| // High confidence --- specific key formats                                                           |
|                                                                                                       |
| { id: \'openai-key\', name: \'OpenAI API Key\',                                                       |
|                                                                                                       |
| regex: /sk-\[a-zA-Z0-9\/, confidence: \'high\' },                                                |
|                                                                                                       |
| { id: \'stripe-secret\', name: \'Stripe Secret Key\',                                                 |
|                                                                                                       |
| regex: /sk\_(?:live\|test)\_\a-zA-Z0-9\/,confidence: \'high\' },                               |
|                                                                                                       |
| { id: \'stripe-pub\', name: \'Stripe Publishable Key (server-side)\',                                 |
|                                                                                                       |
| regex: /pk_live\_\a-zA-Z0-9\/, confidence: \'high\' },                                         |
|                                                                                                       |
| { id: \'gh-token\', name: \'GitHub Token\',                                                           |
|                                                                                                       |
| regex: /gh\[pousr\]\_\A-Za-z0-9\/, confidence: \'high\' },                                      |
|                                                                                                       |
| { id: \'aws-key\', name: \'AWS Access Key\',                                                          |
|                                                                                                       |
| regex: /AKIA\0-9A-Z\/, confidence: \'high\' },                                                  |
|                                                                                                       |
| { id: \'supabase-key\', name: \'Supabase Service Role Key\',                                          |
|                                                                                                       |
| regex: /eyJ\a-zA-Z0-9\_-\/, confidence: \'medium\' },                                         |
|                                                                                                       |
| // Medium confidence --- generic patterns with context check                                          |
|                                                                                                       |
| { id: \'generic-secret\', name: \'Hardcoded Secret\',                                                 |
|                                                                                                       |
| regex: /(?:password\|secret\|token\|api_key\|apikey)\\s\*\[:=\]\\s\*\[\'\"\]\\^\'\"\\[\'\"\]/i, |
|                                                                                                       |
| confidence: \'medium\' },                                                                             |
|                                                                                                       |
| // \... 110+ more patterns                                                                            |
|                                                                                                       |
| \];                                                                                                   |
|                                                                                                       |
| // Shannon entropy check: flag high-entropy strings even without keyword match                        |
|                                                                                                       |
| // Catches secrets like: const X = \'aB3xK9mP2wQ7nR1tY6\...\'                                         |
|                                                                                                       |
| export function shannonEntropy(str: string): number {                                                 |
|                                                                                                       |
| const freq: Record\<string, number\> = {};                                                            |
|                                                                                                       |
| for (const c of str) freq\[c\] = (freq\[c\] \|\| 0) + 1;                                              |
|                                                                                                       |
| return Object.values(freq).reduce((sum, f) =\> {                                                      |
|                                                                                                       |
| const p = f / str.length;                                                                             |
|                                                                                                       |
| return sum - p \* Math.log2(p);                                                                       |
|                                                                                                       |
| }, 0);                                                                                                |
|                                                                                                       |
| }                                                                                                     |
|                                                                                                       |
| // Flag strings with entropy \> 4.5 and length \> 20 inside assignments                               |
|                                                                                                       |
| // True positive rate \~70% --- these become \'medium\' confidence findings                           |
+-------------------------------------------------------------------------------------------------------+

**4.2 AST Analyzer --- Key Rules**

Uses \@typescript-eslint/typescript-estree to parse .ts/.tsx/.js/.jsx files into ASTs. Custom visitor functions walk the tree and flag patterns.

**Rule: Missing Auth on Next.js App Router Route Handlers**

+-----------------------------------------------------------------------------------------+
| // packages/analyzer/src/ast/rules/auth.ts                                              |
|                                                                                         |
| import { parse } from \'@typescript-eslint/typescript-estree\';                         |
|                                                                                         |
| // Detects route files (app/\*\*/route.ts) that export GET/POST/etc.                    |
|                                                                                         |
| // without calling auth() / getServerSession() / requireAuth() etc.                     |
|                                                                                         |
| const AUTH_CALL_PATTERNS = \[                                                           |
|                                                                                         |
| \'getServerSession\', \'auth\', \'requireAuth\', \'verifyToken\',                       |
|                                                                                         |
| \'currentUser\', \'getUser\', \'validateSession\',                                      |
|                                                                                         |
| \'withAuth\', \'protectedRoute\', \'checkAuth\'                                         |
|                                                                                         |
| \];                                                                                     |
|                                                                                         |
| export function checkMissingAuth(filePath: string, source: string): StaticFinding\[\] { |
|                                                                                         |
| if (!filePath.includes(\'/route.\')) return \[\];                                       |
|                                                                                         |
| const ast = parse(source, { jsx: true, loc: true });                                    |
|                                                                                         |
| const findings: StaticFinding\[\] = \[\];                                               |
|                                                                                         |
| // Find all exported async functions (route handlers)                                   |
|                                                                                         |
| for (const node of ast.body) {                                                          |
|                                                                                         |
| if (node.type !== \'ExportNamedDeclaration\') continue;                                 |
|                                                                                         |
| const fn = node.declaration;                                                            |
|                                                                                         |
| if (!fn \|\| fn.type !== \'FunctionDeclaration\') continue;                             |
|                                                                                         |
| const fnName = fn.id?.name ?? \'\';                                                     |
|                                                                                         |
| if (\![\'GET\',\'POST\',\'PUT\',\'PATCH\',\'DELETE\'\].includes(fnName)) continue;      |
|                                                                                         |
| // Walk function body --- does it call any auth pattern?                                |
|                                                                                         |
| const hasAuth = containsCallTo(fn.body, AUTH_CALL_PATTERNS);                            |
|                                                                                         |
| if (!hasAuth) {                                                                         |
|                                                                                         |
| findings.push({                                                                         |
|                                                                                         |
| ruleId: \'missing-route-auth\',                                                         |
|                                                                                         |
| severity: \'high\',                                                                     |
|                                                                                         |
| category: \'auth\',                                                                     |
|                                                                                         |
| file: filePath,                                                                         |
|                                                                                         |
| line: fn.loc.start.line,                                                                |
|                                                                                         |
| message: \'Route handler \${fnName} in \${filePath} has no auth check\',                |
|                                                                                         |
| source: \'static\',                                                                     |
|                                                                                         |
| // Extract snippet for LLM payload                                                      |
|                                                                                         |
| snippet: source.slice(fn.range\[0\], fn.range\[1\]).slice(0, 800),                      |
|                                                                                         |
| });                                                                                     |
|                                                                                         |
| }                                                                                       |
|                                                                                         |
| }                                                                                       |
|                                                                                         |
| return findings;                                                                        |
|                                                                                         |
| }                                                                                       |
+-----------------------------------------------------------------------------------------+

**Rule: Unhandled Promise Rejections**

+-------------------------------------------------------------------------------------------------+
| // Detects: fetch(\...).then(\...) without .catch()                                             |
|                                                                                                 |
| // Detects: async functions with await but no try/catch                                         |
|                                                                                                 |
| export function checkUnhandledRejections(filePath: string, source: string): StaticFinding\[\] { |
|                                                                                                 |
| const ast = parse(source, { jsx: true, loc: true });                                            |
|                                                                                                 |
| const findings: StaticFinding\[\] = \[\];                                                       |
|                                                                                                 |
| walkAST(ast, (node) =\> {                                                                       |
|                                                                                                 |
| // Pattern 1: promise.then() without .catch()                                                   |
|                                                                                                 |
| if (node.type === \'CallExpression\') {                                                         |
|                                                                                                 |
| const callee = node.callee;                                                                     |
|                                                                                                 |
| if (callee.type === \'MemberExpression\' &&                                                     |
|                                                                                                 |
| callee.property.name === \'then\' &&                                                            |
|                                                                                                 |
| !hasTrailingCatch(node)) {                                                                      |
|                                                                                                 |
| findings.push({ ruleId: \'unhandled-promise\', severity: \'medium\', \... });                   |
|                                                                                                 |
| }                                                                                               |
|                                                                                                 |
| }                                                                                               |
|                                                                                                 |
| // Pattern 2: async function with await but no enclosing try-catch                              |
|                                                                                                 |
| if (node.type === \'AwaitExpression\' && !isInsideTryCatch(node)) {                             |
|                                                                                                 |
| findings.push({ ruleId: \'unguarded-await\', severity: \'medium\', \... });                     |
|                                                                                                 |
| }                                                                                               |
|                                                                                                 |
| });                                                                                             |
|                                                                                                 |
| return findings;                                                                                |
|                                                                                                 |
| }                                                                                               |
+-------------------------------------------------------------------------------------------------+

**Rule: Hallucinated Package Detection**

+--------------------------------------------------------------------------------------------------------------------------+
| // packages/analyzer/src/deps/hallucinated.ts                                                                            |
|                                                                                                                          |
| // AI coding tools occasionally invent npm package names that don\'t exist.                                              |
|                                                                                                                          |
| // Check every dependency against the npm registry.                                                                      |
|                                                                                                                          |
| export async function checkHallucinatedPackages(                                                                         |
|                                                                                                                          |
| packageJson: Record\<string, unknown\>                                                                                   |
|                                                                                                                          |
| ): Promise\<StaticFinding\[\]\> {                                                                                        |
|                                                                                                                          |
| const allDeps = {                                                                                                        |
|                                                                                                                          |
| \...packageJson.dependencies as Record\<string,string\>,                                                                 |
|                                                                                                                          |
| \...packageJson.devDependencies as Record\<string,string\>                                                               |
|                                                                                                                          |
| };                                                                                                                       |
|                                                                                                                          |
| const findings: StaticFinding\[\] = \[\];                                                                                |
|                                                                                                                          |
| // Batch requests: 10 concurrent max                                                                                     |
|                                                                                                                          |
| const batches = chunk(Object.keys(allDeps), 10);                                                                         |
|                                                                                                                          |
| for (const batch of batches) {                                                                                           |
|                                                                                                                          |
| await Promise.all(batch.map(async (pkg) =\> {                                                                            |
|                                                                                                                          |
| try {                                                                                                                    |
|                                                                                                                          |
| const res = await fetch(\'https://registry.npmjs.org/\${pkg}/latest\',                                                   |
|                                                                                                                          |
| { signal: AbortSignal.timeout(3000) });                                                                                  |
|                                                                                                                          |
| if (res.status === 404) {                                                                                                |
|                                                                                                                          |
| findings.push({                                                                                                          |
|                                                                                                                          |
| ruleId: \'hallucinated-package\',                                                                                        |
|                                                                                                                          |
| severity: \'critical\',                                                                                                  |
|                                                                                                                          |
| category: \'deps\',                                                                                                      |
|                                                                                                                          |
| message: \'Package \'\${pkg}\' does not exist on npm registry\',                                                         |
|                                                                                                                          |
| fix: \'Remove \'\${pkg}\' from package.json. If you need this functionality, search npm for the correct package name.\', |
|                                                                                                                          |
| });                                                                                                                      |
|                                                                                                                          |
| }                                                                                                                        |
|                                                                                                                          |
| } catch { /\* timeout --- skip, not a finding \*/ }                                                                      |
|                                                                                                                          |
| }));                                                                                                                     |
|                                                                                                                          |
| }                                                                                                                        |
|                                                                                                                          |
| return findings;                                                                                                         |
|                                                                                                                          |
| }                                                                                                                        |
+--------------------------------------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **05 Scan Payload Schema**                                            |
|                                                                       |
| What the CLI sends to the server --- snippets, not full files         |
+-----------------------------------------------------------------------+

**Design Principles**

-   Never send full file contents --- only relevant code snippets (max 800 chars each)

-   Payload size target: \< 50KB for a typical Next.js app

-   Include enough context for the LLM to make a decision, not enough to reconstruct the codebase

-   Static findings are included so the LLM doesn\'t re-detect them (avoid duplicate issues)

**TypeScript Schema**

+---------------------------------------------------------------------------------------------------------+
| // packages/types/src/payload.ts                                                                        |
|                                                                                                         |
| export type Severity = \'critical\' \| \'high\' \| \'medium\' \| \'low\';                               |
|                                                                                                         |
| export type Category = \'secrets\' \| \'auth\' \| \'errors\' \| \'config\'                              |
|                                                                                                         |
| \| \'deployment\' \| \'database\' \| \'deps\';                                                          |
|                                                                                                         |
| export type FrameworkType = \'nextjs-app\' \| \'nextjs-pages\' \| \'react-vite\'                        |
|                                                                                                         |
| \| \'express\' \| \'sveltekit\' \| \'unknown\';                                                         |
|                                                                                                         |
| export interface StaticFinding {                                                                        |
|                                                                                                         |
| ruleId: string;                                                                                         |
|                                                                                                         |
| severity: Severity;                                                                                     |
|                                                                                                         |
| category: Category;                                                                                     |
|                                                                                                         |
| file?: string;                                                                                          |
|                                                                                                         |
| line?: number;                                                                                          |
|                                                                                                         |
| message: string;                                                                                        |
|                                                                                                         |
| snippet?: string; // ≤800 chars of relevant code                                                        |
|                                                                                                         |
| source: \'static\';                                                                                     |
|                                                                                                         |
| }                                                                                                       |
|                                                                                                         |
| export interface CodeSnippet {                                                                          |
|                                                                                                         |
| file: string;                                                                                           |
|                                                                                                         |
| startLine: number;                                                                                      |
|                                                                                                         |
| code: string; // ≤800 chars                                                                             |
|                                                                                                         |
| purpose: \'route-handler\' \| \'middleware\' \| \'db-call\'                                             |
|                                                                                                         |
| \| \'error-boundary\' \| \'config\' \| \'env-access\';                                                  |
|                                                                                                         |
| }                                                                                                       |
|                                                                                                         |
| export interface ScanPayload {                                                                          |
|                                                                                                         |
| // Identity                                                                                             |
|                                                                                                         |
| scanId: string; // UUID, generated locally                                                              |
|                                                                                                         |
| apiKey: string; // User\'s ShipKit API key                                                              |
|                                                                                                         |
| repoUrl: string;                                                                                        |
|                                                                                                         |
| repoName: string;                                                                                       |
|                                                                                                         |
| // Framework context                                                                                    |
|                                                                                                         |
| framework: FrameworkType;                                                                               |
|                                                                                                         |
| authLibDetected: string \| null; // \'next-auth\', \'clerk\', \'lucia\', etc.                           |
|                                                                                                         |
| dbLibDetected: string \| null; // \'prisma\', \'drizzle\', \'pg\', etc.                                 |
|                                                                                                         |
| // Static results (already found)                                                                       |
|                                                                                                         |
| staticFindings: StaticFinding\[\];                                                                      |
|                                                                                                         |
| // Code snippets for LLM review                                                                         |
|                                                                                                         |
| routeSnippets: CodeSnippet\[\]; // API route handlers                                                   |
|                                                                                                         |
| configSnippets: CodeSnippet\[\]; // vercel.json, Dockerfile, etc.                                       |
|                                                                                                         |
| errorSnippets: CodeSnippet\[\]; // Error handling patterns                                              |
|                                                                                                         |
| // File tree summary (not full contents)                                                                |
|                                                                                                         |
| hasDockerfile: boolean;                                                                                 |
|                                                                                                         |
| hasEnvExample: boolean;                                                                                 |
|                                                                                                         |
| hasHealthCheck: boolean;                                                                                |
|                                                                                                         |
| hasGitignore: boolean;                                                                                  |
|                                                                                                         |
| routeCount: number;                                                                                     |
|                                                                                                         |
| packageJson: { name: string; scripts: Record\<string,string\>; dependencies: Record\<string,string\> }; |
|                                                                                                         |
| }                                                                                                       |
+---------------------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **06 Server API Design**                                              |
|                                                                       |
| REST endpoints, auth, rate limiting, job queue                        |
+-----------------------------------------------------------------------+

**Endpoint Overview**

  ------------ ------------------------- ---------- ------------------------------ ---------------------------------------------------------------------------------
  **Method**   **Path**                  **Auth**   **Rate Limit**                 **Description**

  POST         /api/v1/scan/analyze      API key    5 req/hr (free), 60/hr (pro)   Submit scan payload, get scanId back immediately, result via polling or webhook

  GET          /api/v1/scan/:id          API key    100 req/hr                     Poll scan status and retrieve result

  GET          /api/v1/scan/:id/report   API key    100 req/hr                     Get full report JSON

  POST         /api/v1/fix/generate      API key    10 req/hr (pro+)               Generate fix patches for specific issue IDs (paid tiers only)

  GET          /api/v1/user/me           API key    500 req/hr                     Get user info, plan, scan quota

  GET          /health                   None       None                           Railway health check
  ------------ ------------------------- ---------- ------------------------------ ---------------------------------------------------------------------------------

**POST /api/v1/scan/analyze --- Core Endpoint**

+-----------------------------------------------------------------------+
| // apps/worker/src/routes/scan.ts                                     |
|                                                                       |
| import { Router } from \'express\';                                   |
|                                                                       |
| import { z } from \'zod\';                                            |
|                                                                       |
| import { scanQueue } from \'../jobs/queue\';                          |
|                                                                       |
| import { verifyApiKey, checkQuota } from \'../auth/middleware\';      |
|                                                                       |
| import { rateLimit } from \'../middleware/rateLimit\';                |
|                                                                       |
| const router = Router();                                              |
|                                                                       |
| router.post(\'/analyze\',                                             |
|                                                                       |
| verifyApiKey, // Lookup user from API key in Supabase                 |
|                                                                       |
| checkQuota, // Reject if free tier exceeded (3 scans/month)           |
|                                                                       |
| rateLimit(\'analyze\'), // Upstash Redis rate limit                   |
|                                                                       |
| async (req, res) =\> {                                                |
|                                                                       |
| const payload = ScanPayloadSchema.parse(req.body); // zod validation  |
|                                                                       |
| // Create scan record immediately (status: \'queued\')                |
|                                                                       |
| const { data: scan } = await supabase                                 |
|                                                                       |
| .from(\'scans\')                                                      |
|                                                                       |
| .insert({                                                             |
|                                                                       |
| id: payload.scanId,                                                   |
|                                                                       |
| user_id: req.user.id,                                                 |
|                                                                       |
| repo_url: payload.repoUrl,                                            |
|                                                                       |
| framework: payload.framework,                                         |
|                                                                       |
| status: \'queued\',                                                   |
|                                                                       |
| })                                                                    |
|                                                                       |
| .select().single();                                                   |
|                                                                       |
| // Enqueue job --- don\'t await (long-running)                        |
|                                                                       |
| await scanQueue.add(\'analyze\', {                                    |
|                                                                       |
| payload,                                                              |
|                                                                       |
| userId: req.user.id,                                                  |
|                                                                       |
| plan: req.user.plan,                                                  |
|                                                                       |
| }, {                                                                  |
|                                                                       |
| attempts: 3,                                                          |
|                                                                       |
| backoff: { type: \'exponential\', delay: 2000 },                      |
|                                                                       |
| removeOnComplete: false, // Keep for 24h                              |
|                                                                       |
| });                                                                   |
|                                                                       |
| // Respond immediately --- client polls GET /scan/:id                 |
|                                                                       |
| res.status(202).json({                                                |
|                                                                       |
| scanId: payload.scanId,                                               |
|                                                                       |
| status: \'queued\',                                                   |
|                                                                       |
| pollUrl: \'/api/v1/scan/\${payload.scanId}\',                         |
|                                                                       |
| estimatedMs: 15000, // \~15s for typical repo                         |
|                                                                       |
| });                                                                   |
|                                                                       |
| }                                                                     |
|                                                                       |
| );                                                                    |
+-----------------------------------------------------------------------+

**API Key Auth Middleware**

+----------------------------------------------------------------------------+
| // apps/worker/src/auth/middleware.ts                                      |
|                                                                            |
| export const verifyApiKey = async (req, res, next) =\> {                   |
|                                                                            |
| const key = req.headers.authorization?.replace(\'Bearer \', \'\');         |
|                                                                            |
| if (!key) return res.status(401).json({ error: \'Missing API key\' });     |
|                                                                            |
| // Keys are stored hashed in Supabase                                      |
|                                                                            |
| const keyHash = crypto.createHash(\'sha256\').update(key).digest(\'hex\'); |
|                                                                            |
| const { data: user } = await supabase                                      |
|                                                                            |
| .from(\'users\')                                                           |
|                                                                            |
| .select(\'id, plan, scans_this_month\')                                    |
|                                                                            |
| .eq(\'api_key_hash\', keyHash)                                             |
|                                                                            |
| .single();                                                                 |
|                                                                            |
| if (!user) return res.status(401).json({ error: \'Invalid API key\' });    |
|                                                                            |
| req.user = user;                                                           |
|                                                                            |
| next();                                                                    |
|                                                                            |
| };                                                                         |
|                                                                            |
| const PLAN_QUOTAS = { free: 3, one_time: 1, pro: 9999, team: 9999 };       |
|                                                                            |
| export const checkQuota = (req, res, next) =\> {                           |
|                                                                            |
| const limit = PLAN_QUOTAS\[req.user.plan\] ?? 3;                           |
|                                                                            |
| if (req.user.scans_this_month \>= limit) {                                 |
|                                                                            |
| return res.status(429).json({                                              |
|                                                                            |
| error: \'Monthly scan limit reached\',                                     |
|                                                                            |
| upgradeUrl: \'https://shipkit.dev/pricing\',                               |
|                                                                            |
| });                                                                        |
|                                                                            |
| }                                                                          |
|                                                                            |
| next();                                                                    |
|                                                                            |
| };                                                                         |
+----------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **07 LLM Analysis Layer**                                             |
|                                                                       |
| Prompt design, structured output, token budgets, model routing        |
+-----------------------------------------------------------------------+

**LLM Strategy**

Three separate Claude API calls, each targeting a distinct category. Structured output mode (JSON) on every call --- no free-form text parsing. Models routed by task complexity: Haiku for pattern-matching tasks, Sonnet for semantic analysis and fix generation.

  ----------------- ------------------------------------------------------- ------------------- ------------------- -------------------- --------------
  **Call**          **Task**                                                **Model**           **Avg Tokens In**   **Avg Tokens Out**   **Avg Cost**

  Call 1            Auth pattern analysis (all route snippets)              claude-haiku-4-5    3,000               800                  \$0.04

  Call 2            Deployment config + error handling assessment           claude-haiku-4-5    2,500               600                  \$0.03

  Call 3            Fix generation (top 3-5 issues from calls 1+2+static)   claude-sonnet-4-6   4,000               2,000                \$0.30

  Total (typical)   ---                                                     ---                 \~9,500             \~3,400              \~\$0.37
  ----------------- ------------------------------------------------------- ------------------- ------------------- -------------------- --------------

**7.1 Prompt: Auth Pattern Analysis (Call 1)**

+-----------------------------------------------------------------------------------------------+
| // apps/worker/src/llm/auth.ts                                                                |
|                                                                                               |
| export function buildAuthPrompt(payload: ScanPayload): string {                               |
|                                                                                               |
| return \'You are a security engineer specializing in production-readiness for                 |
|                                                                                               |
| AI-generated (vibe-coded) web applications. Your job is to find REAL security                 |
|                                                                                               |
| issues, not hypothetical ones. Be conservative --- only flag things you are                   |
|                                                                                               |
| confident are problems.                                                                       |
|                                                                                               |
| FRAMEWORK: \${payload.framework}                                                              |
|                                                                                               |
| AUTH LIBRARY DETECTED: \${payload.authLibDetected ?? \'none detected\'}                       |
|                                                                                               |
| ROUTE COUNT: \${payload.routeCount}                                                           |
|                                                                                               |
| ALREADY FOUND BY STATIC ANALYSIS (do not re-report):                                          |
|                                                                                               |
| \${payload.staticFindings.filter(f=\>f.category===\'auth\').map(f=\>f.message).join(\'\\n\')} |
|                                                                                               |
| API ROUTES TO REVIEW:                                                                         |
|                                                                                               |
| \${payload.routeSnippets.map(s=\>\'FILE: \${s.file}\\n\${s.code}\').join(\'\\n\-\--\\n\')}    |
|                                                                                               |
| Return ONLY valid JSON, no markdown, no explanation:                                          |
|                                                                                               |
| {                                                                                             |
|                                                                                               |
| \"issues\": \[                                                                                |
|                                                                                               |
| {                                                                                             |
|                                                                                               |
| \"severity\": \"critical\|high\|medium\|low\",                                                |
|                                                                                               |
| \"file\": \"path/to/file.ts\",                                                                |
|                                                                                               |
| \"line\": 42,                                                                                 |
|                                                                                               |
| \"issue\": \"one-line description\",                                                          |
|                                                                                               |
| \"explanation\": \"why this is a real problem, 1-2 sentences\",                               |
|                                                                                               |
| \"confidence\": 0.0-1.0                                                                       |
|                                                                                               |
| }                                                                                             |
|                                                                                               |
| \]                                                                                            |
|                                                                                               |
| }                                                                                             |
|                                                                                               |
| Rules:                                                                                        |
|                                                                                               |
| \- If auth appears correctly implemented, return { issues: \[\] }                             |
|                                                                                               |
| \- confidence \< 0.7: still report but set severity one level lower                           |
|                                                                                               |
| \- Do not flag issues in commented-out code                                                   |
|                                                                                               |
| \- A route serving public data (e.g. GET /api/products) may not need auth                     |
|                                                                                               |
| }                                                                                             |
+-----------------------------------------------------------------------------------------------+

**7.2 Prompt: Deployment Config + Error Handling (Call 2)**

+---------------------------------------------------------------------------------+
| export function buildDeploymentPrompt(payload: ScanPayload): string {           |
|                                                                                 |
| // Build prompt string with framework, config snippets, error samples           |
|                                                                                 |
| // Injected context: framework, hasDockerfile, hasEnvExample,                   |
|                                                                                 |
| // hasHealthCheck, packageJson.scripts, configSnippets, errorSnippets           |
|                                                                                 |
| //                                                                              |
|                                                                                 |
| // System instruction excerpt:                                                  |
|                                                                                 |
| // You are reviewing a vibe-coded app for production deployment readiness.      |
|                                                                                 |
| // Flag only actionable issues that would prevent safe production deploy.       |
|                                                                                 |
| //                                                                              |
|                                                                                 |
| // Expected JSON return shape:                                                  |
|                                                                                 |
| // { issues: \[{ category, severity, issue, explanation, file, confidence }\] } |
|                                                                                 |
| //                                                                              |
|                                                                                 |
| // Rules: flag only if hasDockerfile=false when deploy target needs it,         |
|                                                                                 |
| // localhost URLs in config, missing start script, raw env vars in code.        |
|                                                                                 |
| return buildPromptString(context);                                              |
|                                                                                 |
| }                                                                               |
+---------------------------------------------------------------------------------+

**7.3 Prompt: Fix Generation (Call 3 --- Sonnet, paid tiers only)**

+-----------------------------------------------------------------------------+
| export function buildFixPrompt(issue: Issue, fullSnippet: string): string { |
|                                                                             |
| // Injected context: issue.message, issue.file, issue.severity,             |
|                                                                             |
| // issue.explanation, fullSnippet (\<=800 chars of affected code)           |
|                                                                             |
| //                                                                          |
|                                                                             |
| // System instruction excerpt:                                              |
|                                                                             |
| // Generate a minimal, correct, safe code fix for this issue.               |
|                                                                             |
| // Return ONLY JSON --- no markdown, no preamble:                           |
|                                                                             |
| // {                                                                        |
|                                                                             |
| // patch: string \| null, // unified diff format                            |
|                                                                             |
| // description: string, // one sentence                                     |
|                                                                             |
| // confidence: number, // 0.0 - 1.0                                         |
|                                                                             |
| // warnings: string\[\],                                                    |
|                                                                             |
| // additionalSteps: string\[\]                                              |
|                                                                             |
| // }                                                                        |
|                                                                             |
| // If no safe fix exists: { patch: null, description: Manual fix: \... }    |
|                                                                             |
| return buildPromptString(context);                                          |
|                                                                             |
| }                                                                           |
+-----------------------------------------------------------------------------+

**LLM Response Parsing & Validation**

+-------------------------------------------------------------------------------------------+
| // apps/worker/src/llm/parse.ts                                                           |
|                                                                                           |
| export function parseLLMResponse\<T\>(raw: string, schema: z.ZodType\<T\>): T {           |
|                                                                                           |
| // Strip any accidental markdown fences                                                   |
|                                                                                           |
| const cleaned = raw                                                                       |
|                                                                                           |
| .replace(/\'\'\'json\\n?/g, \'\')                                                         |
|                                                                                           |
| .replace(/\'\'\'/g, \'\')                                                                 |
|                                                                                           |
| .trim();                                                                                  |
|                                                                                           |
| let parsed: unknown;                                                                      |
|                                                                                           |
| try {                                                                                     |
|                                                                                           |
| parsed = JSON.parse(cleaned);                                                             |
|                                                                                           |
| } catch {                                                                                 |
|                                                                                           |
| // If JSON parse fails, log and return empty issues                                       |
|                                                                                           |
| console.error(\'LLM returned invalid JSON:\', raw.slice(0, 200));                         |
|                                                                                           |
| return schema.parse({ issues: \[\] });                                                    |
|                                                                                           |
| }                                                                                         |
|                                                                                           |
| // Zod validates structure --- unknown fields are stripped                                |
|                                                                                           |
| return schema.parse(parsed);                                                              |
|                                                                                           |
| }                                                                                         |
|                                                                                           |
| // Confidence filtering: drop issues below threshold                                      |
|                                                                                           |
| export function filterByConfidence(issues: LLMIssue\[\], threshold = 0.6): LLMIssue\[\] { |
|                                                                                           |
| return issues.filter(i =\> i.confidence \>= threshold);                                   |
|                                                                                           |
| }                                                                                         |
+-------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **08 Fix Generation Pipeline**                                        |
|                                                                       |
| LLM patch generation, diff format, review-before-apply UX             |
+-----------------------------------------------------------------------+

**Fix Quality Philosophy**

+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| **V1 CONTRACT**                                                                                                                                                                                                                                                                                                                  |
|                                                                                                                                                                                                                                                                                                                                  |
| Every fix ships with: (1) a confidence score 0-1, (2) a \'warnings\' array of caveats, (3) a \'review before applying\' banner in the UI. Fixes with confidence \< 0.8 are labelled NEEDS REVIEW in amber. Fixes with confidence \>= 0.8 are labelled READY TO APPLY in green. No fix is auto-applied without user confirmation. |
+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+

**Fix Types and Delivery**

  ----------------------------- -------------------------------------------------- --------------------------- ------------------------
  **Issue Type**                **Fix Type**                                       **Delivery**                **Confidence Typical**

  Hardcoded API key             Move to env var + add to .env.example              Code patch (diff)           0.95

  Missing .env.example          Generate .env.example from existing env usage      New file                    0.90

  Missing .gitignore entry      Add entry to .gitignore                            Code patch (diff)           0.99

  Unhandled promise rejection   Wrap in try/catch with error logging               Code patch (diff)           0.85

  Missing auth on route         Add auth check boilerplate for detected lib        Code patch (diff)           0.75

  Raw SQL injection             Convert to parameterized query                     Code patch (diff)           0.80

  Missing CORS config           Add cors() middleware with safe defaults           Code patch + instructions   0.80

  Missing rate limiting         Add express-rate-limit or upstash middleware       Code patch + instructions   0.70

  Hallucinated package          Manual steps only --- can\'t generate fix safely   Instructions only           N/A
  ----------------------------- -------------------------------------------------- --------------------------- ------------------------

**Fix Delivery Flow**

+----------------------------------------------------------------------------------------------+
| // apps/worker/src/llm/fix.ts                                                                |
|                                                                                              |
| export interface GeneratedFix {                                                              |
|                                                                                              |
| issueId: string;                                                                             |
|                                                                                              |
| patch: string \| null; // unified diff, null if manual only                                  |
|                                                                                              |
| description: string;                                                                         |
|                                                                                              |
| confidence: number;                                                                          |
|                                                                                              |
| warnings: string\[\];                                                                        |
|                                                                                              |
| additionalSteps: string\[\];                                                                 |
|                                                                                              |
| type: \'patch\' \| \'new-file\' \| \'instructions-only\';                                    |
|                                                                                              |
| }                                                                                            |
|                                                                                              |
| // In the CLI: apply a patch to the repo                                                     |
|                                                                                              |
| export async function applyFix(repoPath: string, fix: GeneratedFix): Promise\<void\> {       |
|                                                                                              |
| if (!fix.patch) {                                                                            |
|                                                                                              |
| console.log(\'Manual fix required:\', fix.description);                                      |
|                                                                                              |
| return;                                                                                      |
|                                                                                              |
| }                                                                                            |
|                                                                                              |
| // Write patch to temp file and apply with git apply                                         |
|                                                                                              |
| const patchFile = path.join(os.tmpdir(), \'shipkit-fix-\${fix.issueId}.patch\');             |
|                                                                                              |
| fs.writeFileSync(patchFile, fix.patch);                                                      |
|                                                                                              |
| try {                                                                                        |
|                                                                                              |
| await execa(\'git\', \[\'apply\', \'\--check\', patchFile\], { cwd: repoPath });             |
|                                                                                              |
| await execa(\'git\', \[\'apply\', patchFile\], { cwd: repoPath });                           |
|                                                                                              |
| console.log(\'Applied fix:\', fix.description);                                              |
|                                                                                              |
| } catch (err) {                                                                              |
|                                                                                              |
| console.error(\'Fix could not be applied cleanly. Review manually:\', fix.description);      |
|                                                                                              |
| console.error(\'Patch saved to:\', patchFile);                                               |
|                                                                                              |
| }                                                                                            |
|                                                                                              |
| }                                                                                            |
|                                                                                              |
| // GitHub PR creation (Pro/Team tiers)                                                       |
|                                                                                              |
| export async function createFixPR(repoUrl: string, fixes: GeneratedFix\[\], token: string) { |
|                                                                                              |
| // 1. Fork or create branch: shipkit/production-fixes-\<date\>                               |
|                                                                                              |
| // 2. Apply each patch in order                                                              |
|                                                                                              |
| // 3. Commit: \'chore(shipkit): apply production-readiness fixes\'                           |
|                                                                                              |
| // 4. Open PR with generated description listing all fixes                                   |
|                                                                                              |
| }                                                                                            |
+----------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **09 Data Models**                                                    |
|                                                                       |
| Full Postgres schema, indexing strategy, and Supabase RLS             |
+-----------------------------------------------------------------------+

**Full Schema (Supabase / Postgres)**

+----------------------------------------------------------------------------------------------------+
| \-- users table                                                                                    |
|                                                                                                    |
| CREATE TABLE users (                                                                               |
|                                                                                                    |
| id UUID PRIMARY KEY DEFAULT gen_random_uuid(),                                                     |
|                                                                                                    |
| email TEXT UNIQUE NOT NULL,                                                                        |
|                                                                                                    |
| github_id TEXT UNIQUE,                                                                             |
|                                                                                                    |
| github_username TEXT,                                                                              |
|                                                                                                    |
| plan TEXT NOT NULL DEFAULT \'free\',                                                               |
|                                                                                                    |
| \-- \'free\' \| \'one_time\' \| \'pro\' \| \'team\'                                                |
|                                                                                                    |
| api_key_hash TEXT UNIQUE NOT NULL, \-- SHA-256 of API key                                          |
|                                                                                                    |
| scans_this_month INTEGER NOT NULL DEFAULT 0,                                                       |
|                                                                                                    |
| quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT (date_trunc(\'month\', NOW()) + interval \'1 month\'), |
|                                                                                                    |
| stripe_customer_id TEXT,                                                                           |
|                                                                                                    |
| stripe_sub_id TEXT,                                                                                |
|                                                                                                    |
| created_at TIMESTAMPTZ DEFAULT NOW()                                                               |
|                                                                                                    |
| );                                                                                                 |
|                                                                                                    |
| \-- scans table                                                                                    |
|                                                                                                    |
| CREATE TABLE scans (                                                                               |
|                                                                                                    |
| id UUID PRIMARY KEY, \-- generated by CLI, sent in payload                                         |
|                                                                                                    |
| user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,                                      |
|                                                                                                    |
| repo_url TEXT NOT NULL,                                                                            |
|                                                                                                    |
| repo_name TEXT,                                                                                    |
|                                                                                                    |
| framework TEXT,                                                                                    |
|                                                                                                    |
| status TEXT NOT NULL DEFAULT \'queued\',                                                           |
|                                                                                                    |
| \-- \'queued\' \| \'analyzing\' \| \'complete\' \| \'failed\'                                      |
|                                                                                                    |
| score INTEGER CHECK (score \>= 0 AND score \<= 100),                                               |
|                                                                                                    |
| static_count INTEGER DEFAULT 0,                                                                    |
|                                                                                                    |
| llm_count INTEGER DEFAULT 0,                                                                       |
|                                                                                                    |
| error_message TEXT, \-- populated on failure                                                       |
|                                                                                                    |
| llm_tokens_used INTEGER DEFAULT 0, \-- for cost tracking                                           |
|                                                                                                    |
| created_at TIMESTAMPTZ DEFAULT NOW(),                                                              |
|                                                                                                    |
| completed_at TIMESTAMPTZ                                                                           |
|                                                                                                    |
| );                                                                                                 |
|                                                                                                    |
| CREATE INDEX idx_scans_user_id ON scans(user_id);                                                  |
|                                                                                                    |
| CREATE INDEX idx_scans_status ON scans(status);                                                    |
|                                                                                                    |
| CREATE INDEX idx_scans_created_at ON scans(created_at DESC);                                       |
|                                                                                                    |
| \-- issues table                                                                                   |
|                                                                                                    |
| CREATE TABLE issues (                                                                              |
|                                                                                                    |
| id UUID PRIMARY KEY DEFAULT gen_random_uuid(),                                                     |
|                                                                                                    |
| scan_id UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,                                      |
|                                                                                                    |
| category TEXT NOT NULL,                                                                            |
|                                                                                                    |
| severity TEXT NOT NULL,                                                                            |
|                                                                                                    |
| rule_id TEXT,                                                                                      |
|                                                                                                    |
| file_path TEXT,                                                                                    |
|                                                                                                    |
| line_number INTEGER,                                                                               |
|                                                                                                    |
| message TEXT NOT NULL,                                                                             |
|                                                                                                    |
| explanation TEXT,                                                                                  |
|                                                                                                    |
| confidence FLOAT CHECK (confidence \>= 0 AND confidence \<= 1),                                    |
|                                                                                                    |
| source TEXT NOT NULL, \-- \'static\' \| \'llm\'                                                    |
|                                                                                                    |
| is_false_positive BOOLEAN DEFAULT FALSE, \-- user feedback                                         |
|                                                                                                    |
| created_at TIMESTAMPTZ DEFAULT NOW()                                                               |
|                                                                                                    |
| );                                                                                                 |
|                                                                                                    |
| CREATE INDEX idx_issues_scan_id ON issues(scan_id);                                                |
|                                                                                                    |
| CREATE INDEX idx_issues_severity ON issues(severity);                                              |
|                                                                                                    |
| \-- fixes table                                                                                    |
|                                                                                                    |
| CREATE TABLE fixes (                                                                               |
|                                                                                                    |
| id UUID PRIMARY KEY DEFAULT gen_random_uuid(),                                                     |
|                                                                                                    |
| issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,                                    |
|                                                                                                    |
| patch TEXT, \-- unified diff, NULL if instructions-only                                            |
|                                                                                                    |
| description TEXT NOT NULL,                                                                         |
|                                                                                                    |
| confidence FLOAT,                                                                                  |
|                                                                                                    |
| warnings TEXT\[\], \-- array of caveat strings                                                     |
|                                                                                                    |
| additional_steps TEXT\[\], \-- manual steps beyond the patch                                       |
|                                                                                                    |
| fix_type TEXT NOT NULL, \-- \'patch\' \| \'new-file\' \| \'instructions-only\'                     |
|                                                                                                    |
| status TEXT NOT NULL DEFAULT \'pending\',                                                          |
|                                                                                                    |
| \-- \'pending\' \| \'applied\' \| \'dismissed\' \| \'failed\'                                      |
|                                                                                                    |
| applied_at TIMESTAMPTZ,                                                                            |
|                                                                                                    |
| created_at TIMESTAMPTZ DEFAULT NOW()                                                               |
|                                                                                                    |
| );                                                                                                 |
|                                                                                                    |
| \-- false positive tracking (feeds back into rule tuning)                                          |
|                                                                                                    |
| CREATE TABLE false_positive_reports (                                                              |
|                                                                                                    |
| id UUID PRIMARY KEY DEFAULT gen_random_uuid(),                                                     |
|                                                                                                    |
| issue_id UUID REFERENCES issues(id),                                                               |
|                                                                                                    |
| rule_id TEXT NOT NULL,                                                                             |
|                                                                                                    |
| user_id UUID REFERENCES users(id),                                                                 |
|                                                                                                    |
| reason TEXT,                                                                                       |
|                                                                                                    |
| created_at TIMESTAMPTZ DEFAULT NOW()                                                               |
|                                                                                                    |
| );                                                                                                 |
|                                                                                                    |
| \-- Row Level Security                                                                             |
|                                                                                                    |
| ALTER TABLE scans ENABLE ROW LEVEL SECURITY;                                                       |
|                                                                                                    |
| ALTER TABLE issues ENABLE ROW LEVEL SECURITY;                                                      |
|                                                                                                    |
| ALTER TABLE fixes ENABLE ROW LEVEL SECURITY;                                                       |
|                                                                                                    |
| CREATE POLICY user_owns_scans ON scans                                                             |
|                                                                                                    |
| FOR ALL USING (user_id = auth.uid());                                                              |
|                                                                                                    |
| CREATE POLICY user_owns_issues ON issues                                                           |
|                                                                                                    |
| FOR ALL USING (scan_id IN (SELECT id FROM scans WHERE user_id = auth.uid()));                      |
+----------------------------------------------------------------------------------------------------+

**Score Computation**

+---------------------------------------------------------------------------------------------+
| // packages/report/src/score.ts                                                             |
|                                                                                             |
| const SEVERITY_WEIGHT = { critical: 25, high: 10, medium: 4, low: 1 };                      |
|                                                                                             |
| // Category weights (must sum to 1.0)                                                       |
|                                                                                             |
| const CATEGORY_WEIGHT = {                                                                   |
|                                                                                             |
| secrets: 0.30, // Highest --- exposed secrets are immediate breach risk                     |
|                                                                                             |
| auth: 0.25,                                                                                 |
|                                                                                             |
| deployment: 0.15,                                                                           |
|                                                                                             |
| errors: 0.10,                                                                               |
|                                                                                             |
| database: 0.10,                                                                             |
|                                                                                             |
| deps: 0.05,                                                                                 |
|                                                                                             |
| config: 0.05,                                                                               |
|                                                                                             |
| };                                                                                          |
|                                                                                             |
| export function computeScore(issues: Issue\[\]): number {                                   |
|                                                                                             |
| if (issues.length === 0) return 100;                                                        |
|                                                                                             |
| let totalDeduction = 0;                                                                     |
|                                                                                             |
| for (const \[category, weight\] of Object.entries(CATEGORY_WEIGHT)) {                       |
|                                                                                             |
| const categoryIssues = issues.filter(i =\> i.category === category                          |
|                                                                                             |
| && !i.is_false_positive);                                                                   |
|                                                                                             |
| const deduction = categoryIssues.reduce(                                                    |
|                                                                                             |
| (sum, i) =\> sum + SEVERITY_WEIGHT\[i.severity\], 0                                         |
|                                                                                             |
| );                                                                                          |
|                                                                                             |
| // Cap category deduction at 30 points (one bad category can\'t zero you)                   |
|                                                                                             |
| totalDeduction += Math.min(deduction, 30) \* weight;                                        |
|                                                                                             |
| }                                                                                           |
|                                                                                             |
| // Absolute floor: any critical issue caps score at 40                                      |
|                                                                                             |
| const hasCritical = issues.some(i =\> i.severity === \'critical\' && !i.is_false_positive); |
|                                                                                             |
| const raw = Math.max(0, 100 - totalDeduction);                                              |
|                                                                                             |
| return hasCritical ? Math.min(raw, 40) : Math.round(raw);                                   |
|                                                                                             |
| }                                                                                           |
|                                                                                             |
| export function scoreToGrade(score: number): \'A\' \| \'B\' \| \'C\' \| \'D\' \| \'F\' {    |
|                                                                                             |
| if (score \>= 90) return \'A\';                                                             |
|                                                                                             |
| if (score \>= 75) return \'B\';                                                             |
|                                                                                             |
| if (score \>= 60) return \'C\';                                                             |
|                                                                                             |
| if (score \>= 45) return \'D\';                                                             |
|                                                                                             |
| return \'F\';                                                                               |
|                                                                                             |
| }                                                                                           |
|                                                                                             |
| export function scoreToTrafficLight(score: number) {                                        |
|                                                                                             |
| if (score \>= 80) return { label: \'Ship-Ready\', emoji: \'GREEN\' };                       |
|                                                                                             |
| if (score \>= 50) return { label: \'Needs Fixes\', emoji: \'YELLOW\' };                     |
|                                                                                             |
| return { label: \'Critical Blockers\', emoji: \'RED\' };                                    |
|                                                                                             |
| }                                                                                           |
+---------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **10 Infrastructure**                                                 |
|                                                                       |
| Hosting, services, environment config, and deployment pipeline        |
+-----------------------------------------------------------------------+

**Service Map**

  --------------------------- ------------------ ----------------------------------------------------- ------------------------------------------------------
  **Service**                 **Provider**       **Purpose**                                           **Plan / Cost**

  Web App (Next.js)           Vercel             Dashboard, landing page, report viewer                Hobby (free) → Pro (\$20/mo) when team features land

  Analysis Worker (Express)   Railway            LLM jobs, long-running analysis (no timeout issues)   \$5/mo Starter → usage-based as volume grows

  Database                    Supabase           Postgres, user accounts, scan history, RLS            Free up to 500MB, \$25/mo for Pro

  Job Queue + Rate Limiting   Upstash Redis      Bull queue backing, per-user rate limits              Free tier (10K req/day), then \$0.2/100K

  Auth                        Clerk              GitHub OAuth, session management                      Free up to 10K MAU, then \$25/mo

  Payments                    Stripe             Subscriptions + one-time audit payments               2.9% + 30c per transaction

  LLM                         Anthropic API      Claude Haiku (pattern checks) + Sonnet (fixes)        Pay per token, \~\$0.30-0.50 per paid scan

  Secrets Management          Railway / Vercel   Environment variable storage                          Included

  File Storage                Supabase Storage   HTML report storage (optional download)               Free up to 1GB
  --------------------------- ------------------ ----------------------------------------------------- ------------------------------------------------------

**Environment Variables**

+-----------------------------------------------------------------------------+
| \# apps/worker/.env (Railway)                                               |
|                                                                             |
| PORT=3001                                                                   |
|                                                                             |
| NODE_ENV=production                                                         |
|                                                                             |
| \# Supabase                                                                 |
|                                                                             |
| SUPABASE_URL=https://xxx.supabase.co                                        |
|                                                                             |
| SUPABASE_SERVICE_ROLE_KEY=eyJ\...                                           |
|                                                                             |
| \# Anthropic                                                                |
|                                                                             |
| ANTHROPIC_API_KEY=sk-ant-\...                                               |
|                                                                             |
| \# Upstash Redis (job queue + rate limit)                                   |
|                                                                             |
| UPSTASH_REDIS_REST_URL=https://xxx.upstash.io                               |
|                                                                             |
| UPSTASH_REDIS_REST_TOKEN=xxx                                                |
|                                                                             |
| \# Internal worker secret (Vercel calls worker with this)                   |
|                                                                             |
| WORKER_SECRET=xxx                                                           |
|                                                                             |
| \# apps/web/.env (Vercel)                                                   |
|                                                                             |
| NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co                            |
|                                                                             |
| NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ\...                                       |
|                                                                             |
| NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live\_\...                             |
|                                                                             |
| CLERK_SECRET_KEY=sk_live\_\...                                              |
|                                                                             |
| STRIPE_SECRET_KEY=sk_live\_\...                                             |
|                                                                             |
| STRIPE_WEBHOOK_SECRET=whsec\_\...                                           |
|                                                                             |
| WORKER_URL=https://worker.railway.app \# internal calls from web -\> worker |
|                                                                             |
| WORKER_SECRET=xxx                                                           |
+-----------------------------------------------------------------------------+

**Railway Worker Configuration**

+-------------------------------------------------------------------------+
| \# apps/worker/railway.toml                                             |
|                                                                         |
| \[build\]                                                               |
|                                                                         |
| builder = \'NIXPACKS\'                                                  |
|                                                                         |
| \[deploy\]                                                              |
|                                                                         |
| startCommand = \'node dist/index.js\'                                   |
|                                                                         |
| healthcheckPath = \'/health\'                                           |
|                                                                         |
| healthcheckTimeout = 300                                                |
|                                                                         |
| restartPolicyType = \'ON_FAILURE\'                                      |
|                                                                         |
| restartPolicyMaxRetries = 3                                             |
|                                                                         |
| \# Key: Railway has no timeout limit on long-running HTTP requests.     |
|                                                                         |
| \# Vercel Edge Functions time out at 30s --- that\'s why the LLM worker |
|                                                                         |
| \# lives on Railway, not as Vercel API routes.                          |
+-------------------------------------------------------------------------+

**CI/CD Pipeline**

+-----------------------------------------------------------------------+
| \# .github/workflows/deploy.yml                                       |
|                                                                       |
| on:                                                                   |
|                                                                       |
| push:                                                                 |
|                                                                       |
| branches: \[main\]                                                    |
|                                                                       |
| jobs:                                                                 |
|                                                                       |
| lint-and-test:                                                        |
|                                                                       |
| runs-on: ubuntu-latest                                                |
|                                                                       |
| steps:                                                                |
|                                                                       |
| \- uses: actions/checkout@v4                                          |
|                                                                       |
| \- run: pnpm install                                                  |
|                                                                       |
| \- run: pnpm turbo lint test                                          |
|                                                                       |
| deploy-web:                                                           |
|                                                                       |
| needs: lint-and-test                                                  |
|                                                                       |
| runs-on: ubuntu-latest                                                |
|                                                                       |
| steps:                                                                |
|                                                                       |
| \- uses: actions/checkout@v4                                          |
|                                                                       |
| \- uses: amondnet/vercel-action@v25                                   |
|                                                                       |
| with:                                                                 |
|                                                                       |
| vercel-token: \${{ secrets.VERCEL_TOKEN }}                            |
|                                                                       |
| vercel-org-id: \${{ secrets.VERCEL_ORG_ID }}                          |
|                                                                       |
| vercel-project-id: \${{ secrets.VERCEL_PROJECT_ID }}                  |
|                                                                       |
| deploy-worker:                                                        |
|                                                                       |
| needs: lint-and-test                                                  |
|                                                                       |
| runs-on: ubuntu-latest                                                |
|                                                                       |
| steps:                                                                |
|                                                                       |
| \- uses: actions/checkout@v4                                          |
|                                                                       |
| \- uses: railway-app/railway-action@v1                                |
|                                                                       |
| with:                                                                 |
|                                                                       |
| railway-token: \${{ secrets.RAILWAY_TOKEN }}                          |
|                                                                       |
| service: worker                                                       |
+-----------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **11 Cost Model**                                                     |
|                                                                       |
| Per-scan cost breakdown, margin analysis, and cost floor at scale     |
+-----------------------------------------------------------------------+

**Per-Scan Cost Breakdown**

  ------------------------------ ----------------------------- ---------------------------- -------------------------------------------
  **Component**                  **Free Scan (report only)**   **Paid Scan (with fixes)**   **Notes**

  Static analysis (local)        \$0.000                       \$0.000                      Runs on user machine --- zero server cost

  LLM Call 1: Auth (Haiku)       \$0.035                       \$0.035                      \~3K in + 800 out, Haiku pricing

  LLM Call 2: Deploy/Errors      \$0.025                       \$0.025                      \~2.5K in + 600 out, Haiku pricing

  LLM Call 3: Fix gen (Sonnet)   \$0.000                       \$0.300                      Only on paid plans --- \~4K in + 2K out

  Supabase storage               \$0.001                       \$0.001                      Report JSON + HTML, \~10KB each

  Railway compute                \$0.005                       \$0.010                      \~5-15s of worker CPU

  Upstash Redis ops              \$0.001                       \$0.001                      Queue + rate limit ops

  TOTAL per scan                 \~\$0.067                     \~\$0.372                    
  ------------------------------ ----------------------------- ---------------------------- -------------------------------------------

**Margin Analysis by Tier**

  --------------- ----------- --------------------- ----------------- ----------------- ------------------------
  **Tier**        **Price**   **Scans/mo (est.)**   **LLM Cost/mo**   **Other Infra**   **Gross Margin**

  Free            \$0         2 avg                 \$0.13            \$0.01            --- (acquisition cost)

  One-Time \$99   \$99        1 ever                \$0.37            \$0.01            \~99.6% (single event)

  Pro \$29/mo     \$29        5 avg                 \$1.86            \$0.10            \~93.2% at avg usage

  Pro \$29/mo     \$29        20 max                \$7.44            \$0.40            \~73.3% at heavy use

  Team \$79/mo    \$79        30 avg                \$11.16           \$0.80            \~85.6% at avg usage
  --------------- ----------- --------------------- ----------------- ----------------- ------------------------

+--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| **MARGIN PROTECTION**                                                                                                                                                                                                                                                                                                                                                                                                                                              |
|                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| The cost model is healthy because static analysis (the expensive part at scale) runs locally. The LLM only sees snippets not full codebases. As Anthropic drops Haiku/Sonnet pricing (consistent trend), margins improve automatically. At \$29/mo with realistic 5 scans/month, the unit economics are excellent. The only risk is a heavy Pro user running 50+ scans/month --- mitigate with a soft cap at 999 scans/month for Pro and fair-use language in TOS. |
+--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+

**Infrastructure Fixed Costs (Monthly)**

  --------------------- ------------------- ----------------------------------------------------------
  **Service**           **Fixed Cost/mo**   **Notes**

  Railway (worker)      \$5-15              Starter plan; scales to \$50-100 at 500+ daily scans

  Supabase              \$0-25              Free until 500MB DB; Pro at \$25/mo when needed

  Vercel                \$0-20              Hobby is free; Pro needed for team invite features

  Clerk                 \$0-25              Free under 10K MAU --- won\'t matter until serious scale

  Upstash               \$0-5               Free tier covers early stage

  Domain + email        \$15                shipkit.dev + Resend for transactional email

  TOTAL (pre-revenue)   \~\$20-80           Run lean at start; scale with revenue
  --------------------- ------------------- ----------------------------------------------------------

+-----------------------------------------------------------------------+
| **12 Known Gotchas & Implementation Notes**                           |
|                                                                       |
| The non-obvious problems to solve before they bite you                |
+-----------------------------------------------------------------------+

**Static Analysis**

-   Semgrep binary may not be installed on all dev machines. Fallback: implement critical rules as pure TypeScript AST traversals in the analyzer package. Semgrep is a nice-to-have acceleration layer, not a hard dependency.

-   Shannon entropy false positives: base64 image data, minified CSS, and lock file hashes all have high entropy. Exclude: node_modules, lockfiles, \*.min.js, \*.map, any file \>200KB.

-   TypeScript monorepo path aliases (e.g., @/components) break typescript-estree when parsing without the full tsconfig. Solution: pass tsconfig path to the parser, or strip import paths pre-parse.

-   AST parsing fails on JSX without jsx: true option. Always detect .tsx/.jsx and pass the correct options.

**Repo Ingestion**

-   Large repos (\>200MB) will time out or hit disk limits on some machines. Add a \--max-size flag that aborts clone if repo exceeds threshold (default 200MB) and tells user to run on a smaller scope.

-   Monorepos: a single GitHub URL may contain 20+ apps. Detect this (multiple package.json files in subdirectories) and ask user to specify the sub-app path: shipkit scan \<url\> \--path=apps/web

-   Shallow clone edge case: some repos use git LFS for large files. simple-git shallow clone may fail. Catch the error and retry with \--no-lfs flag.

**LLM Layer**

-   Claude API rate limits: Haiku tier 1 is 50 req/min. At launch this is fine. As volume grows, implement request pooling with p-limit to cap concurrent LLM calls.

-   Long route files: if a route file is \>800 chars, the AST analyzer should extract only the function body (not imports/types) as the snippet. Trim aggressively --- tokens are money.

-   LLM context window: if routeSnippets total exceeds \~8,000 tokens, chunk the payload into multiple Call 1 requests. Track this as a metric --- large payloads mean costly scans.

-   Structured output reliability: Claude very reliably returns valid JSON when explicitly told \'Return ONLY valid JSON, no markdown, no preamble\'. The parseLLMResponse fallback is a safety net, not a common path.

**Fix Generation**

-   Unified diff format requires exact line numbers. The LLM sometimes returns approximate diffs. Run git apply \--check before presenting fix to user --- if it fails, degrade gracefully to instructions-only.

-   Fix ordering matters: apply secrets fixes before auth fixes, auth before deployment. Some fixes depend on others (e.g., adding env var must come before routing the route to check it).

-   PR creation: GitHub\'s API requires a fork or branch push. For public repos, always branch (never fork). For private repos via OAuth, create a branch on the user\'s own repo. Branch name: shipkit/fixes-YYYY-MM-DD.

**Paywall Enforcement**

-   API key stored as SHA-256 hash in Supabase --- never store plaintext. Show the key once on creation. If lost, user regenerates (invalidates old key immediately).

-   Quota reset: use a scheduled Supabase Edge Function (cron) that runs on the 1st of each month and resets scans_this_month = 0 for all users. Don\'t trust client-side month tracking.

-   Free tier must still provide real value or viral sharing won\'t happen. The static analysis report (without LLM findings and without fixes) should be genuinely useful. Don\'t cripple it.

+----------------------------------------------------------------------------------------------------------+
| **ShipKit --- Technical Architecture v1.0**                                                              |
|                                                                                                          |
| Hybrid execution \| Turborepo monorepo \| Claude Haiku + Sonnet \| Supabase + Railway + Vercel           |
|                                                                                                          |
| Next steps: scaffold monorepo → implement secret scanner → build scan payload → wire API → write prompts |
+----------------------------------------------------------------------------------------------------------+
