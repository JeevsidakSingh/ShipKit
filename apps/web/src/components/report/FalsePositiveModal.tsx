'use client';

import * as React from 'react';

interface Props {
  issueId: string | null;
  onClose: () => void;
}

type SubmitState = 'idle' | 'submitting' | 'success' | 'error';

/**
 * Modal dialog for flagging an issue as a false positive.
 * POSTs to /api/issues/:id/false-positive and shows a confirmation message on success.
 * @param issueId The issue to flag. When null the modal is hidden.
 * @param onClose Callback to dismiss the modal
 * @returns Modal overlay element, or null when issueId is null
 */
export function FalsePositiveModal({ issueId, onClose }: Props) {
  const [reason, setReason] = React.useState('');
  const [state, setState] = React.useState<SubmitState>('idle');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset local state whenever the modal is opened for a new issue
  React.useEffect(() => {
    if (issueId !== null) {
      setReason('');
      setState('idle');
      setErrorMessage(null);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, [issueId]);

  if (issueId === null) return null;

  /**
   * Submits the false-positive report to the API.
   */
  async function handleSubmit(): Promise<void> {
    setState('submitting');
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/issues/${issueId}/false-positive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => 'Unknown error');
        throw new Error(text || `HTTP ${res.status}`);
      }
      setState('success');
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setState('error');
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  }

  return (
    /* Overlay */
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fp-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Dialog */}
      <div className="mt-32 mx-auto w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <h2 id="fp-modal-title" className="text-base font-semibold text-slate-800">
          Flag as false positive?
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          Let us know if this finding doesn&apos;t apply to your codebase. We&apos;ll review and
          improve our rules.
        </p>

        {state !== 'success' ? (
          <>
            <textarea
              className="mt-4 w-full rounded-md border border-slate-200 p-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 resize-none"
              rows={3}
              placeholder="Why is this a false positive? (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={state === 'submitting'}
            />

            {state === 'error' && errorMessage && (
              <p className="mt-2 text-xs text-red-600">{errorMessage}</p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={state === 'submitting'}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={state === 'submitting'}
                className="rounded-md bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-50 transition-colors"
              >
                {state === 'submitting' ? 'Submitting…' : 'Submit'}
              </button>
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm font-medium text-green-700">
            Thanks, we will review
          </p>
        )}
      </div>
    </div>
  );
}
