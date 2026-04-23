'use client';

import type { GeneratedFix } from '@shipkit/types';
import { ConfidenceBadge } from './ConfidenceBadge';
import { DiffViewer } from './DiffViewer';
import { ApplyFixButton } from './ApplyFixButton';

interface UnlockedFixPanelProps {
  /** The full fix for a paid user */
  fix: GeneratedFix;
  /** UUID of the parent scan */
  scanId: string;
  /** Optional callback to dismiss the panel */
  onDismiss?: (() => void) | undefined;
}

/**
 * Renders the full diff + warnings + apply controls for paid-plan users.
 * @param fix GeneratedFix object
 * @param scanId Parent scan UUID
 * @param onDismiss Optional dismiss callback
 * @returns Unlocked fix panel element
 */
export function UnlockedFixPanel({ fix, scanId, onDismiss }: UnlockedFixPanelProps) {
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

      {/* Full diff */}
      {fix.patch && (
        <div className="mb-3 rounded overflow-hidden border border-slate-200">
          <DiffViewer patch={fix.patch} />
        </div>
      )}

      {/* Warnings callout */}
      {fix.warnings.length > 0 && (
        <div className="mb-3 rounded border border-amber-200 bg-amber-50 p-3">
          <p className="mb-1 font-medium text-amber-800">Review before applying</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {fix.warnings.map((warning, i) => (
              <li key={i} className="text-amber-700">
                {warning}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Additional steps callout */}
      {fix.additionalSteps.length > 0 && (
        <div className="mb-3 rounded border border-blue-200 bg-blue-50 p-3">
          <p className="mb-1 font-medium text-blue-800">Additional steps</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {fix.additionalSteps.map((step, i) => (
              <li key={i} className="text-blue-700">
                {step}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3">
        {/* fix.id is the DB row UUID; falls back to issueId until worker returns it */}
        <ApplyFixButton fixId={fix.id ?? fix.issueId} scanId={scanId} />
        {onDismiss && (
          <button
            type="button"
            data-testid="dismiss-button"
            onClick={onDismiss}
            className="text-xs text-slate-400 hover:text-slate-600"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
