'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface AnnualToggleProps {
  annual: boolean;
  onChange: (annual: boolean) => void;
}

/**
 * Toggle between monthly and annual billing intervals.
 * The active option receives primary background styling.
 * @param props.annual - Whether annual billing is currently selected
 * @param props.onChange - Callback fired with the new value when the user switches
 * @returns A pill-shaped toggle with "Monthly" and "Annual -20%" options
 */
export function AnnualToggle({ annual, onChange }: AnnualToggleProps) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1">
      <button
        type="button"
        onClick={() => onChange(false)}
        className={cn(
          'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
          !annual
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        Monthly
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        className={cn(
          'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
          annual
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        Annual -20%
      </button>
    </div>
  );
}
