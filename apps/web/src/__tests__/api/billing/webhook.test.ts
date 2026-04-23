import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// --- Hoisted mocks ---
const { mockConstructEvent, mockUpdate, mockEq } = vi.hoisted(() => {
  const mockEq = vi.fn().mockResolvedValue({ error: null });
  const mockUpdate = vi.fn(() => ({ eq: mockEq }));
  const mockConstructEvent = vi.fn();
  return { mockConstructEvent, mockUpdate, mockEq };
});

vi.mock('stripe', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      webhooks: {
        constructEvent: mockConstructEvent,
      },
    })),
  };
});

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(() => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    from: vi.fn(() => ({ update: mockUpdate })),
  })),
}));

import { POST } from '@/app/api/billing/webhook/route';

/** Creates a NextRequest for the webhook endpoint. */
function makeRequest(body: string, sig: string): NextRequest {
  return new NextRequest('http://localhost/api/billing/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': sig },
    body,
  });
}

describe('POST /api/billing/webhook', () => {
  const originalWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const originalStripeKey = process.env.STRIPE_SECRET_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
  });

  afterEach(() => {
    process.env.STRIPE_WEBHOOK_SECRET = originalWebhookSecret;
    process.env.STRIPE_SECRET_KEY = originalStripeKey;
  });

  it('rejects requests without valid Stripe signature', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('No signatures found');
    });

    const req = makeRequest('{}', 'bad-sig');
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe('Invalid signature');
  });

  it('checkout.session.completed updates user plan in Supabase', async () => {
    const mockEvent = {
      type: 'checkout.session.completed',
      data: {
        object: {
          customer_email: 'user@test.com',
          customer: 'cus_123',
          metadata: { plan: 'pro' },
        },
      },
    };
    mockConstructEvent.mockReturnValue(mockEvent);

    const req = makeRequest(JSON.stringify(mockEvent.data.object), 'valid-sig');
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.received).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith({ plan: 'pro', stripe_customer_id: 'cus_123' });
    expect(mockEq).toHaveBeenCalledWith('email', 'user@test.com');
  });

  it('returns 503 when STRIPE_WEBHOOK_SECRET is missing', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const req = makeRequest('{}', '');
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data.error).toBe('Webhook not configured');
  });
});
