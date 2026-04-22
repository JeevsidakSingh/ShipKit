'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Plan } from '@shipkit/types';
import { cn } from '@/lib/utils';

interface Props {
  fixCount: number;
  plan: Plan;
}

const DISMISSED_KEY = 'shipkit-upgrade-banner-dismissed';

/**
 * Amber upgrade prompt shown to free users when auto-fixable issues exist.
 * Hidden permanently once dismissed (persisted to localStorage).
 * @param fixCount Number of issues with available auto-fix PRs
 * @param plan Current user plan
 * @returns Upgrade banner element or null
 */
export function UpgradeBanner({ fixCount, plan }: Props) {
  const [dismissed, setDismissed] = React.useState(false);

  // Read localStorage only after mount to avoid SSR mismatch.
  React.useEffect(() => {
    if (localStorage.getItem(DISMISSED_KEY) === 'true') {
      setDismissed(true);
    }
  }, []);

  if (plan !== 'free' || fixCount === 0 || dismissed) {
    return null;
  }

  function handleDismiss() {
    localStorage.setItem(DISMISSED_KEY, 'true');
    setDismissed(true);
  }

  const pluralised = `${fixCount} issue${fixCount !== 1 ? 's have' : ' has'} auto-fix PRs available`;

  return (
    <div
      className={cn(
        'relative rounded-lg border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4',
      )}
      role="alert"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss upgrade banner"
        className="absolute right-3 top-3 text-amber-500 hover:text-amber-700"
      >
        &times;
      </button>

      <div className="flex items-start gap-3 pr-6">
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-white"
          aria-hidden="true"
        >
          !
        </span>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-amber-900">{pluralised}</p>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/pricing"
              className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
            >
              Unlock fixes — $99 one-time
            </Link>
            <Link
              href="/pricing"
              className="rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50"
            >
              $29/mo Pro
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
