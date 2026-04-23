'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { toast } from '@/components/ui/toast';

interface ApplyFixButtonProps {
  /** UUID of the fix to apply */
  fixId: string;
  /** UUID of the scan — used to invalidate related queries on success */
  scanId: string;
}

/**
 * Button that POSTs to /api/v1/fix/apply and invalidates the scan + issues queries.
 * Shows a loading state while the request is in-flight.
 * @param fixId UUID of the fix to apply
 * @param scanId UUID of the parent scan
 * @returns Submit button element
 */
export function ApplyFixButton({ fixId, scanId }: ApplyFixButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const queryClient = useQueryClient();

  async function handleApply() {
    setIsPending(true);
    try {
      const res = await fetch('/api/v1/fix/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fixId }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { message?: string };
        throw new Error(body.message ?? `Request failed with status ${res.status}`);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.scan(scanId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.scanIssues(scanId) }),
      ]);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to apply fix');
    } finally {
      setIsPending(false);
    }
  }

  return (
    <button
      type="button"
      data-testid="apply-fix-button"
      disabled={isPending}
      onClick={handleApply}
      className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
    >
      {isPending ? 'Applying…' : 'Apply Fix'}
    </button>
  );
}
