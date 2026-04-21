'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';

interface Props {
  scanId: string;
}

/**
 * Fallback UI shown when a scan is taking longer than the expected 90-second window.
 * Offers the user a way to wait or request email notification.
 * @param scanId The current scan ID, used in the mailto link subject
 * @returns Timeout warning panel
 */
export function TimeoutHandler({ scanId }: Props) {
  return (
    <div className="rounded-lg border border-yellow-800 bg-yellow-950/30 p-4">
      <h3 className="mb-2 text-sm font-semibold text-yellow-300">
        Taking longer than expected…
      </h3>
      <p className="mb-4 text-sm text-zinc-400">
        Large repos can take a bit longer. You can keep waiting or get notified by email when the
        report is ready.
      </p>
      <div className="flex gap-3">
        {/* "Keep waiting" has no action — parent controls visibility of this component */}
        <Button variant="outline" size="sm" onClick={() => undefined}>
          Keep waiting
        </Button>
        <a
          href={`mailto:?subject=ShipKit scan ${scanId} complete`}
          className="inline-flex items-center justify-center rounded-md border border-zinc-700 bg-transparent px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors"
        >
          Email me when done
        </a>
      </div>
    </div>
  );
}
