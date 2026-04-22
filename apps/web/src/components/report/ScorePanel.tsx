'use client';

import * as React from 'react';
import type { ScanScore } from '@shipkit/types';
import { cn } from '@/lib/utils';
import { ScoreGauge } from './ScoreGauge';
import { CategoryGrades } from './CategoryGrades';

interface Props {
  score: ScanScore;
  activeCategory?: string | null;
  onCategoryClick: (cat: string | null) => void;
}

const GRADE_CONFIG: Record<
  ScanScore['grade'],
  { label: string; className: string }
> = {
  'ship-ready': {
    label: 'Ship-Ready',
    className: 'text-green-600',
  },
  'needs-fixes': {
    label: 'Needs Fixes',
    className: 'text-amber-500',
  },
  'critical-blockers': {
    label: 'Critical Blockers',
    className: 'text-red-600',
  },
};

/**
 * Top-level score summary card: animated gauge, numeric score, traffic-light label, and category grades.
 * @param score Computed scan score with grade and category breakdown
 * @param activeCategory Currently selected category filter
 * @param onCategoryClick Callback to change the active category filter
 * @returns Score panel card element
 */
export function ScorePanel({ score, activeCategory, onCategoryClick }: Props) {
  const config = GRADE_CONFIG[score.grade];

  return (
    <section className="rounded-xl border bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-1">
          <ScoreGauge score={score.overall} size={160} />
          <p className="text-2xl font-bold tabular-nums text-slate-800">
            {score.overall}
            <span className="text-base font-medium text-slate-400">/100</span>
          </p>
        </div>

        <div className="flex flex-1 flex-col gap-4">
          <p className={cn('text-xl font-semibold', config.className)}>
            {config.label}
          </p>
          <CategoryGrades
            breakdown={score.breakdown}
            activeCategory={activeCategory}
            onCategoryClick={onCategoryClick}
          />
        </div>
      </div>
    </section>
  );
}
