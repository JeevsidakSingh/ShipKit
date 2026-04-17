import type { Issue } from './issue.js';

export type Framework =
  | 'nextjs'
  | 'react'
  | 'express'
  | 'fastify'
  | 'nestjs'
  | 'unknown';

export interface ScanPayload {
  repoUrl: string;
  framework: Framework;
  staticIssues: Issue[];
  snippets: Record<string, string>; // file path -> snippet (max 800 chars each)
  metadata: RepoMetadata;
}

export interface RepoMetadata {
  hasDockerfile: boolean;
  hasVercelJson: boolean;
  hasEnvExample: boolean;
  hasEnvCommitted: boolean;
  packageCount: number;
  fileCount: number;
  scannedAt: string; // ISO 8601
}
