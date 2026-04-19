import { supabase } from './supabase';
import type { GeneratedFix } from '../llm/fix';

/** Row shape returned from the `fixes` Supabase table */
export interface DbFix {
  id: string;
  issue_id: string;
  patch: string | null;
  description: string;
  confidence: number;
  warnings: string[];
  additional_steps: string[];
  fix_type: string;
  status: string;
  applied_at: string | null;
  created_at: string;
}

/**
 * Inserts a generated fix into the fixes table.
 * @param fix - The GeneratedFix returned by the LLM
 * @param issueId - UUID of the issue this fix addresses
 * @returns The inserted fix row
 */
export async function persistFix(fix: GeneratedFix, issueId: string): Promise<DbFix> {
  const { data, error } = await supabase
    .from('fixes')
    .insert({
      issue_id: issueId,
      patch: fix.patch,
      description: fix.description,
      confidence: fix.confidence,
      warnings: fix.warnings,
      additional_steps: fix.additionalSteps,
      fix_type: fix.type,
      status: 'pending',
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to persist fix: ${error.message}`);
  return data as DbFix;
}

/**
 * Fetches all fixes for issues belonging to a given scan.
 * @param scanId - UUID of the scan
 * @returns Array of fix rows joined through the issues table
 */
export async function getFixesByScan(scanId: string): Promise<DbFix[]> {
  const { data, error } = await supabase
    .from('fixes')
    .select('*, issues!inner(scan_id)')
    .eq('issues.scan_id', scanId);

  if (error) throw new Error(`Failed to fetch fixes: ${error.message}`);
  return (data as DbFix[]) ?? [];
}

/**
 * Fetches issues by their IDs, scoped to a specific scan for ownership enforcement.
 * @param issueIds - Array of issue UUIDs to fetch
 * @param scanId - UUID of the scan they must belong to
 * @returns Array of matching issue rows
 */
export async function getIssuesByIds(
  issueIds: string[],
  scanId: string,
): Promise<{ id: string; message: string; explanation: string | null; severity: string; file_path: string | null; line_number: number | null }[]> {
  const { data, error } = await supabase
    .from('issues')
    .select('id, message, explanation, severity, file_path, line_number')
    .eq('scan_id', scanId)
    .in('id', issueIds);

  if (error) throw new Error(`Failed to fetch issues: ${error.message}`);
  return data ?? [];
}

/**
 * Marks a fix as applied and records the timestamp.
 * @param fixId - UUID of the fix to update
 */
export async function markFixApplied(fixId: string): Promise<DbFix> {
  const { data, error } = await supabase
    .from('fixes')
    .update({ status: 'applied', applied_at: new Date().toISOString() })
    .eq('id', fixId)
    .select()
    .single();

  if (error) throw new Error(`Failed to mark fix applied: ${error.message}`);
  return data as DbFix;
}
