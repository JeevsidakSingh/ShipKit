import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import Stripe from 'stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const CheckoutQuerySchema = z.object({
  plan: z.enum(['free', 'one_time', 'pro', 'team']),
  interval: z.enum(['monthly', 'annual']).optional(),
});

/** Maps plan+interval combinations to Stripe Price ID env var names. */
const STRIPE_PRICE_IDS: Record<string, string | undefined> = {
  one_time: process.env.STRIPE_PRICE_ONE_TIME,
  pro_monthly: process.env.STRIPE_PRICE_PRO_MONTHLY,
  pro_annual: process.env.STRIPE_PRICE_PRO_ANNUAL,
  team_monthly: process.env.STRIPE_PRICE_TEAM_MONTHLY,
  team_annual: process.env.STRIPE_PRICE_TEAM_ANNUAL,
};

/**
 * Resolves the Stripe Price ID for a given plan and interval combination.
 * @param plan - The subscription plan name
 * @param interval - Billing interval (monthly or annual), ignored for one_time
 * @returns The Stripe Price ID string, or undefined if not configured
 */
function resolvePriceId(
  plan: 'free' | 'one_time' | 'pro' | 'team',
  interval?: 'monthly' | 'annual',
): string | undefined {
  if (plan === 'one_time') return STRIPE_PRICE_IDS['one_time'];
  const key = interval ? `${plan}_${interval}` : `${plan}_monthly`;
  return STRIPE_PRICE_IDS[key];
}

/**
 * GET /api/billing/checkout — creates a Stripe Checkout session and redirects the user.
 * @param request - Incoming request with query params: plan (required), interval (optional)
 * @returns Redirect to Stripe Checkout URL; 400/401/503/500 on error
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return NextResponse.json({ error: 'Billing not configured' }, { status: 503 });
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = CheckoutQuerySchema.safeParse({
    plan: searchParams.get('plan'),
    interval: searchParams.get('interval') ?? undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => i.message);
    return NextResponse.json({ error: 'Invalid parameters', details }, { status: 400 });
  }

  const { plan, interval } = parsed.data;

  if (plan === 'free') {
    return NextResponse.json({ error: 'Free plan requires no checkout' }, { status: 400 });
  }

  const priceId = resolvePriceId(plan, interval);
  if (!priceId) {
    return NextResponse.json({ error: 'Price not configured for this plan' }, { status: 503 });
  }

  const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-04-10' });
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3002';

  try {
    const session = await stripe.checkout.sessions.create({
      mode: plan === 'one_time' ? 'payment' : 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/dashboard?checkout=success`,
      cancel_url: `${appUrl}/pricing`,
      ...(user.email ? { customer_email: user.email } : {}),
      metadata: { plan },
    });

    return NextResponse.redirect(session.url!, { status: 303 });
  } catch {
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
