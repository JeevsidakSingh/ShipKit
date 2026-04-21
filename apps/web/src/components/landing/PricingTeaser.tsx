import * as React from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Definition for a single pricing tier */
interface PricingTier {
  name: string;
  price: string;
  period?: string;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

const TIERS: PricingTier[] = [
  {
    name: 'Free',
    price: '$0',
    tagline: '3 scans/month',
    features: ['Static analysis only', 'No fix generation', 'Public repos only'],
  },
  {
    name: 'One-Time',
    price: '$99',
    tagline: 'Unlimited scans, 1 month',
    features: ['Full LLM analysis', 'Fix generation', 'All repos', 'Priority support'],
    highlighted: true,
  },
  {
    name: 'Pro',
    price: '$29',
    period: '/mo',
    tagline: 'Unlimited everything',
    features: ['Full LLM analysis', 'Fix generation', 'GitHub Action', 'Priority support'],
  },
];

/**
 * Simplified 3-column pricing teaser for the landing page.
 * Highlights the One-Time tier as "Most Popular".
 * Server component — static, no client-side state.
 * @returns Section element with the three pricing cards
 */
export function PricingTeaser() {
  return (
    <section className="py-20 px-4 sm:px-6 bg-muted/30">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-3xl font-bold tracking-tight text-foreground mb-4">
          Simple pricing
        </h2>
        <p className="text-center text-muted-foreground mb-12">
          Start free, pay when you need more.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {TIERS.map((tier) => (
            <Card
              key={tier.name}
              className={cn(
                'relative flex flex-col',
                tier.highlighted && 'border-primary shadow-lg ring-2 ring-primary',
              )}
            >
              {tier.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge variant="default" className="px-3 py-0.5 text-xs">
                    Most Popular
                  </Badge>
                </div>
              )}
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{tier.name}</CardTitle>
                <div className="mt-1 flex items-baseline gap-0.5">
                  <span className="text-3xl font-extrabold text-foreground">{tier.price}</span>
                  {tier.period && (
                    <span className="text-sm text-muted-foreground">{tier.period}</span>
                  )}
                </div>
                <CardDescription className="mt-1">{tier.tagline}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-1.5">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="text-green-500 font-bold shrink-0">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter />
            </Card>
          ))}
        </div>

        <p className="mt-10 text-center text-sm text-muted-foreground">
          <Link
            href="/pricing"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            See full pricing →
          </Link>
        </p>
      </div>
    </section>
  );
}
