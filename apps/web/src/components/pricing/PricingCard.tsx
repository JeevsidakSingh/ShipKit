import * as React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PricingCardProps {
  name: string;
  price: string;
  period?: string;
  tagline: string;
  features: string[];
  highlighted?: boolean;
  ctaLabel: string;
  ctaHref: string;
}

/**
 * Individual pricing tier card used on the pricing page.
 * Highlighted cards receive a primary-coloured ring and a "Most Popular" badge.
 * @param props.name - Tier name (e.g. "Pro")
 * @param props.price - Formatted price string (e.g. "$29")
 * @param props.period - Optional billing period label (e.g. "/mo")
 * @param props.tagline - Short one-line description shown below the price
 * @param props.features - List of feature strings rendered with checkmarks
 * @param props.highlighted - When true, adds ring styling and a badge
 * @param props.ctaLabel - Text for the call-to-action button
 * @param props.ctaHref - Destination URL for the CTA
 * @returns A Card element representing a single pricing tier
 */
export function PricingCard({
  name,
  price,
  period,
  tagline,
  features,
  highlighted,
  ctaLabel,
  ctaHref,
}: PricingCardProps) {
  return (
    <Card
      className={cn(
        'relative flex flex-col',
        highlighted && 'border-primary shadow-lg ring-2 ring-primary',
      )}
    >
      {highlighted && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="default" className="px-3 py-0.5 text-xs">
            Most Popular
          </Badge>
        </div>
      )}

      <CardHeader className="pb-2">
        <CardTitle className="text-lg">{name}</CardTitle>
        <div className="mt-1 flex items-baseline gap-0.5">
          <span className="text-3xl font-extrabold text-foreground">{price}</span>
          {period && (
            <span className="text-sm text-muted-foreground">{period}</span>
          )}
        </div>
        <CardDescription className="mt-1">{tagline}</CardDescription>
      </CardHeader>

      <CardContent className="flex-1">
        <ul className="space-y-1.5">
          {features.map((feature) => (
            <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
              <Check className="h-4 w-4 shrink-0 text-green-500" />
              {feature}
            </li>
          ))}
        </ul>
      </CardContent>

      <CardFooter>
        <a
          href={ctaHref}
          className={cn(
            buttonVariants({ variant: highlighted ? 'default' : 'outline', size: 'default' }),
            'w-full',
          )}
        >
          {ctaLabel}
        </a>
      </CardFooter>
    </Card>
  );
}
