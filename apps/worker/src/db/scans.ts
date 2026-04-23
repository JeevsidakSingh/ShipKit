import { supabase } from './supabase';
import type { Issue, ScanStatus } from '@shipkit/types';
import type { ScanPayload } from '@shipkit/types';

/** Row shape returned from the `scans` Supabase table */
export interface DbScan {
  id: string;
  user_id: string;
  repo_url: string;
  repo_name: string;
  framework: string;
  status: ScanStatus;
  score: number | null;
  static_count: number;
  llm_count: number;
  error_message: string | null;
  llm_tokens_used: number;
  created_at: string;
  completed_at: string | null;
}

/** Row shape returned from the `issues` Supabase table */
export interface DbIssueRow {
  id: string;
  scan_id: string;
  category: string;
  severity: string;
  rule_id: string | null;
  file_path: string | null;
  line_number: number | null;
  message: string;
  explanation: string | null;
  confidence: number | null;
  source: string;
  is_false_positive: boolean;
  created_at: string;
}

/**
 * Creates a new scan record with status 'queued'.
 * @param payload - The ScanPayload received from the CLI
 * @param userId - Authenticated user ID from Supabase
 * @returns The inserted scan row
 */
export async function createScan(payload: ScanPayload, userId: string): Promise<DbScan> {
  const { data, error } = await supabase
    .from('scans')
    .insert({
      id: payload.scanId,
      user_id: userId,
      repo_url: payload.repoUrl,
      repo_name: payload.repoName,
      framework: payload.framework,
      status: 'queued',
      llm_tokens_used: 0,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create scan: ${error.message}`);
  return data as DbScan;
}

/**
 * Fetches a scan by ID, enforcing user ownership.
 * @param scanId - UUID of the scan to fetch
 * @param userId - Must match the scan's user_id
 * @returns The scan row, or null if not found / owned by another user
 */
export async function getScan(scanId: string, userId: string): Promise<DbScan | null> {
  const { data, error } = await supabase
    .from('scans')
    .select('*')
    .eq('id', scanId)
    .eq('user_id', userId)
    .single();

  if (error?.code === 'PGRST116') return null;
  if (error) throw new Error(`Failed to fetch scan: ${error.message}`);
  return (data as DbScan) ?? null;
}

/**
 * Updates a scan's status and optionally writes result fields.
 * @param scanId - UUID of the scan to update
 * @param status - New lifecycle state
 * @param result - Optional fields to merge (score, error_message, etc.)
 */
export async function updateScanStatus(
  scanId: string,
  status: ScanStatus,
  result?: {
    score?: number;
    error_message?: string;
    llm_tokens_used?: number;
    static_count?: number;
    llm_count?: number;
    completed_at?: string;
  },
): Promise<void> {
  const { error } = await supabase
    .from('scans')
    .update({ status, ...result })
    .eq('id', scanId);

  if (error) throw new Error(`Failed to update scan status: ${error.message}`);
}

/**
 * Persists a batch of issues for a completed scan.
 * @param scanId - UUID of the owning scan
 * @param issues - Issue objects from the analysis result
 */
export async function persistIssues(scanId: string, issues: Issue[]): Promise<void> {
  if (issues.length === 0) return;

  const rows = issues.map((issue) => ({
    id: issue.id,
    scan_id: scanId,
    category: issue.category,
    severity: issue.severity,
    rule_id: null,
    file_path: issue.file,
    line_number: issue.line ?? null,
    message: issue.title,
    explanation: issue.description,
    confidence: null,
    source: 'static',
    is_false_positive: issue.is_false_positive ?? false,
  }));

  const { error } = await supabase.from('issues').insert(rows);
  if (error) throw new Error(`Failed to persist issues: ${error.message}`);
}

/**
 * Fetches all scans for a given user, ordered newest first.
 * @param userId - Authenticated user ID from Supabase
 * @returns Array of scan rows belonging to the user
 */
export async function getScansByUser(userId: string): Promise<DbScan[]> {
  const { data, error } = await supabase
    .from('scans')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to fetch scans: ${error.message}`);
  return (data as DbScan[]) ?? [];
}

/**
 * Fetches all issues for a given scan.
 * @param scanId - UUID of the scan
 * @returns Array of issue rows
 */
export async function getIssuesByScan(scanId: string): Promise<DbIssueRow[]> {
  const { data, error } = await supabase
    .from('issues')
    .select('*')
    .eq('scan_id', scanId);

  if (error) throw new Error(`Failed to fetch issues: ${error.message}`);
  return (data as DbIssueRow[]) ?? [];
}
