import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * GET /api/billing/portal — creates a Stripe Customer Portal session and returns the URL.
 * @returns JSON { url: string } on success; 400/401/503/500 on error
 */
export async function GET(): Promise<NextResponse> {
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

  const { data: dbUser, error: dbError } = await supabase
    .from('users')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single();

  if (dbError || !dbUser?.stripe_customer_id) {
    return NextResponse.json({ error: 'No billing account found' }, { status: 400 });
  }

  const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-04-10' });
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3002';

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: dbUser.stripe_customer_id as string,
      return_url: `${appUrl}/settings`,
    });

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Failed to create portal session' }, { status: 500 });
  }
}
