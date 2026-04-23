'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Issue, GeneratedFix } from '@shipkit/types';
import { SeverityBadge } from './SeverityBadge';
import { FileLocation } from './FileLocation';
import { FixPanel } from './fix/FixPanel';

interface Props {
  issue: Issue;
  /** GeneratedFix for this issue, if one exists */
  fix?: GeneratedFix | undefined;
  /** UUID of the parent scan — required when fix is provided */
  scanId?: string | undefined;
  repoUrl?: string | undefined;
  isExpanded: boolean;
  onToggle: () => void;
  onFlagFalsePositive: () => void;
}

/**
 * Collapsible card showing a single issue. Header is always visible; body reveals on expand.
 * @param issue The issue to display
 * @param repoUrl Optional GitHub repo base URL passed to FileLocation for linking
 * @param isExpanded Whether the card body is currently visible
 * @param onToggle Callback to toggle expanded state
 * @param onFlagFalsePositive Callback triggered when user clicks "Flag as false positive"
 * @returns Issue card element
 */
export function IssueCard({ issue, fix, scanId, repoUrl, isExpanded, onToggle, onFlagFalsePositive }: Props) {
  return (
    <div className="mb-2 rounded-lg border border-slate-200 bg-white transition-shadow hover:shadow-sm">
      {/* Header — always visible */}
      <button
        type="button"
        className="flex w-full cursor-pointer items-center gap-3 p-4 text-left"
        aria-expanded={isExpanded}
        onClick={onToggle}
      >
        <SeverityBadge severity={issue.severity} />

        <span className="flex-1 text-sm font-medium text-slate-800">{issue.title}</span>

        <FileLocation file={issue.file} line={issue.line} repoUrl={repoUrl} />

        <span className="ml-2 shrink-0 text-slate-400">
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {/* Body — shown when expanded */}
      {isExpanded && (
        <div className="border-t border-slate-100 p-4 pt-3">
          <p className="text-sm text-slate-600">{issue.description}</p>

          {issue.fixable && fix && scanId && (
            <div className="mt-3">
              <FixPanel fix={fix} scanId={scanId} />
            </div>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFlagFalsePositive();
              }}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors"
            >
              Flag as false positive
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
