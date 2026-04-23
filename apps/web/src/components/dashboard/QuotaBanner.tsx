'use client';

import * as React from 'react';
import Link from 'next/link';
import type { User } from '@shipkit/types';
import { PLAN_QUOTAS } from '@shipkit/types';

interface QuotaBannerProps {
  user: User;
}

/**
 * Displays the user's current scan quota usage and plan info.
 * Free users see an upgrade CTA; paid users see a billing management link.
 * @param props.user Authenticated user object
 * @returns Quota banner element
 */
export function QuotaBanner({ user }: QuotaBannerProps) {
  const quota = PLAN_QUOTAS[user.plan];
  const resetDate = new Date(user.quotaResetAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const planLabel =
    user.plan === 'free'
      ? 'Free'
      : user.plan === 'one_time'
        ? 'One-Time'
        : user.plan === 'pro'
          ? 'Pro'
          : 'Team';

  const isUnlimited = user.plan === 'pro' || user.plan === 'team';
  const usageLabel = isUnlimited
    ? `${user.scansThisMonth} / unlimited`
    : `${user.scansThisMonth} of ${quota} free scans used`;

  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <span className="font-medium text-foreground">{planLabel} plan</span>
        <span className="text-muted-foreground">{usageLabel}</span>
        <span className="text-muted-foreground">Resets {resetDate}</span>
      </div>

      <div>
        {user.plan === 'free' ? (
          <Link
            href="/pricing"
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Upgrade
          </Link>
        ) : (
          <Link
            href="/settings"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Manage Billing
          </Link>
        )}
      </div>
    </div>
  );
}
