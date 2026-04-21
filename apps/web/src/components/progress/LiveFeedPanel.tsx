'use client';

import * as React from 'react';
import { FindingPill } from './FindingPill';

interface Issue {
  id: string;
  severity: string;
  title: string;
  file?: string;
}

interface Props {
  issues: Issue[];
  scanId: string;
  isComplete: boolean;
}

/**
 * Type guard for valid FindingPill severity values.
 * @param s String to check
 * @returns True if the string is a valid severity level
 */
function isSeverity(s: string): s is 'critical' | 'high' | 'medium' | 'low' {
  return ['critical', 'high', 'medium', 'low'].includes(s);
}

/**
 * Live-updating panel displaying the most recent issues found during a scan.
 * Shows the latest 5 issues newest-first. Links issues to anchors once complete.
 * @param issues All issues discovered so far
 * @param scanId The current scan ID (used for href construction)
 * @param isComplete Whether the scan has finished (enables issue links)
 * @returns Live feed panel element
 */
export function LiveFeedPanel({ issues, scanId, isComplete }: Props) {
  // Show newest 5 first
  const visible = [...issues].reverse().slice(0, 5);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h3 className="mb-3 text-sm font-medium text-zinc-300">Issues found so far:</h3>
      {visible.length === 0 ? (
        <p className="text-sm text-zinc-500 italic">No issues found yet…</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((issue) => (
            <li key={issue.id}>
              <FindingPill
                severity={isSeverity(issue.severity) ? issue.severity : 'low'}
                message={issue.title}
                href={isComplete ? `/scan/${scanId}#issue-${issue.id}` : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
