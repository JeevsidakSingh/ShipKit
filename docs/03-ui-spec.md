+------------------------------------------------------------------------+
| **SHIPKIT**                                                            |
|                                                                        |
| UI Spec & Component Architecture                                       |
|                                                                        |
| User Flows \| Wireframes \| Component Trees \| State Map \| CLI Output |
+------------------------------------------------------------------------+

*Version 1.0 \| April 2026 \| Next.js 14 App Router + Tailwind*

+-----------------------------------------------------------------------+
| **01 Surface Inventory**                                              |
|                                                                       |
| Every screen, output, and interaction surface that needs design       |
+-----------------------------------------------------------------------+

**Web Application Surfaces**

  ----------------------- ------------------------- ------------------- --------------------------------------------------------
  **Route**               **Surface**               **Auth Required**   **Primary Goal**

  /                       Landing page              No                  Convert visitor to free scan attempt

  /scan                   Scan submission           Optional            Accept repo URL, start scan, explain what happens next

  /scan/\[id\]/progress   Scan progress / polling   No                  Keep user engaged during 15-30s analysis wait

  /scan/\[id\]            Report viewer             No (read)           Show findings, gate fixes behind upgrade CTA

  /dashboard              Scan history              Yes                 Access past scans, quota usage, re-scan

  /pricing                Pricing page              No                  Drive one-time audit and Pro conversions

  /settings               Account + API key         Yes                 API key management, plan status, billing portal

  /login                  Auth (Clerk-hosted)       No                  GitHub OAuth entry point
  ----------------------- ------------------------- ------------------- --------------------------------------------------------

**Non-Web Surfaces**

  -------------------------- ------------------------------------ ------------------------------------------------------------------------------
  **Surface**                **Where**                            **Primary Goal**

  CLI terminal output        User\'s terminal during scan         Progress feedback + readable report that converts to paid

  GitHub Action PR comment   Pull request in user\'s repo         Automated gate: flag issues on every push, drive Pro upgrade

  Scan report HTML export    Downloaded file / email attachment   Shareable artifact --- freelancer sends to client, founder sends to investor
  -------------------------- ------------------------------------ ------------------------------------------------------------------------------

+---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| **DESIGN PRIORITY ORDER**                                                                                                                                                                                                                                     |
|                                                                                                                                                                                                                                                               |
| Report Viewer first --- it\'s the make-or-break conversion surface. Then Landing page (acquisition). Then CLI output (developer credibility). Then Progress page (retention during wait). Dashboard and Settings are table-stakes utility --- ship them last. |
+---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **02 User Flows**                                                     |
|                                                                       |
| Every path through the product, from first visit to paying customer   |
+-----------------------------------------------------------------------+

**Flow A --- Anonymous Free Scan (Primary Acquisition Loop)**

The highest-volume flow. No account required. Designed to maximise the number of people who see a real report.

