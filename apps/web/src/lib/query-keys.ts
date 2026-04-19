/**
 * Centralized React Query key constants.
 * Format: ['noun', id?, filters?]
 *
 * Invalidation strategy:
 * - After rescan:      invalidate ['scan', oldId] + ['scans']
 * - After fix applied: invalidate ['scan', scanId, 'issues'] + ['scan', scanId]
 * - After plan upgrade: invalidate ['user']
 */
export const queryKeys = {
  /** Current authenticated user */
  user: () => ['user'] as const,

  /** Dashboard scan list */
  scans: () => ['scans'] as const,

  /** Single scan by id */
  scan: (scanId: string) => ['scan', scanId] as const,

  /** Issues for a scan */
  scanIssues: (scanId: string) => ['scan', scanId, 'issues'] as const,

  /** Fixes for a scan */
  scanFixes: (scanId: string) => ['scan', scanId, 'fixes'] as const,

  /** Global stats for landing page */
  stats: () => ['stats'] as const,
} as const;
