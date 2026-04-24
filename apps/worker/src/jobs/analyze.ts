import { randomUUID } from 'crypto';
import { scanQueue } from './queue.js';
import type { ScanJobData } from './queue.js';
import { analyzeAuth } from '../llm/auth.js';
import type { LLMIssue } from '../llm/auth.js';
import { analyzeDeployment } from '../llm/deployment.js';
import { generateFix } from '../llm/fix.js';
import type { GeneratedFix } from '../llm/fix.js';
import { updateScanStatus, persistIssues } from '../db/scans.js';
import type { Issue, StaticFinding } from '@shipkit/types';
import { computeScore } from '@shipkit/report';

/**
 * Maps an LLMIssue to the shared Issue type with the given category.
 * @param llmIssue - Raw issue object returned by the LLM
 * @param category - Issue category to assign (e.g. 'auth' or 'deployment')
 * @returns A fully-formed Issue with a fresh UUID
 */
function mapLLMIssueToIssue(llmIssue: LLMIssue, category: Issue['category']): Issue {
  return {
    id: randomUUID(),
    severity: llmIssue.severity,
    category,
    title: llmIssue.issue,
    description: llmIssue.explanation,
    file: llmIssue.file,
    line: llmIssue.line,
    fixable: false,
  };
}

/**
 * Maps a StaticFinding produced by the local analyzer to the shared Issue type.
 * @param finding - StaticFinding from the ScanPayload
 * @returns A fully-formed Issue with a fresh UUID
 */
function mapStaticFindingToIssue(finding: StaticFinding): Issue {
  return {
    id: randomUUID(),
    severity: finding.severity,
    category: finding.category,
    title: finding.message,
    description: finding.message,
    file: finding.file ?? 'unknown',
    line: finding.line,
    snippet: finding.snippet,
    fixable: false,
  };
}

/**
 * Deduplicates issues by file + title key, keeping the first occurrence.
 * @param issues - Combined array of issues from all sources
 * @returns Deduplicated array with first-seen issues preserved
 */
function deduplicateIssues(issues: Issue[]): Issue[] {
  const seen = new Map<string, Issue>();
  for (const issue of issues) {
    const key = `${issue.file}:${issue.title}`;
    if (!seen.has(key)) {
      seen.set(key, issue);
    }
  }
  return Array.from(seen.values());
}

scanQueue.process('analyze', async (job) => {
  const { payload, plan } = job.data as ScanJobData;
  const { scanId } = payload;

  try {
    await updateScanStatus(scanId, 'analyzing');

    // Step 1+2 (parallel): Run auth and deployment LLM analysis
    const [llmAuthIssues, llmDeploymentIssues] = await Promise.all([
      analyzeAuth(payload),
      analyzeDeployment(payload),
    ]);

    // Step 3: Map + merge all issues
    const authIssues: Issue[] = llmAuthIssues.map((i) => mapLLMIssueToIssue(i, 'auth'));
    const deploymentIssues: Issue[] = llmDeploymentIssues.map((i) =>
      mapLLMIssueToIssue(i, 'deployment'),
    );
    const staticIssues: Issue[] = payload.staticFindings.map(mapStaticFindingToIssue);

    const allIssues: Issue[] = deduplicateIssues([
      ...authIssues,
      ...deploymentIssues,
      ...staticIssues,
    ]);

    // Step 4: Compute score
    const score = computeScore(allIssues);

    // Step 5: Generate fixes for paid plans only
    const fixes: GeneratedFix[] = [];
    if (plan === 'pro' || plan === 'team') {
      const fixableIssues = allIssues.filter(
        (i) => i.severity === 'critical' || i.severity === 'high',
      );

      const fixResults = await Promise.all(
        fixableIssues.map((issue) => {
          const matchingSnippet = payload.routeSnippets.find((s) => s.file === issue.file);
          const snippet = matchingSnippet ? matchingSnippet.code : (issue.snippet ?? '');
          return generateFix(issue, snippet);
        }),
      );

      fixes.push(...fixResults);

      // Mark issues that received a fix attempt as fixable
      const fixableIds = new Set(fixableIssues.map((i) => i.id));
      for (const issue of allIssues) {
        if (fixableIds.has(issue.id)) {
          issue.fixable = true;
        }
      }
    }

    // Step 6: Persist and complete
    await persistIssues(scanId, allIssues);
    await updateScanStatus(scanId, 'complete', {
      score,
      llm_count: llmAuthIssues.length + llmDeploymentIssues.length,
      static_count: payload.staticFindings.length,
      completed_at: new Date().toISOString(),
    });

    return { status: 'complete', scanId, score, fixCount: fixes.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Scan ${scanId} failed: ${message}`);
    await updateScanStatus(scanId, 'failed', { error_message: message });
    throw err;
  }
});
