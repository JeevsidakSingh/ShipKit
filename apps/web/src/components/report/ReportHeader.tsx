'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import type { ScanScore, Plan } from '@shipkit/types';
import { cn } from '@/lib/utils';
import { ShareButton } from './ShareButton';
import { ExportMenu } from './ExportMenu';

interface Props {
  repoName: string;
  repoUrl: string;
  scannedAt: string;
  score: ScanScore;
  scanId: string;
  plan: Plan;
}

/**
 * Formats an ISO timestamp as a human-readable relative time string.
 * @param iso - ISO 8601 timestamp string
 * @returns e.g. "2 minutes ago", "3 hours ago", "1 day ago"
 */
function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const seconds = Math.floor(diffMs / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/**
 * Returns the Tailwind text-colour class for a score grade.
 * @param grade - The scan score grade band
 * @returns A Tailwind colour class string
 */
function gradeColour(grade: ScanScore['grade']): string {
  switch (grade) {
    case 'ship-ready':
      return 'text-green-600';
    case 'needs-fixes':
      return 'text-amber-500';
    case 'critical-blockers':
      return 'text-red-600';
  }
}

/**
 * Returns a human-readable label for a score grade band.
 * @param grade - The scan score grade band
 * @returns Display label string
 */
function gradeLabel(grade: ScanScore['grade']): string {
  switch (grade) {
    case 'ship-ready':
      return 'Ship Ready';
    case 'needs-fixes':
      return 'Needs Fixes';
    case 'critical-blockers':
      return 'Critical Blockers';
  }
}

/**
 * Sticky report header that shows repo info, score, and action buttons.
 * Collapses to a compact single-row bar once the user scrolls past 80px.
 *
 * @param props.repoName - Short "owner/repo" display name
 * @param props.repoUrl - Full GitHub URL to link to
 * @param props.scannedAt - ISO timestamp of when the scan was created
 * @param props.score - Computed scan score object
 * @param props.scanId - UUID used for sharing / exporting
 * @param props.plan - User's subscription plan (controls export options)
 * @returns A sticky header element
 */
export function ReportHeader({ repoName, repoUrl, scannedAt, score, scanId, plan }: Props) {
  const router = useRouter();
  const [scrolled, setScrolled] = React.useState(false);
  const [rescanning, setRescanning] = React.useState(false);

  React.useEffect(() => {
    /**
     * Updates the scrolled state based on vertical scroll position.
     */
    function handleScroll(): void {
      setScrolled(window.scrollY > 80);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  /**
   * POSTs to /api/scan with the original repoUrl and redirects to the new scan's progress page.
   */
  async function handleRescan(): Promise<void> {
    setRescanning(true);
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl }),
      });

      if (!res.ok) {
        throw new Error(`Rescan request failed: ${res.status}`);
      }

      const data = (await res.json()) as { scanId: string };
      router.push(`/scan/${data.scanId}/progress`);
    } catch {
      setRescanning(false);
    }
  }

  const colour = gradeColour(score.grade);
  const label = gradeLabel(score.grade);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full border-b bg-white shadow-sm transition-all duration-200',
      )}
    >
      {scrolled ? (
        /* Compact bar */
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex-shrink-0 text-sm font-bold tracking-tight text-gray-900">
              ShipKit
            </Link>
            <span className="text-gray-300">/</span>
            <span className="truncate text-sm text-gray-600">{repoName}</span>
          </div>

          <div className="flex flex-shrink-0 items-center gap-3">
            {/* Compact score badge */}
            <span className={cn('text-lg font-bold tabular-nums', colour)}>
              {score.overall}
            </span>
            <ShareButton scanId={scanId} />
            <ExportMenu scanId={scanId} plan={plan} />
          </div>
        </div>
      ) : (
        /* Expanded view */
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          {/* Row 1 */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/" className="flex-shrink-0 text-base font-bold tracking-tight text-gray-900">
                ShipKit
              </Link>
              <span className="text-gray-300">/</span>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-sm font-medium text-gray-700 hover:underline"
              >
                {repoName}
              </a>
              <span className="flex-shrink-0 text-xs text-gray-400">
                Scanned {timeAgo(scannedAt)}
              </span>
            </div>

            <div className="flex flex-shrink-0 items-center gap-2">
              <ShareButton scanId={scanId} />

              <button
                type="button"
                disabled={rescanning}
                onClick={() => { void handleRescan(); }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5',
                  'text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50',
                  'focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                )}
              >
                <RefreshCw className={cn('h-4 w-4', rescanning && 'animate-spin')} />
                {rescanning ? 'Scanning…' : 'Re-scan'}
              </button>

              <ExportMenu scanId={scanId} plan={plan} />
            </div>
          </div>

          {/* Row 2 — score badge */}
          <div className="mt-2 flex items-baseline gap-2">
            <span className={cn('text-5xl font-extrabold tabular-nums', colour)}>
              {score.overall}
            </span>
            <span className={cn('text-sm font-semibold', colour)}>{label}</span>
          </div>
        </div>
      )}
    </header>
  );
}
