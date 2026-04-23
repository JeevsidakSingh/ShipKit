'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useUserContext } from '@/contexts/UserContext';
import type { Plan } from '@shipkit/types';

/** Maps plan keys to display labels. */
const PLAN_LABELS: Record<Plan, string> = {
  free: 'Free',
  one_time: 'One-Time',
  pro: 'Pro',
  team: 'Team',
};

/**
 * Displays current plan details and a link to the Stripe billing portal.
 * @returns BillingPanel element
 */
export function BillingPanel() {
  const { user } = useUserContext();
  const [isLoadingPortal, setIsLoadingPortal] = React.useState(false);

  const planLabel = PLAN_LABELS[user?.plan ?? 'free'] ?? 'Free';

  const renewalDate = user?.stripeSubId && user?.quotaResetAt
    ? new Date(user.quotaResetAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  /**
   * Fetches the Stripe billing portal URL and redirects the user.
   */
  async function handleManageBilling() {
    setIsLoadingPortal(true);
    try {
      const res = await fetch('/api/billing/portal');
      if (!res.ok) throw new Error('Portal unavailable');
      const data = (await res.json()) as { url: string };
      window.location.href = data.url;
    } catch {
      toast.error('Failed to open billing portal');
    } finally {
      setIsLoadingPortal(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-4 text-base font-semibold text-foreground">Plan &amp; Billing</h2>
      <div className="mb-4 flex items-center gap-3">
        <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
          {planLabel}
        </span>
        {renewalDate && (
          <span className="text-sm text-muted-foreground">
            Next renewal: {renewalDate}
          </span>
        )}
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleManageBilling}
        disabled={isLoadingPortal}
      >
        {isLoadingPortal ? 'Loading...' : 'Manage Billing'}
      </Button>
    </div>
  );
}
