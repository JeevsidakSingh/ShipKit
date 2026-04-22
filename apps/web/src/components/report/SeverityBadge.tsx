import * as React from 'react';
import { cn } from '@/lib/utils';
import type { Severity } from '@shipkit/types';

interface Props {
  severity: Severity;
}

const SEVERITY_CLASSES: Record<Severity, string> = {
  critical: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
};

/**
 * Colored pill badge displaying issue severity level.
 * @param severity The issue severity
 * @returns Inline severity badge element
 */
export function SeverityBadge({ severity }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
        SEVERITY_CLASSES[severity],
      )}
    >
      {severity.toUpperCase()}
    </span>
  );
}
