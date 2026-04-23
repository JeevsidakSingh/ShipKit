'use client';

import { Lock } from 'lucide-react';
import type { GeneratedFix } from '@shipkit/types';
import { ConfidenceBadge } from './ConfidenceBadge';
import { DiffViewer } from './DiffViewer';

interface LockedFixPanelProps {
  /** The fix to preview (partially) */
  fix: GeneratedFix;
  /** UUID of the parent scan — used in upgrade CTA hrefs */
  scanId: string;
}

/** Number of diff lines visible before blurring the rest */
const PREVIEW_LINES = 3;

/**
 * Renders a gated fix preview for free-plan users.
 * Shows the first 3 diff lines clearly and blurs the rest behind upgrade CTAs.
 * @param fix GeneratedFix object
 * @param scanId Parent scan UUID for CTA query params
 * @returns Locked fix panel element
 */
export function LockedFixPanel({ fix, scanId }: LockedFixPanelProps) {
  const allLines = fix.patch ? fix.patch.split('\n') : [];
  const visibleLines = allLines.slice(0, PREVIEW_LINES);
  const hiddenLines = allLines.slice(PREVIEW_LINES);
  const hiddenCount = hiddenLines.length;

  return (
    <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
      {/* Header row */}
      <div className="flex items-center gap-2 mb-2">
        <span className="flex-1 font-medium text-slate-700">{fix.description}</span>
        <ConfidenceBadge confidence={fix.confidence} />
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
          {fix.type}
        </span>
      </div>

      {/* Diff preview */}
      {fix.patch && (
        <div className="mb-3 rounded overflow-hidden border border-slate-200">
          {/* Visible lines */}
          <DiffViewer patch={visibleLines.join('\n')} />

          {/* Blurred remainder */}
          {hiddenCount > 0 && (
            <>
              <div
                style={{ filter: 'blur(4px)' }}
                aria-hidden="true"
                data-testid="blurred-lines"
              >
                <DiffViewer patch={hiddenLines.join('\n')} />
              </div>
              <div className="flex items-center gap-1.5 border-t border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-400">
                <Lock className="h-3 w-3" />
                <span>{hiddenCount} more lines hidden</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Upgrade CTAs */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          href={`/pricing?intent=fix&scanId=${scanId}&plan=one_time`}
          data-testid="cta-one-time"
          className="rounded bg-blue-600 px-3 py-1.5 text-center text-sm font-medium text-white hover:bg-blue-700"
        >
          Unlock this fix — $99
        </a>
        <a
          href={`/pricing?intent=fix&scanId=${scanId}&plan=pro`}
          data-testid="cta-pro"
          className="rounded border border-blue-600 px-3 py-1.5 text-center text-sm font-medium text-blue-600 hover:bg-blue-50"
        >
          Unlock all fixes — $29/mo
        </a>
      </div>
    </div>
  );
}
