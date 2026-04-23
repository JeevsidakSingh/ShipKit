'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ScanResultSchema } from '@shipkit/types';
import { queryKeys } from '@/lib/query-keys';
import { useUserContext } from '@/contexts/UserContext';
import { QuotaBanner } from '@/components/dashboard/QuotaBanner';
import { ScanTable } from '@/components/dashboard/ScanTable';
import { EmptyState } from '@/components/dashboard/EmptyState';
import type { ScanResult } from '@shipkit/types';

const ScansResponseSchema = z.object({ scans: z.array(ScanResultSchema) });

/**
 * Fetches the list of scans for the authenticated user from the worker API.
 * Validates the response shape with Zod before returning.
 * @returns Array of ScanResult records
 */
async function fetchScans(): Promise<ScanResult[]> {
  const res = await fetch('/api/v1/scans');
  if (!res.ok) throw new Error(`Failed to load scans: ${res.status}`);
  const json: unknown = await res.json();
  const parsed = ScansResponseSchema.safeParse(json);
  if (!parsed.success) throw new Error('Invalid scans response');
  return parsed.data.scans;
}

/**
 * Client component that renders the main dashboard body.
 * Reads the authenticated user from UserContext and fetches the scan list via React Query.
 * @returns Dashboard content (quota banner + scan table or empty state)
 */
export function DashboardContent() {
  const { user, isLoading: userLoading } = useUserContext();

  const {
    data: scans,
    isLoading: scansLoading,
    isError: scansError,
  } = useQuery<ScanResult[]>({
    queryKey: queryKeys.scans(),
    queryFn: fetchScans,
    retry: 1,
  });

  if (userLoading || scansLoading) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
    );
  }

  if (scansError) {
    return <p className="text-destructive text-sm">Failed to load scans. Try refreshing.</p>;
  }

  const scanList = scans ?? [];

  return (
    <div className="space-y-6">
      {user !== null && (
        <QuotaBanner user={user} />
      )}

      {scanList.length === 0 ? (
        <EmptyState />
      ) : (
        <ScanTable scans={scanList} />
      )}
    </div>
  );
}
