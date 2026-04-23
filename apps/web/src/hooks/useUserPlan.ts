import type { Plan } from '@shipkit/types';
import { useUserContext } from '@/contexts/UserContext';

/**
 * Returns the current user's subscription plan.
 * Defaults to 'free' when no user is authenticated.
 * @returns The user's Plan value
 */
export function useUserPlan(): Plan {
  const { user } = useUserContext();
  return user?.plan ?? 'free';
}
