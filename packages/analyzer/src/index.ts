// Static analysis engine entry point
// runStaticAnalysis(repoPath) → StaticResult
// Implementation in Phase 1

export interface StaticResult {
  issues: import('@shipkit/types').Issue[];
  metadata: import('@shipkit/types').RepoMetadata;
  framework: import('@shipkit/types').Framework;
}

export async function runStaticAnalysis(_repoPath: string): Promise<StaticResult> {
  throw new Error('Not implemented — Phase 1');
}
