'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type StepStatus = 'pending' | 'active' | 'done';

interface Step {
  label: string;
  status: StepStatus;
  detail?: string;
}

interface Props {
  steps: Step[];
}

/**
 * Renders a vertical list of scan pipeline steps with status indicators.
 * Pending steps show a grey circle, active steps an animated spinner, done steps a green checkmark.
 * @param steps Array of step definitions with label, status, and optional detail
 * @returns Ordered step tracker UI
 */
export function StepTracker({ steps }: Props) {
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={step.label} className="flex items-center gap-3">
          <span
            className={cn(
              'text-lg leading-none select-none',
              step.status === 'done' && 'text-green-400',
              step.status === 'active' && 'text-blue-400 animate-spin inline-block',
              step.status === 'pending' && 'text-zinc-500',
            )}
            aria-hidden="true"
          >
            {step.status === 'done' && '✓'}
            {step.status === 'active' && '⟳'}
            {step.status === 'pending' && '○'}
          </span>
          <span
            className={cn(
              'text-sm',
              step.status === 'done' && 'text-zinc-300',
              step.status === 'active' && 'text-white font-medium',
              step.status === 'pending' && 'text-zinc-500',
            )}
          >
            {step.label}
            {step.detail && (
              <span className="ml-2 text-zinc-400 text-xs">{step.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
