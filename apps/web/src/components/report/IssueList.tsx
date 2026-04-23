import * as React from 'react';
import type { Issue, GeneratedFix, Severity } from '@shipkit/types';
import { IssueCard } from './IssueCard';

interface Props {
  issues: Issue[];
  /** All fixes for the scan, keyed by issueId */
  fixes?: GeneratedFix[] | undefined;
  /** UUID of the parent scan — forwarded to FixPanel */
  scanId?: string | undefined;
  repoUrl?: string | undefined;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
  onFlagFalsePositive: (id: string) => void;
}

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/**
 * Sorted list of IssueCard components. Issues are ordered critical → high → medium → low,
 * with secondary sort by category name.
 * @param issues Array of issues to render
 * @param repoUrl Optional GitHub repo base URL passed to each IssueCard
 * @param expandedIds Set of issue IDs that are currently expanded
 * @param onToggle Callback when an issue card is toggled
 * @param onFlagFalsePositive Callback when the false-positive flag is triggered for an issue
 * @returns Ordered list of issue cards, or an empty-state message
 */
export function IssueList({ issues, fixes, scanId, repoUrl, expandedIds, onToggle, onFlagFalsePositive }: Props) {
  const fixByIssueId = React.useMemo(() => {
    const map = new Map<string, GeneratedFix>();
    for (const fix of fixes ?? []) {
      map.set(fix.issueId, fix);
    }
    return map;
  }, [fixes]);
  if (issues.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-slate-500">
        No issues match your filters
      </div>
    );
  }

  const sorted = [...issues].sort((a, b) => {
    const severityDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (severityDiff !== 0) return severityDiff;
    return a.category.localeCompare(b.category);
  });

  return (
    <div>
      {sorted.map((issue) => (
        <IssueCard
          key={issue.id}
          issue={issue}
          fix={fixByIssueId.get(issue.id)}
          scanId={scanId}
          repoUrl={repoUrl}
          isExpanded={expandedIds.has(issue.id)}
          onToggle={() => onToggle(issue.id)}
          onFlagFalsePositive={() => onFlagFalsePositive(issue.id)}
        />
      ))}
    </div>
  );
}