+----------------------------------------------------------------------------------+
| TRIGGER: User arrives from HN post / tweet / Google                              |
|                                                                                  |
| \[Landing Page\]                                                                 |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \| pastes GitHub URL into hero input, clicks Scan                                |
|                                                                                  |
| v                                                                                |
|                                                                                  |
| \[Scan Submission\]                                                              |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \| POST to /api/scan (no auth) -\> scanId returned                               |
|                                                                                  |
| \| Free tier: static analysis only queued                                        |
|                                                                                  |
| v                                                                                |
|                                                                                  |
| \[Progress Page /scan/:id/progress\]                                             |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \| polls GET /api/v1/scan/:id every 2s                                           |
|                                                                                  |
| \| shows live step indicators (Cloning -\> Scanning -\> Scoring)                 |
|                                                                                  |
| \| static findings trickle in as they\'re found                                  |
|                                                                                  |
| v (status === \'complete\')                                                      |
|                                                                                  |
| \[Report Viewer /scan/:id\]                                                      |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \| Shows: score, category grades, all static findings                            |
|                                                                                  |
| \| Blurred/gated: LLM findings, all fix panels                                   |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \| TWO upgrade CTAs visible:                                                     |
|                                                                                  |
| \| (1) Inline gate on every fix panel: \'Unlock fix - \$99\'                     |
|                                                                                  |
| \| (2) Banner at top: \'Get auto-fix PRs for all 7 issues - \$99\'               |
|                                                                                  |
| v                                                                                |
|                                                                                  |
| \[Upgrade Decision\]                                                             |
|                                                                                  |
| \|\-- clicks upgrade \--\> \[Pricing\] \--\> \[Stripe Checkout\]                 |
|                                                                                  |
| \| \|                                                                            |
|                                                                                  |
| \| v (success)                                                                   |
|                                                                                  |
| \| \[Report Viewer\] (same scan, now unlocked)                                   |
|                                                                                  |
| \|                                                                               |
|                                                                                  |
| \|\-- shares report \--\> viral loop (share button copies URL)                   |
|                                                                                  |
| \|\-- ignores CTAs \--\> user bounces (acceptable - free scan has seeding value) |
+----------------------------------------------------------------------------------+

**Flow B --- Authenticated Pro Scan**

+-----------------------------------------------------------------------+
| TRIGGER: Logged-in Pro user runs scan from dashboard or CLI           |
|                                                                       |
| \[Dashboard\] OR terminal: shipkit scan \<url\>                       |
|                                                                       |
| \|                                                                    |
|                                                                       |
| \| submits URL with API key                                           |
|                                                                       |
| v                                                                     |
|                                                                       |
| \[Progress Page\] OR terminal progress output                         |
|                                                                       |
| \|                                                                    |
|                                                                       |
| \| full pipeline: static + LLM analysis                               |
|                                                                       |
| v                                                                     |
|                                                                       |
| \[Report Viewer\] OR terminal report                                  |
|                                                                       |
| \|                                                                    |
|                                                                       |
| \| ALL findings visible (static + LLM)                                |
|                                                                       |
| \| Fix panels fully open - no upgrade gate                            |
|                                                                       |
| \| \'Apply Fix\' button on each fix                                   |
|                                                                       |
| \| \'Create PR with all fixes\' button in header                      |
|                                                                       |
| v                                                                     |
|                                                                       |
| \[Fix Application\]                                                   |
|                                                                       |
| \|\-- Apply Fix (web) \--\> patch shown as diff, confirm button       |
|                                                                       |
| \| \--\> POST /api/v1/fix/apply                                       |
|                                                                       |
| \| \--\> success: issue marked as resolved, score updates             |
|                                                                       |
| \|                                                                    |
|                                                                       |
| \|\-- Create PR (web) \--\> GitHub OAuth if not connected             |
|                                                                       |
| \| \--\> branch created: shipkit/fixes-YYYY-MM-DD                     |
|                                                                       |
| \| \--\> PR opened with fix description                               |
|                                                                       |
| \| \--\> link shown in report header                                  |
|                                                                       |
| \|                                                                    |
|                                                                       |
| \|\-- Re-scan button \--\> repeat from top with updated code          |
+-----------------------------------------------------------------------+

**Flow C --- CLI Scan (Technical ICP)**

+------------------------------------------------------------------------------+
| TRIGGER: Developer runs: npx shipkit scan https://github.com/user/repo       |
|                                                                              |
| \[Auth Check\]                                                               |
|                                                                              |
| \|\-- no API key \--\> prompt: \'Run shipkit login to connect your account\' |
|                                                                              |
| \| \--\> free scan proceeds (static only, no fixes)                          |
|                                                                              |
| \|\-- valid key \--\> full pipeline                                          |
|                                                                              |
| v                                                                            |
|                                                                              |
| \[Local Static Analysis\]                                                    |
|                                                                              |
| \| progress bar in terminal                                                  |
|                                                                              |
| \| findings print as discovered:                                             |
|                                                                              |
| \| \[CRITICAL\] Hardcoded Stripe key api/checkout/route.ts:14                |
|                                                                              |
| \| \[HIGH\] Missing auth on POST api/orders/route.ts:8                       |
|                                                                              |
| v                                                                            |
|                                                                              |
| \[Payload sent to server\]                                                   |
|                                                                              |
| \| spinner: \'Running LLM analysis\...\'                                     |
|                                                                              |
| v                                                                            |
|                                                                              |
| \[Report printed to terminal\]                                               |
|                                                                              |
| \| score banner, category grades, issue list                                 |
|                                                                              |
| v                                                                            |
|                                                                              |
| \[Fix prompt (paid only)\]                                                   |
|                                                                              |
| \| \'Generate fix PRs for 5 critical/high issues? (y/n)\'                    |
|                                                                              |
| \|\-- y \--\> POST /api/v1/fix/generate                                      |
|                                                                              |
| \| \--\> patch files written to /tmp/shipkit-fixes/                          |
|                                                                              |
| \| \--\> instructions printed per fix                                        |
|                                                                              |
| \|\-- n \--\> scan complete                                                  |
+------------------------------------------------------------------------------+

**Flow D --- GitHub Action (CI Gate)**

+------------------------------------------------------------------------+
| TRIGGER: Developer pushes to main or opens PR                          |
|                                                                        |
| \[GitHub Action runner\]                                               |
|                                                                        |
| \| runs: npx shipkit scan . \--format=github-action                    |
|                                                                        |
| \| (scans local checked-out repo, not remote URL)                      |
|                                                                        |
| v                                                                      |
|                                                                        |
| \[Analysis\] (same pipeline as CLI)                                    |
|                                                                        |
| v                                                                      |
|                                                                        |
| \[PR Comment posted\]                                                  |
|                                                                        |
| \| score badge + category grades table                                 |
|                                                                        |
| \| critical/high issues listed inline                                  |
|                                                                        |
| \| link to full report on shipkit.dev                                  |
|                                                                        |
| v                                                                      |
|                                                                        |
| \[Status Check\]                                                       |
|                                                                        |
| \|\-- score \>= 50 \--\> check passes (green)                          |
|                                                                        |
| \|\-- score \< 50 \--\> check fails (red) - blocks merge if configured |
|                                                                        |
| \| (threshold configurable in shipkit.config.js)                       |
+------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **03 Landing Page /**                                                 |
|                                                                       |
| Acquisition. URL-to-scan in under 10 seconds.                         |
+-----------------------------------------------------------------------+

**Wireframe**

  ------------------------ -------------------------------------------------------------------------------------------------
  **/ --- Landing Page**   

  **NAV**                  Logo \[ShipKit\] Pricing Sign In \[ Start Free Scan \] btn

  **HERO**                 H1: \'Is your vibe-coded app ready to ship?\'

  **HERO**                 Subhead: \'Paste your GitHub URL. Get a Production Readiness Score in 30s.\'

  **SCAN INPUT**           \[ https://github.com/your/repo \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ \] \[ Scan Free -\> \] btn

  **TRUST BAR**            1,240 repos scanned \| 8,491 issues found \| 412 fixes applied

  **SCORE DEMO**           Animated score gauge 0-\>73, then issues list fading in (looping demo)

  **CHECKS**               Grid: Secrets \| Auth \| Deployment \| Errors \| Dependencies \| Config

  **SOCIAL**               Tweet embeds / HN comments about vibe-coded app failures

  **PRICING**              Free \| \$99 one-time \| \$29/mo Pro \[See full pricing\]

  **FOOTER**               Links \| GitHub \| Twitter \| Privacy \| Terms
  ------------------------ -------------------------------------------------------------------------------------------------

**Component Tree**

  ------------------------ ---------------------------------------------------------------------------------------------------------------------------------------
  **Component**            **Responsibility / Props / Notes**

  **\<LandingPage\>**      Page shell, no state. Renders sections in order.

  **\<Nav\>**              Logo + links + CTA button. Sticky on scroll. Shows user avatar if logged in (Clerk).

  **\<HeroSection\>**      H1, subhead, and the primary scan input. Key conversion surface.

  **\<ScanInputForm\>**    Controlled input for repo URL. Validates GitHub URL format client-side. On submit: POST /api/scan -\> redirect to /scan/:id/progress.

  **\<TrustBar\>**         3 live stats fetched from /api/stats on load (scan count, issue count, fix count). Falls back to hardcoded values if API fails.

  **\<ScoreDemo\>**        SVG-animated score gauge with fake scan playback. Loops. No real API call. Illustrates product value without requiring a real scan.

  **\<ChecksGrid\>**       6 feature cards (one per check category). Static, no state. Icons + short description.

  **\<SocialProof\>**      Curated tweets / HN quotes. Static, hardcoded. Swap out as real social proof accumulates.

  **\<PricingTeaser\>**    3-column simplified pricing. Links to /pricing for full detail.

  **\<Footer\>**           Links. Static.
  ------------------------ ---------------------------------------------------------------------------------------------------------------------------------------

**Key Design Decisions**

-   Scan input is IN the hero --- not a link to a scan page. Reducing steps to first scan is the single highest-leverage conversion decision. Every extra click loses 20-30% of users.

-   The score demo loops automatically. Users need to see what they get before they commit their repo URL. The animated demo is the clearest possible value prop.

-   The trust bar uses live stats from day one. Seeding it: run ShipKit on 100 public repos yourself in week 1 to bootstrap the numbers. \'3 repos scanned\' kills trust.

-   No waitlist, no email capture before the scan. Frictionless first scan is the entire GTM thesis. Email capture happens after the report via \'Email me this report\'.

+------------------------------------------------------------------------------+
| **04 Scan Submission /scan**                                                 |
|                                                                              |
| Minimal --- most users come from the hero input and skip this page entirely. |
+------------------------------------------------------------------------------+

**When This Page Is Shown**

Only when the user navigates directly to /scan (e.g., from the nav \'New Scan\' link or dashboard). The landing hero input bypasses this page. This page exists as the standalone entry point for return users.

**Wireframe**

  ------------------------------- -----------------------------------------------------------------------------
  **/scan --- Scan Submission**   

  **NAV**                         Logo \| Dashboard \| Settings \| \[user avatar\]

  **HEADER**                      New Scan

  **INPUT**                       GitHub Repository URL

  **INPUT**                       \[ https://github.com/username/repository \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ \]

  **OPTIONS**                     \[ \] Private repo -\> Connect GitHub \| Framework: \[Auto-detect v\]

  **RECENT**                      Recent scans (if logged in): repo/name 73/100 2h ago \[View\]

  **SUBMIT**                      \[ Scan Repository -\> \]
  ------------------------------- -----------------------------------------------------------------------------

**Component Tree**

  ------------------------- -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**             **Responsibility / Props / Notes**

  **\<ScanPage\>**          Fetches recent scans if authenticated. Holds form state.

  **\<ScanForm\>**          Controlled form. State: repoUrl (string), isPrivate (bool), framework (FrameworkType \| \'auto\'). Submits POST /api/scan, redirects to /scan/:id/progress on 202 response.

  **\<URLInput\>**          Input with inline validation. Error states: not a GitHub URL, URL unreachable (checked client-side). Accepts paste, enter-to-submit.

  **\<PrivateToggle\>**     Checkbox. If checked: shows ConnectGitHub OAuth button. Stores GitHub token in Clerk user metadata.

  **\<FrameworkPicker\>**   Select: Auto-detect \| Next.js \| React+Vite \| Express \| SvelteKit. Auto-detect is default and correct 95% of the time.

  **\<RecentScans\>**       Renders only if authenticated. Fetches GET /api/dashboard/scans?limit=5. Shows repo name, score, timestamp, View link. Null state: \'No scans yet\'.
  ------------------------- -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

+-----------------------------------------------------------------------+
| **05 Progress Page /scan/\[id\]/progress**                            |
|                                                                       |
| The wait. Keep users engaged for 15-30 seconds or they bounce.        |
+-----------------------------------------------------------------------+

**Wireframe**

  --------------------------- ----------------------------------------------------------------------------
  **/scan/\[id\]/progress**   

  **HEADER**                  Scanning github.com/user/repo 30s avg

  **STEPS**                   \[x\] Cloning repository done 0.8s

  **STEPS**                   \[x\] Detecting framework done Next.js App Router

  **STEPS**                   \[\>\] Running static analysis\... (animated spinner)

  **STEPS**                   \[ \] LLM security review waiting\...

  **STEPS**                   \[ \] Generating score waiting\...

  **LIVE FEED**               Issues found so far:

  **LIVE FEED**               \[CRITICAL\] Hardcoded API key src/lib/openai.ts:3

  **LIVE FEED**               \[HIGH\] Missing .env.example

  **LIVE FEED**               \[MEDIUM\] Unhandled rejection app/api/users/route.ts:22

  **WHILE WAIT**              While you wait: 80% of AI-generated apps have at least one critical issue.
  --------------------------- ----------------------------------------------------------------------------

**Component Tree**

  ------------------------ ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**            **Responsibility / Props / Notes**

  **\<ProgressPage\>**     Orchestrates polling. On mount: start polling GET /api/v1/scan/:id every 2s. On complete: router.push(/scan/:id).

  **\<StepTracker\>**      Displays ordered steps with status icons. Props: steps (Step\[\]) where Step = { label, status: pending\|active\|done, detail? }.

  **\<LiveFeedPanel\>**    Receives staticFindings\[\] as they arrive via polling partial results. Renders as they accumulate --- gives illusion of real-time. Capped at 5 visible, scrollable.

  **\<FindingPill\>**      Badge: severity color + message. Truncated to 60 chars. Clicking navigates to that issue in the report after completion.

  **\<WhileYouWait\>**     Rotating stats/quotes about vibe-code quality issues. Swaps every 8s. Educates the user and reduces perceived wait time.

  **\<TimeoutHandler\>**   If status is still \'analyzing\' after 90s: show \'Taking longer than expected\' message with \'Keep waiting\' or \'Email when done\' option.
  ------------------------ ----------------------------------------------------------------------------------------------------------------------------------------------------------------------

**Polling State Machine**

+-------------------------------------------------------------------------+
| type PollState =                                                        |
|                                                                         |
| \| { status: \'idle\' }                                                 |
|                                                                         |
| \| { status: \'polling\', attempts: number }                            |
|                                                                         |
| \| { status: \'complete\', scanId: string }                             |
|                                                                         |
| \| { status: \'failed\', error: string }                                |
|                                                                         |
| \| { status: \'timeout\' }                                              |
|                                                                         |
| // Implementation: React Query with refetchInterval                     |
|                                                                         |
| const { data } = useQuery({                                             |
|                                                                         |
| queryKey: \[\'scan\', scanId\],                                         |
|                                                                         |
| queryFn: () =\> fetch(\'/api/v1/scan/\' + scanId).then(r =\> r.json()), |
|                                                                         |
| refetchInterval: (data) =\> {                                           |
|                                                                         |
| if (!data) return 2000;                                                 |
|                                                                         |
| if (data.status === \'complete\') return false; // stop polling         |
|                                                                         |
| if (data.status === \'failed\') return false;                           |
|                                                                         |
| return 2000; // keep polling                                            |
|                                                                         |
| },                                                                      |
|                                                                         |
| staleTime: 0,                                                           |
|                                                                         |
| });                                                                     |
|                                                                         |
| // On status === \'complete\': redirect immediately                     |
|                                                                         |
| useEffect(() =\> {                                                      |
|                                                                         |
| if (data?.status === \'complete\') {                                    |
|                                                                         |
| router.push(\'/scan/\' + scanId);                                       |
|                                                                         |
| }                                                                       |
|                                                                         |
| }, \[data?.status\]);                                                   |
+-------------------------------------------------------------------------+

+------------------------------------------------------------------------+
| **06 Report Viewer /scan/\[id\]**                                      |
|                                                                        |
| The core product. Every design decision here is a conversion decision. |
+------------------------------------------------------------------------+

**Wireframe --- Full Page Layout**

  ------------------------------------ -----------------------------------------------------------------------------------
  **/scan/\[id\] --- Report Viewer**   

  **REPORT HDR**                       \[ShipKit\] github.com/user/repo Scanned 2m ago \[Share\] \[Re-scan\] \[Export\]

  **SCORE**                            Score: 61/100 NEEDS FIXES Secrets:C Auth:D Deploy:B Errors:C Deps:A

  **UPGRADE**                          \[!\] 4 issues have auto-fix PRs available. Upgrade to Pro to unlock. \[\$29/mo\]

  **FILTER BAR**                       All (14) Critical (2) High (3) Medium (6) Low (3) Category: \[All v\]

  **ISSUE CARD**                       \[CRITICAL\] Hardcoded OpenAI API key src/lib/openai.ts:3 \[View Fix v\]

  **FIX PANEL**                        \[LOCKED\] Upgrade to unlock fix -\> Move to environment variable \[\$99 / Free\]

  **ISSUE CARD**                       \[HIGH\] No auth on POST /api/orders app/api/orders/route.ts:8 \[View Fix v\]

  **FIX PANEL**                        \[LOCKED\] Upgrade to unlock fix -\> Add session check \[\$99 / Free\]

  **ISSUE CARD**                       \[MEDIUM\] Missing .env.example \[View Fix v\]

  **ISSUE CARD**                       \[MEDIUM\] Unhandled rejection app/api/users/route.ts:22 \[View Fix v\]

  **ISSUE CARD**                       \[LOW\] console.log in production app/api/scan/route.ts:45 \[View Fix v\]

  **MORE**                             \+ 9 more issues\... \[Show all\]
  ------------------------------------ -----------------------------------------------------------------------------------

**Component Tree --- Report Viewer**

  ---------------------------- ----------------------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**                **Responsibility / Props / Notes**

  **\<ReportPage\>**           Top-level. Fetches scan + issues via useQuery. Holds filter state. Passes plan context down.

  **\<ReportHeader\>**         Sticky. Repo name, scan timestamp, score badge (colour-coded), Share/Re-scan/Export buttons. On scroll: collapses to compact bar showing only score.

  **\<ShareButton\>**          Copies /scan/:id URL to clipboard. Shows toast \'Link copied\'. Anonymous reports are always public-readable.

  **\<RescanButton\>**         POST /api/scan with same repo URL. Navigates to new progress page.

  **\<ExportMenu\>**           Dropdown: Download JSON \| Download HTML \| Copy Markdown. Free users get JSON only. Pro: all formats.

  **\<ScorePanel\>**           Large score gauge (SVG circle, animated on mount), traffic light label, category grade row (A-F badges per category).

  **\<ScoreGauge\>**           SVG. Animates from 0 to score value on mount (600ms ease-out). Color: green \>= 80, amber 50-79, red \< 50.

  **\<CategoryGrades\>**       Row of 7 grade badges (A/B/C/D/F). Each is a button: clicking sets category filter.

  **\<UpgradeBanner\>**        Conditional: only shown to free users when LLM issues or fixes exist. Dismissible (persists to localStorage). CTA: Unlock N fixes - \$99 or \$29/mo.

  **\<IssueFilterBar\>**       Severity tabs (All / Critical / High / Medium / Low) with counts. Category dropdown. All filters reflected in URL query params (?severity=high&category=auth).

  **\<IssueList\>**            Virtualised list (react-virtual) for performance. Renders \<IssueCard\> per issue. Sorted: critical first, then high, then by category.

  **\<IssueCard\>**            Collapsible. Header always visible: severity badge, message, file:line, expand chevron. Body: explanation text, FixPanel.

  **\<SeverityBadge\>**        Coloured pill: CRITICAL (red), HIGH (orange), MEDIUM (amber), LOW (grey). With icon.

  **\<FileLocation\>**         Filename:line as monospace text. If file exists in repo: links to GitHub blob URL. If not (config issue): plain text.

  **\<FixPanel\>**             The most important component. See detailed breakdown below.

  **\<FalsePositiveModal\>**   Triggered by flag icon on each IssueCard. POST /api/issues/:id/false-positive. Shows \'Thanks, we will review\' on submit.
  ---------------------------- ----------------------------------------------------------------------------------------------------------------------------------------------------------------

**FixPanel --- Detailed Breakdown**

This is the single highest-stakes component in the product. It is the paywall surface, the value demonstration, and the trust signal all in one.

+------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| **DESIGN RULE**                                                                                                                                                                                                                                                                                |
|                                                                                                                                                                                                                                                                                                |
| The fix must be visible enough to prove it\'s real, but gated enough to require upgrade. Show the description and the first 3 lines of the patch, blurred/redacted beyond that. This is not dark UX --- it\'s a honest preview. The user sees exactly what kind of fix they get before paying. |
+------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+

  -------------------------- -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**              **Responsibility / Props / Notes**

  **\<FixPanel\>**           Conditional on: issue.fix exists, user plan. Two modes: Locked (free) and Unlocked (paid).

  **\<FixHeader\>**          Fix description (1 sentence). Confidence badge: green \>= 0.8 (\'Ready to Apply\'), amber \< 0.8 (\'Needs Review\'). Fix type label: Patch \| New File \| Manual.

  **\<LockedFixPanel\>**     FREE USERS ONLY. Shows: description (visible), first 3 diff lines (visible), remaining lines blurred with CSS filter:blur(4px). Upgrade CTA overlaid. Two buttons: Unlock this fix - \$99 (one-time) \| Unlock all fixes - \$29/mo.

  **\<UnlockedFixPanel\>**   PAID USERS ONLY. Full diff viewer, warnings list, additional steps, Apply Fix button.

  **\<DiffViewer\>**         Renders unified diff with syntax highlighting. Red lines (-) and green lines (+). Monospace font. Line numbers. Scrollable if \> 20 lines.

  **\<WarningsList\>**       Amber callout box. Rendered if fix.warnings.length \> 0. Header: \'Review before applying\'. Bullet list of caveats.

  **\<AdditionalSteps\>**    Blue callout. Rendered if fix.additionalSteps.length \> 0. Steps to take beyond the patch (e.g., install a package, update env vars).

  **\<ApplyFixButton\>**     POST /api/v1/fix/apply. On success: IssueCard marked resolved (green checkmark), score recalculated and animated. On error: toast with error message.

  **\<DismissButton\>**      Marks fix as dismissed (won\'t show again). Issue stays in list but FixPanel collapses. Useful for false positives the user has already handled.
  -------------------------- -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

**Upgrade Gate UX --- Precise Spec**

+-------------------------------------------------------------------------------------------------------+
| FREE USER sees on each FixPanel:                                                                      |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| Fix: Move API key to environment variable \|                                                       |
|                                                                                                       |
| \| Confidence: HIGH \| Type: Patch \|                                                                 |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| \-\-- src/lib/openai.ts \|                                                                         |
|                                                                                                       |
| \| +++ src/lib/openai.ts \|                                                                           |
|                                                                                                       |
| \| @@ -1,5 +1,5 @@ \|                                                                                 |
|                                                                                                       |
| \| -const openai = new OpenAI({ \|                                                                    |
|                                                                                                       |
| \| - apiKey: \'sk-proj-abc123\...\', \|                                                               |
|                                                                                                       |
| \| \*\*\* rest of fix hidden \*\*\* \[blur effect\] \|                                                |
|                                                                                                       |
| \| \*\*\* 8 more lines \[blur effect\] \|                                                             |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| \[ Unlock this fix --- One-time \$99 \] \|                                                         |
|                                                                                                       |
| \| \[ Unlock all fixes --- Pro \$29/mo \] \|                                                          |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| PRO USER sees the same panel, fully open:                                                             |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| Fix: Move API key to environment variable \|                                                       |
|                                                                                                       |
| \| Confidence: HIGH \| Type: Patch \|                                                                 |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| \-\-- src/lib/openai.ts \|                                                                         |
|                                                                                                       |
| \| +++ src/lib/openai.ts \|                                                                           |
|                                                                                                       |
| \| @@ -1,5 +1,5 @@ \|                                                                                 |
|                                                                                                       |
| \|- const openai = new OpenAI({ \|                                                                    |
|                                                                                                       |
| \|- apiKey: \'sk-proj-abc123\...\', \|                                                                |
|                                                                                                       |
| \|+ const openai = new OpenAI({ \|                                                                    |
|                                                                                                       |
| \|+ apiKey: process.env.OPENAI_API_KEY, \|                                                            |
|                                                                                                       |
| \| }); \|                                                                                             |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| \[!\] Add OPENAI_API_KEY to your .env file \|                                                      |
|                                                                                                       |
| \| and your hosting provider env vars. \|                                                             |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
|                                                                                                       |
| \| \[ Apply Fix \] \[ Dismiss \] \|                                                                   |
|                                                                                                       |
| +\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\-\--+ |
+-------------------------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **07 Dashboard /dashboard**                                           |
|                                                                       |
| Utility surface for return users. Fast access to history and quota.   |
+-----------------------------------------------------------------------+

**Wireframe**

  ---------------- --------------------------------------------------------------------
  **/dashboard**   

  **HEADER**       My Scans \[ + New Scan \]

  **QUOTA**        Plan: Pro \| Scans this month: 4 / unlimited \| \[Manage Billing\]

  **TABLE HDR**    Repository Score Issues Fixes Date Actions

  **ROW**          user/my-saas-app 73/100 14 5 Apr 16 \[View\]\[Re-scan\]

  **ROW**          user/client-project 41/100 23 8 Apr 12 \[View\]\[Re-scan\]

  **ROW**          user/side-project 88/100 3 1 Apr 9 \[View\]\[Re-scan\]

  **EMPTY**        No scans yet. Paste a GitHub URL to get started. \[ Scan a repo \]
  ---------------- --------------------------------------------------------------------

**Component Tree**

  ------------------------ ----------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**            **Responsibility / Props / Notes**

  **\<DashboardPage\>**    Auth-gated (redirect to /login if no session). Fetches user + scans.

  **\<QuotaBanner\>**      Shows plan, scans used this month, reset date. Links to /settings for billing. Free users see \'X of 3 free scans used\' with upgrade CTA.

  **\<ScanTable\>**        Table of past scans, sorted by date descending. Each row: repo name, score badge (coloured), issue count, fix count, date, View + Re-scan buttons.

  **\<ScoreBadge\>**       Compact score pill: colour-coded. Links to /scan/:id on click.

  **\<RescanButton\>**     POST new scan with same repo URL. Navigates to progress page.

  **\<EmptyState\>**       Shown when scans array is empty. CTA button to /scan.

  **\<NewScanButton\>**    Prominent button linking to /scan. Fixed position bottom-right on mobile.
  ------------------------ ----------------------------------------------------------------------------------------------------------------------------------------------------

+-----------------------------------------------------------------------+
| **08 Pricing & Settings**                                             |
|                                                                       |
| Supporting surfaces --- minimal complexity.                           |
+-----------------------------------------------------------------------+

**Pricing Page /pricing**

  -------------- -----------------------------------------------------------------------
  **/pricing**   

  **HEADER**     Simple, transparent pricing

  **TOGGLE**     \[ Monthly \] \[ Annual -20% \]

  **CARDS**      Free \$0 \| One-Time Audit \$99 \| Pro \$29/mo \| Team \$79/mo

  **FREE**       3 scans/mo \| Static report \| No fixes \| Public repos

  **ONE TIME**   1 scan \| Full report \| Auto-fix PR \| Private repo \| 30-day rescan

  **PRO**        Unlimited scans \| GitHub Action \| Auto-fix PRs \| Slack alerts (v2)

  **TEAM**       Everything Pro + team dashboard \| 10 repos \| Priority support

  **FAQ**        Common questions about what counts as a scan, private repos, etc.
  -------------- -----------------------------------------------------------------------

Pricing page has no state. Annual toggle is local React state that swaps prices. Stripe Checkout buttons use GET /api/billing/checkout?plan=pro&interval=monthly.

**Settings Page /settings**

  --------------- ----------------------------------------------------------------------------------------------
  **/settings**   

  **HEADER**      Account Settings

  **SECTION**     API Key

  **API KEY**     sk-ship-\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*xxxx \[Copy\] \[Regenerate\]

  **SECTION**     Plan & Billing

  **BILLING**     Pro Plan \| Next renewal: May 1 2026 \| \[Manage Billing (Stripe)\]

  **SECTION**     GitHub Connection

  **GITHUB**      Connected: \@jeevsidak \[Disconnect\]

  **SECTION**     Danger Zone

  **DANGER**      \[Delete Account\] (requires typing repo name to confirm)
  --------------- ----------------------------------------------------------------------------------------------

API key is shown once on creation and then masked. Regenerate invalidates the old key immediately --- warn user before confirming. Billing management links out to Stripe Customer Portal (no custom billing UI needed).

+-----------------------------------------------------------------------+
| **09 CLI Output Spec**                                                |
|                                                                       |
| What the developer sees in their terminal. Credibility surface.       |
+-----------------------------------------------------------------------+

**Full Scan Output**

+------------------------------------------------------------------------+
| \$ npx shipkit scan https://github.com/user/my-saas-app                |
|                                                                        |
| ShipKit v0.1.0                                                         |
|                                                                        |
| Production Readiness Scanner                                           |
|                                                                        |
| Scanning https://github.com/user/my-saas-app                           |
|                                                                        |
| \[1/5\] Cloning repository\... done (1.2s)                             |
|                                                                        |
| \[2/5\] Detecting framework\... Next.js App Router                     |
|                                                                        |
| \[3/5\] Running static analysis\...                                    |
|                                                                        |
| Secrets found 2 issues                                                 |
|                                                                        |
| Auth found 3 issues                                                    |
|                                                                        |
| Config found 1 issue                                                   |
|                                                                        |
| Dependencies found 0 issues                                            |
|                                                                        |
| Hallucinated pkgs checked 42 packages, 0 missing                       |
|                                                                        |
| \[4/5\] LLM review (requires login)\... skipped (run shipkit login)    |
|                                                                        |
| \[5/5\] Computing score\...                                            |
|                                                                        |
| ──────────────────────────────────────────────────────                 |
|                                                                        |
| Production Readiness Score: 54 / 100 \| NEEDS FIXES                    |
|                                                                        |
| ──────────────────────────────────────────────────────                 |
|                                                                        |
| Secrets: C Auth: D Deploy: B                                           |
|                                                                        |
| Errors: C Database: - Deps: A                                          |
|                                                                        |
| ──────────────────────────────────────────────────────                 |
|                                                                        |
| CRITICAL (2)                                                           |
|                                                                        |
| ● Hardcoded OpenAI API key src/lib/openai.ts:3                         |
|                                                                        |
| Your OpenAI API key is hardcoded in source. Anyone with repo access    |
|                                                                        |
| can steal your key and run up API charges.                             |
|                                                                        |
| ● Stripe secret key in client bundle components/checkout.tsx:18        |
|                                                                        |
| sk_live\_ key is imported in a React component visible in the browser. |
|                                                                        |
| HIGH (3)                                                               |
|                                                                        |
| ● POST /api/orders has no authentication app/api/orders/route.ts:8     |
|                                                                        |
| ● DELETE /api/users has no authentication app/api/users/route.ts:44    |
|                                                                        |
| ● Missing .env.example file                                            |
|                                                                        |
| MEDIUM (1)                                                             |
|                                                                        |
| ● Unhandled promise rejection app/api/scan/route.ts:22                 |
|                                                                        |
| ──────────────────────────────────────────────────────                 |
|                                                                        |
| Full report: https://shipkit.dev/scan/abc-123-def                      |
|                                                                        |
| ──────────────────────────────────────────────────────                 |
|                                                                        |
| 2 critical issues found. Login to generate fix PRs:                    |
|                                                                        |
| → shipkit login                                                        |
+------------------------------------------------------------------------+

**Post-Login Scan Output (Pro User)**

+------------------------------------------------------------------------+
| \[4/5\] LLM review\... done (8.4s)                                     |
|                                                                        |
| Auth patterns 2 additional issues                                      |
|                                                                        |
| Deployment cfg 1 additional issue                                      |
|                                                                        |
| Error handling 1 additional issue                                      |
|                                                                        |
| \[5/5\] Computing score\...                                            |
|                                                                        |
| Score: 41 / 100 \| CRITICAL BLOCKERS                                   |
|                                                                        |
| Secrets: D Auth: F Deploy: C Errors: C Deps: A                         |
|                                                                        |
| \... (same issue list, now 9 total including LLM findings)             |
|                                                                        |
| Generate fix PRs for 4 critical/high issues? (y/N): y                  |
|                                                                        |
| Generating fixes\...                                                   |
|                                                                        |
| \[1/4\] Hardcoded OpenAI key\... done confidence: 0.96                 |
|                                                                        |
| \[2/4\] Stripe key in client code\... done confidence: 0.91            |
|                                                                        |
| \[3/4\] Missing auth on /api/orders done confidence: 0.78 NEEDS REVIEW |
|                                                                        |
| \[4/4\] Missing .env.example\... done confidence: 0.99                 |
|                                                                        |
| Patches saved to: /tmp/shipkit-fixes/                                  |
|                                                                        |
| fix-001-hardcoded-openai-key.patch                                     |
|                                                                        |
| fix-002-stripe-client-exposure.patch                                   |
|                                                                        |
| fix-003-missing-auth-orders.patch \[!\] Review before applying         |
|                                                                        |
| fix-004-env-example.patch                                              |
|                                                                        |
| Apply patches now? (y/N): y                                            |
|                                                                        |
| \[1/4\] Applying fix-001\... ok                                        |
|                                                                        |
| \[2/4\] Applying fix-002\... ok                                        |
|                                                                        |
| \[3/4\] Applying fix-003\... ok (review manually before committing)    |
|                                                                        |
| \[4/4\] Applying fix-004\... ok                                        |
|                                                                        |
| 4 fixes applied. Run git diff to review.                               |
|                                                                        |
| Re-scan to verify: shipkit scan .                                      |
+------------------------------------------------------------------------+

**CLI Component Architecture**

  ------------------------ -----------------------------------------------------------------------------------------------------------------------------------------------------
  **Component**            **Responsibility / Props / Notes**

  **TerminalUI**           Wrapper using \'chalk\' for colours and \'ora\' for spinners. Detects NO_COLOR env var for CI environments.

  **StepRenderer**         Renders step list with \[1/N\] prefix, animated spinner on active step, checkmark on done. Steps: clone, detect, static, llm, score.

  **IssueRenderer**        Groups issues by severity. For each: coloured severity label, message, file:line. Full explanation only for critical/high (verbose mode shows all).

  **ScoreBanner**          Full-width banner with score, label, and category grades. Uses chalk box-drawing characters for border.

  **FixPrompt**            Uses \'enquirer\' for interactive y/N confirm. Renders fix list with confidence indicators before asking.

  **ProgressRenderer**     Sub-step progress during static analysis phase. Shows category being scanned + finding count as it accumulates.
  ------------------------ -----------------------------------------------------------------------------------------------------------------------------------------------------

+-----------------------------------------------------------------------+
| **10 GitHub Action PR Comment**                                       |
|                                                                       |
| Automated gate. The feature that justifies the Pro subscription.      |
+-----------------------------------------------------------------------+

**PR Comment Format**

+----------------------------------------------------------------------------------------------+
| \## ShipKit Production Readiness Report                                                      |
|                                                                                              |
| \*\*Score: 61/100\*\* --- NEEDS FIXES                                                        |
|                                                                                              |
| \| Category \| Grade \| Issues \|                                                            |
|                                                                                              |
| \|\-\-\-\-\-\-\-\-\-\--\|\-\-\-\-\-\--\|\-\-\-\-\-\-\--\|                                    |
|                                                                                              |
| \| Secrets \| C \| 2 \|                                                                      |
|                                                                                              |
| \| Auth \| D \| 3 \|                                                                         |
|                                                                                              |
| \| Deployment\| B \| 1 \|                                                                    |
|                                                                                              |
| \| Errors \| C \| 1 \|                                                                       |
|                                                                                              |
| \| Deps \| A \| 0 \|                                                                         |
|                                                                                              |
| \### Critical Issues                                                                         |
|                                                                                              |
| \- \*\*Hardcoded API key\*\* \`src/lib/openai.ts:3\`                                         |
|                                                                                              |
| OpenAI key hardcoded in source. Move to environment variable.                                |
|                                                                                              |
| \- \*\*Stripe key in client bundle\*\* \`components/checkout.tsx:18\`                        |
|                                                                                              |
| Secret key visible in browser. Move server-side.                                             |
|                                                                                              |
| \### High Issues                                                                             |
|                                                                                              |
| \- \*\*Missing auth on POST /api/orders\*\* \`app/api/orders/route.ts:8\`                    |
|                                                                                              |
| \[View full report and fix PRs on ShipKit\](https://shipkit.dev/scan/abc-123)                |
|                                                                                              |
| \-\--                                                                                        |
|                                                                                              |
| \_Powered by \[ShipKit\](https://shipkit.dev) --- Production readiness for vibe-coded apps\_ |
+----------------------------------------------------------------------------------------------+

**GitHub Action YAML**

+-----------------------------------------------------------------------+
| \# .github/workflows/shipkit.yml                                      |
|                                                                       |
| name: ShipKit Production Readiness                                    |
|                                                                       |
| on:                                                                   |
|                                                                       |
| pull_request:                                                         |
|                                                                       |
| branches: \[main\]                                                    |
|                                                                       |
| push:                                                                 |
|                                                                       |
| branches: \[main\]                                                    |
|                                                                       |
| jobs:                                                                 |
|                                                                       |
| shipkit:                                                              |
|                                                                       |
| runs-on: ubuntu-latest                                                |
|                                                                       |
| steps:                                                                |
|                                                                       |
| \- uses: actions/checkout@v4                                          |
|                                                                       |
| \- name: Run ShipKit                                                  |
|                                                                       |
| uses: shipkit/action@v1                                               |
|                                                                       |
| with:                                                                 |
|                                                                       |
| api-key: \${{ secrets.SHIPKIT_API_KEY }}                              |
|                                                                       |
| \# Optional: fail CI if score below threshold                         |
|                                                                       |
| fail-threshold: 50                                                    |
|                                                                       |
| \# Optional: only fail on critical issues                             |
|                                                                       |
| fail-on: critical                                                     |
|                                                                       |
| env:                                                                  |
|                                                                       |
| GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}                            |
|                                                                       |
| \# The action:                                                        |
|                                                                       |
| \# 1. Runs shipkit scan . (local files, no clone needed)              |
|                                                                       |
| \# 2. Posts PR comment with results                                   |
|                                                                       |
| \# 3. Sets exit code based on fail-threshold / fail-on                |
|                                                                       |
| \# 4. Links to full report on shipkit.dev                             |
+-----------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **11 Global State Map**                                               |
|                                                                       |
| What state exists, where it lives, and why.                           |
+-----------------------------------------------------------------------+

**State Architecture Overview**

ShipKit uses three layers of state: server state (React Query), URL state (searchParams), and local component state (useState). No global client store (no Zustand, no Redux). The rule: if it needs to survive a page refresh or be shareable, it lives in the URL or server. Everything else is local.

  -------------------- ------------------------------------ -------------- ------------------------------------------------------------------------------
  **State Slice**      **Shape / Type**                     **Lives In**   **Why Here**

  **user**             { id, plan, scansLeft }              React Query    Fetched from /api/user/me. Used everywhere for plan gating. Cached 5min.

  **scan**             Scan \| null                         React Query    Fetched by scanId. Used on progress + report pages. Invalidated on rescan.

  **issues**           Issue\[\]                            React Query    Fetched with scan. Filtered client-side, never re-fetched on filter change.

  **filters**          { severity, category }               URL params     ?severity=high&category=auth. Shareable, survives refresh, back-button safe.

  **expandedIssues**   Set\<string\>                        Local (List)   Which IssueCards are open. Not shareable --- per-session UX state only.

  **fixPanelState**    { applied, dismissed }: Set\<str\>   Local (List)   Which fixes applied/dismissed in this session. Synced to server on action.

  **scanForm**         { repoUrl, isPrivate, framework }    Local (Form)   Controlled form state. Cleared on submit.

  **pollState**        PollState enum                       Local (Page)   Polling status on progress page. Not needed elsewhere.

  **toasts**           Toast\[\]                            Context        Global toast queue for success/error messages. Single provider at root.

  **theme**            \'light\' \| \'dark\'                localStorage   OS preference default. Persisted so it survives refresh.
  -------------------- ------------------------------------ -------------- ------------------------------------------------------------------------------

**React Query Key Conventions**

+------------------------------------------------------------------------------------------+
| // Consistent query keys across the app                                                  |
|                                                                                          |
| // Format: \[\'noun\', id?, filters?\]                                                   |
|                                                                                          |
| \[\'user\'\] // current user                                                             |
|                                                                                          |
| \[\'scan\', scanId\] // single scan by id                                                |
|                                                                                          |
| \[\'scan\', scanId, \'issues\'\] // issues for a scan                                    |
|                                                                                          |
| \[\'scan\', scanId, \'fixes\'\] // fixes for a scan                                      |
|                                                                                          |
| \[\'scans\'\] // dashboard scan list                                                     |
|                                                                                          |
| \[\'stats\'\] // global stats (landing page)                                             |
|                                                                                          |
| // Invalidation strategy:                                                                |
|                                                                                          |
| // After rescan: invalidate \[\'scan\', oldId\] and \[\'scans\'\]                        |
|                                                                                          |
| // After fix applied: invalidate \[\'scan\', scanId, \'issues\'\] + \[\'scan\', scanId\] |
|                                                                                          |
| // (score will recalculate server-side on next fetch)                                    |
|                                                                                          |
| // After plan upgrade: invalidate \[\'user\'\]                                           |
|                                                                                          |
| // (this cascades FixPanel gating since it reads from user.plan)                         |
+------------------------------------------------------------------------------------------+

**Plan Gating Implementation**

+-----------------------------------------------------------------------+
| // Plan context --- read user plan once, use everywhere               |
|                                                                       |
| // No prop-drilling. Single source of truth.                          |
|                                                                       |
| const UserContext = createContext\<{ plan: Plan } \| null\>(null);    |
|                                                                       |
| export function useUserPlan(): Plan {                                 |
|                                                                       |
| const ctx = useContext(UserContext);                                  |
|                                                                       |
| return ctx?.plan ?? \'free\';                                         |
|                                                                       |
| }                                                                     |
|                                                                       |
| // In FixPanel:                                                       |
|                                                                       |
| function FixPanel({ fix, issue }: Props) {                            |
|                                                                       |
| const plan = useUserPlan();                                           |
|                                                                       |
| const canViewFix = plan !== \'free\';                                 |
|                                                                       |
| if (!canViewFix) return \<LockedFixPanel fix={fix} issue={issue} /\>; |
|                                                                       |
| return \<UnlockedFixPanel fix={fix} issue={issue} /\>;                |
|                                                                       |
| }                                                                     |
|                                                                       |
| // Plan hierarchy for gating checks:                                  |
|                                                                       |
| // free \< one_time \< pro \< team                                    |
|                                                                       |
| // one_time: can view fixes on that specific scan only                |
|                                                                       |
| // pro+: can view fixes on all scans                                  |
+-----------------------------------------------------------------------+

+-----------------------------------------------------------------------+
| **12 Open Design Questions**                                          |
|                                                                       |
| Decisions to make before writing component code.                      |
+-----------------------------------------------------------------------+

  -------- ---------------------------------------------- --------------------------------------------------------------- ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  **\#**   **Question**                                   **Options**                                                     **Recommendation**

  1        Score display: gauge or number?                Circular SVG gauge vs large bold number vs both                 Both: large number (61) with small circular gauge next to it. Number is scannable; gauge gives emotional weight.

  2        Fix preview blur vs lock icon?                 CSS blur on diff lines vs full replacement with lock icon       Blur with lock icon overlay. Blur proves the fix exists and is real code. Lock icon clarifies why they can\'t see it. Don\'t choose one --- use both.

  3        Report viewer: single page scroll vs tabbed?   All issues in one scrollable list vs tab per category           Single scroll, filtered by severity/category via sticky filter bar. Tabs add navigation overhead; scroll with sticky filter bar is faster.

  4        Empty state for no issues (perfect score)?     Celebration vs neutral vs skeptical                             Celebrate with a 100/100 badge and \'Your app is production ready\' --- but add \'Note: LLM review finds deeper issues\' as an upsell if on free tier.

  5        Mobile report viewer?                          Full feature parity vs simplified mobile view                   Simplified: score + category grades + issue list. Diff viewer collapses to description-only on mobile. Apply Fix is web-only (dev will be on desktop anyway).

  6        One-time audit gating model?                   Unlocks all fixes on that scan forever vs unlocks for 30 days   Forever for that scanId. 30-day rescan is a separate feature. Lifetime unlock per scan is simpler UX and higher perceived value.
  -------- ---------------------------------------------- --------------------------------------------------------------- ---------------------------------------------------------------------------------------------------------------------------------------------------------------

+---------------------------------------------------------------------------------+
| **ShipKit --- UI Spec v1.0**                                                    |
|                                                                                 |
| 8 web surfaces \| CLI output \| GitHub Action comment \| Full state map         |
|                                                                                 |
| Next: build Report Viewer + FixPanel components first --- they are the product. |
+---------------------------------------------------------------------------------+
