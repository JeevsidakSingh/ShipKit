import { z } from 'zod';

/** Subscription tier — controls scan quota and feature access */
export const PlanSchema = z.enum([
  /** Free tier: 3 scans/month, static analysis only */
  'free',
  /** One-time purchase: 1 deep scan with fix generation */
  'one_time',
  /** Pro: 60 scans/hr, fix generation enabled */
  'pro',
  /** Team: unlimited scans, fix generation, PR creation */
  'team',
]);
export type Plan = z.infer<typeof PlanSchema>;

/** Monthly scan quota limits per plan */
export const PLAN_QUOTAS: Record<Plan, number> = {
  free: 3,
  one_time: 1,
  pro: 9999,
  team: 9999,
};

/** A ShipKit user account */
export const UserSchema = z.object({
  /** UUID primary key */
  id: z.string().uuid(),
  /** Unique email address */
  email: z.string().email(),
  /** GitHub account numeric ID, if connected via OAuth */
  githubId: z.string().nullable(),
  /** GitHub login (username), if connected via OAuth */
  githubUsername: z.string().nullable(),
  /** Current subscription plan */
  plan: PlanSchema,
  /** Number of scans used in the current billing month */
  scansThisMonth: z.number().int().nonnegative(),
  /** ISO 8601 timestamp when the monthly quota resets */
  quotaResetAt: z.string().datetime(),
  /** Stripe customer ID, present once user has a payment method */
  stripeCustomerId: z.string().nullable(),
  /** Stripe subscription ID, present on pro/team plans */
  stripeSubId: z.string().nullable(),
  /** ISO 8601 timestamp of account creation */
  createdAt: z.string().datetime(),
});
export type User = z.infer<typeof UserSchema>;
