'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import type { Category } from '@shipkit/types';

interface Props {
  breakdown: Record<string, number>;
  activeCategory?: string | null | undefined;
  onCategoryClick: (cat: string | null) => void;
}

const CATEGORIES: Category[] = [
  'secrets',
  'auth',
  'deployment',
  'errors',
  'database',
  'deps',
  'config',
];

/**
 * Maps a numeric score to a letter grade.
 * @param score Numeric score 0-100
 * @returns Letter grade string
 */
export function scoreToGrade(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 45) return 'D';
  return 'F';
}

const GRADE_CLASSES: Record<string, string> = {
  A: 'bg-green-100 text-green-700 border-green-200',
  B: 'bg-blue-100 text-blue-700 border-blue-200',
  C: 'bg-amber-100 text-amber-700 border-amber-200',
  D: 'bg-orange-100 text-orange-700 border-orange-200',
  F: 'bg-red-100 text-red-700 border-red-200',
  '-': 'bg-slate-100 text-slate-400 border-slate-200',
};

/**
 * Row of clickable grade badges for each scan category. Clicking a badge filters to that category;
 * clicking the active badge deselects it.
 * @param breakdown Score breakdown keyed by category name
 * @param activeCategory Currently selected category (if any)
 * @param onCategoryClick Callback with selected category or null when deselecting
 * @returns Category grades row element
 */
export function CategoryGrades({ breakdown, activeCategory, onCategoryClick }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map((cat) => {
        const score = breakdown[cat];
        const grade = score !== undefined ? scoreToGrade(score) : '-';
        const gradeClasses = GRADE_CLASSES[grade] ?? GRADE_CLASSES['-'];
        const isActive = activeCategory === cat;

        return (
          <button
            key={cat}
            type="button"
            onClick={() => onCategoryClick(isActive ? null : cat)}
            className={cn(
              'inline-flex flex-col items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
              gradeClasses,
              isActive && 'ring-2 ring-offset-1',
            )}
          >
            <span className="capitalize">{cat}</span>
            <span className="text-base font-bold leading-none">{grade}</span>
          </button>
        );
      })}
    </div>
  );
}
