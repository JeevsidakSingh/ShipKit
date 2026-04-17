import type { Issue } from './issue.js';
import type { Fix } from './fix.js';
import type { Framework } from './payload.js';

export type ScanStatus = 'pending' | 'running' | 'complete' | 'failed';

export type ScoreGrade = 'ship-ready' | 'needs-fixes' | 'critical-blockers';

export interface ScanScore {
  overall: number; // 0-100
  grade: ScoreGrade;
  breakdown: Record<string, number>; // category -> weighted score
}

export interface ScanResult {
  id: string;
  repoUrl: string;
  framework: Framework;
  status: ScanStatus;
  score: ScanScore;
  issues: Issue[];
  fixes: Fix[];
  createdAt: string;
  completedAt?: string;
}
