'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

/**
 * Empty state shown on the dashboard when the user has no scans yet.
 * @returns Empty state card with CTA to start a scan
 */
export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
      <p className="mb-6 text-sm text-muted-foreground">
        No scans yet. Paste a GitHub URL to get started.
      </p>
      <Button asChild>
        <Link href="/scan">Scan a repo</Link>
      </Button>
    </div>
  );
}
