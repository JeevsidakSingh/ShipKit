import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/billing/webhook — verifies a Stripe webhook signature and processes billing events.
 * Handles checkout.session.completed, customer.subscription.updated, customer.subscription.deleted.
 * @param request - Incoming Stripe webhook request with raw body and stripe-signature header
 * @returns 200 { received: true } on success; 400/503 on error
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 });
  }

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return NextResponse.json({ error: 'Billing not configured' }, { status: 503 });
  }

  const body = await request.text();
  const sig = request.headers.get('stripe-signature') ?? '';
  const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-04-10' });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createSupabaseServerClient();

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const plan = session.metadata?.plan;
    const customerEmail = session.customer_email;
    const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;

    if (plan && customerEmail) {
      await supabase
        .from('users')
        .update({ plan, stripe_customer_id: customerId ?? null })
        .eq('email', customerEmail);
    }
  } else if (event.type === 'customer.subscription.updated') {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId = typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;
    const priceId = subscription.items.data[0]?.price?.id;

    if (priceId) {
      await supabase
        .from('users')
        .update({ stripe_sub_id: subscription.id })
        .eq('stripe_customer_id', customerId);
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId = typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;

    await supabase
      .from('users')
      .update({ plan: 'free', stripe_sub_id: null })
      .eq('stripe_customer_id', customerId);
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
