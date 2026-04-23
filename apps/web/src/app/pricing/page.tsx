'use client';

import * as React from 'react';
import { Nav } from '@/components/landing/Nav';
import { AnnualToggle } from '@/components/pricing/AnnualToggle';
import { PricingCard } from '@/components/pricing/PricingCard';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What counts as a scan?',
    answer:
      'One scan = one full analysis of a GitHub repository. Static analysis + LLM review together count as a single scan. Re-scanning the same repo after changes counts as a new scan.',
  },
  {
    question: 'Can I use private repos?',
    answer:
      'Private repository support is available on One-Time, Pro, and Team plans. Free plan scans are limited to public repositories only.',
  },
  {
    question: 'What is fix generation?',
    answer:
      'After identifying issues, ShipKit generates ready-to-apply code patches for each finding. Paid plans can apply these directly as pull requests via the GitHub integration.',
  },
  {
    question: 'Can I cancel my Pro or Team subscription?',
    answer:
      'Yes — cancel any time from the billing settings page. You retain access until the end of your current billing period. No lock-in.',
  },
];

/**
 * Full pricing page with annual/monthly toggle, four tier cards, and an FAQ section.
 * Requires client rendering for the AnnualToggle state.
 * @returns The complete /pricing page layout
 */
export default function PricingPage() {
  const [annual, setAnnual] = React.useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Nav />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Simple, transparent pricing
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free, pay when you need more. No surprise bills.
          </p>
          <div className="mt-8 flex justify-center">
            <AnnualToggle annual={annual} onChange={setAnnual} />
          </div>
        </div>

        {/* Pricing grid */}
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <PricingCard
            name="Free"
            price="$0"
            tagline="3 scans/month"
            features={[
              'Static analysis only',
              'No fix generation',
              'Public repos only',
            ]}
            ctaLabel="Start Free"
            ctaHref="/scan"
          />

          <PricingCard
            name="One-Time"
            price="$99"
            tagline="1 deep scan"
            features={[
              'Full LLM analysis',
              'Auto-fix PR generation',
              'Private repos',
              '30-day rescan',
            ]}
            highlighted
            ctaLabel="Buy Now"
            ctaHref="/api/billing/checkout?plan=one_time"
          />

          <PricingCard
            name="Pro"
            price={annual ? '$23' : '$29'}
            period="/mo"
            tagline={annual ? 'Billed annually' : 'Billed monthly'}
            features={[
              'Unlimited scans',
              'LLM analysis',
              'Auto-fix PRs',
              'GitHub Action',
            ]}
            ctaLabel="Get Pro"
            ctaHref={
              annual
                ? '/api/billing/checkout?plan=pro&interval=annual'
                : '/api/billing/checkout?plan=pro&interval=monthly'
            }
          />

          <PricingCard
            name="Team"
            price={annual ? '$63' : '$79'}
            period="/mo"
            tagline={annual ? 'Billed annually' : 'Billed monthly'}
            features={[
              'Everything in Pro',
              'Team dashboard',
              '10 repos',
              'Priority support',
            ]}
            ctaLabel="Get Team"
            ctaHref={
              annual
                ? '/api/billing/checkout?plan=team&interval=annual'
                : '/api/billing/checkout?plan=team&interval=monthly'
            }
          />
        </div>

        {/* FAQ */}
        <div className="mx-auto mt-20 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Frequently asked questions
          </h2>
          <dl className="mt-8 space-y-6 divide-y divide-border">
            {FAQ_ITEMS.map((item) => (
              <div key={item.question} className="pt-6 first:pt-0">
                <dt className="font-semibold text-foreground">{item.question}</dt>
                <dd className="mt-2 text-sm text-muted-foreground">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>
    </div>
  );
}
