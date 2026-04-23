'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ScanResult } from '@shipkit/types';
import { ScoreBadge } from './ScoreBadge';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface ScanTableProps {
  scans: ScanResult[];
}

/**
 * Re-scans a repository by POSTing to /api/scan, then navigates to the progress page.
 * @param repoUrl Full GitHub repository URL to re-scan
 * @param router Next.js router for navigation after POST
 * @returns Promise that resolves after navigation
 */
async function submitRescan(repoUrl: string, router: ReturnType<typeof useRouter>): Promise<void> {
  const res = await fetch('/api/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoUrl }),
  });

  if (!res.ok) {
    throw new Error(`Rescan failed: ${res.status}`);
  }

  const data = (await res.json()) as { scanId: string };
  router.push(`/scan/${data.scanId}/progress`);
}

/**
 * Dashboard table listing all of the user's scans.
 * Sorted by createdAt descending (newest first).
 * @param props.scans Array of ScanResult records to display
 * @returns Table element with scan rows
 */
export function ScanTable({ scans }: ScanTableProps) {
  const router = useRouter();
  const [rescanningId, setRescanningId] = React.useState<string | null>(null);

  const sorted = React.useMemo(
    () => [...scans].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [scans],
  );

  /**
   * Handles the re-scan button click for a given scan row.
   * Shows loading state during the POST and resets on error.
   * @param scanId Scan ID used as the loading key
   * @param repoUrl Repository URL to re-scan
   */
  async function handleRescan(scanId: string, repoUrl: string): Promise<void> {
    setRescanningId(scanId);
    try {
      await submitRescan(repoUrl, router);
    } catch {
      setRescanningId(null);
      toast.error('Re-scan failed. Please try again.');
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="min-w-full divide-y divide-border text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Repository</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Score</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Issues</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Fixes</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {sorted.map((scan) => (
            <tr key={scan.id} className="hover:bg-muted/30 transition-colors">
              <td className="px-4 py-3 font-medium text-foreground">
                <Link href={`/scan/${scan.id}`} className="hover:underline">
                  {scan.repoName}
                </Link>
              </td>
              <td className="px-4 py-3">
                {scan.score !== undefined ? (
                  <ScoreBadge score={scan.score.overall} scanId={scan.id} />
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{scan.issues.length}</td>
              <td className="px-4 py-3 text-muted-foreground">{scan.fixes.length}</td>
              <td className="px-4 py-3 text-muted-foreground">
                {new Date(scan.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/scan/${scan.id}`}>View</Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={rescanningId === scan.id}
                    onClick={() => void handleRescan(scan.id, scan.repoUrl)}
                  >
                    {rescanningId === scan.id ? 'Scanning...' : 'Re-scan'}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
