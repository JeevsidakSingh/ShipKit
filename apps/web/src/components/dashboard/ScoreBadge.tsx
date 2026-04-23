'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface ScoreBadgeProps {
  score: number;
  scanId: string;
}

/**
 * Returns Tailwind color classes based on score threshold.
 * >= 80: green, 50-79: amber, < 50: red
 * @param score Numeric score 0-100
 * @returns Tailwind class string for text + background
 */
function scoreColorClasses(score: number): string {
  if (score >= 80) return 'bg-green-100 text-green-500';
  if (score >= 50) return 'bg-amber-100 text-amber-600';
  return 'bg-red-100 text-red-600';
}

/**
 * Compact colored pill showing the scan score.
 * Clicking navigates to the full report for that scan.
 * @param props.score Numeric score 0-100
 * @param props.scanId UUID of the scan (used for the report link)
 * @returns Anchor element styled as a pill badge
 */
export function ScoreBadge({ score, scanId }: ScoreBadgeProps) {
  return (
    <Link
      href={`/scan/${scanId}`}
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-opacity hover:opacity-80',
        scoreColorClasses(score),
      )}
    >
      {score}
    </Link>
  );
}
