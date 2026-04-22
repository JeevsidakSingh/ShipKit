'use client';

import * as React from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { Issue, Severity, Category } from '@shipkit/types';

interface Props {
  issues: Issue[];
  activeSeverity: string | null;
  activeCategory: string | null;
}

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low'];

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
 * Filter bar with severity tabs and category dropdown. Reflects state in URL query params.
 * @param issues Full list of issues (used for computing counts)
 * @param activeSeverity Currently active severity filter from URL, or null for "All"
 * @param activeCategory Currently active category filter from URL, or null for "All"
 * @returns Filter bar element
 */
export function IssueFilterBar({ issues, activeSeverity, activeCategory }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  /**
   * Updates a single URL query param, preserving all others.
   * @param key The param key to update
   * @param value The value to set, or null to remove the param
   */
  function updateParams(key: string, value: string | null): void {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    const qs = params.toString();
    router.push(pathname + (qs ? `?${qs}` : ''));
  }

  const allCount = issues.length;
  const severityCounts = SEVERITIES.reduce<Record<Severity, number>>(
    (acc, sev) => {
      acc[sev] = issues.filter((i) => i.severity === sev).length;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 },
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Severity tabs */}
      <div className="flex gap-1 flex-wrap">
        {/* "All" tab */}
        <button
          type="button"
          onClick={() => updateParams('severity', null)}
          className={[
            'rounded-md px-3 py-1.5 text-sm transition-colors',
            activeSeverity === null
              ? 'bg-slate-800 text-white font-bold'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
          ].join(' ')}
        >
          All ({allCount})
        </button>

        {SEVERITIES.map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => updateParams('severity', sev)}
            className={[
              'rounded-md px-3 py-1.5 text-sm capitalize transition-colors',
              activeSeverity === sev
                ? 'bg-slate-800 text-white font-bold'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            ].join(' ')}
          >
            {sev.charAt(0).toUpperCase() + sev.slice(1)} ({severityCounts[sev]})
          </button>
        ))}
      </div>

      {/* Category dropdown */}
      <select
        value={activeCategory ?? ''}
        onChange={(e) => updateParams('category', e.target.value || null)}
        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
        aria-label="Filter by category"
      >
        <option value="">All Categories</option>
        {CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat.charAt(0).toUpperCase() + cat.slice(1)}
          </option>
        ))}
      </select>
    </div>
  );
}
