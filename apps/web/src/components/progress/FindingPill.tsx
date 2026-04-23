'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface FindingPillProps {
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  /** If set, wraps the pill in an anchor tag for post-completion navigation */
  href?: string | undefined;
}

/** Maps severity to Tailwind badge colour classes */
const SEVERITY_COLORS: Record<FindingPillProps['severity'], string> = {
  critical: 'bg-red-900/60 text-red-300 border-red-700',
  high: 'bg-orange-900/60 text-orange-300 border-orange-700',
  medium: 'bg-yellow-900/60 text-yellow-300 border-yellow-700',
  low: 'bg-zinc-800 text-zinc-300 border-zinc-700',
};

/**
 * Compact pill displaying a single scan finding with its severity.
 * Optionally wraps in an anchor for linking post-completion.
 * @param severity Issue severity level
 * @param message Issue message, truncated to 60 characters
 * @param href Optional link target
 * @returns Finding pill element (div or anchor)
 */
export function FindingPill({ severity, message, href }: FindingPillProps) {
  const inner = (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs bg-zinc-900 border-zinc-800">
      <span
        className={cn(
          'shrink-0 rounded px-1.5 py-0.5 font-semibold uppercase tracking-wide text-[10px] border',
          SEVERITY_COLORS[severity],
        )}
      >
        {severity}
      </span>
      <span className="text-zinc-300 truncate">{message}</span>
    </div>
  );

  if (href) {
    return (
      <a href={href} className="block hover:opacity-80 transition-opacity">
        {inner}
      </a>
    );
  }

  return <div>{inner}</div>;
}
