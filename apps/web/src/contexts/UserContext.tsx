'use client';

import React, { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { UserSchema } from '@shipkit/types';
import type { User } from '@shipkit/types';
import { queryKeys } from '@/lib/query-keys';

/** Shape of the UserContext value */
interface UserContextValue {
  /** Authenticated user, or null when not signed in / loading failed */
  user: User | null;
  /** True while the initial fetch is in-flight */
  isLoading: boolean;
}

const defaultContextValue: UserContextValue = { user: null, isLoading: false };

/** Exported for testing — prefer useUserContext() in application code. */
export const UserContext = createContext<UserContextValue>(defaultContextValue);

/**
 * Fetches the current user from /api/user/me and exposes it via context.
 * Must be rendered inside QueryClientProvider.
 * @param children App subtree
 * @returns UserProvider tree
 */
export function UserProvider({ children }: { children: React.ReactNode }) {
  const { data: user = null, isLoading } = useQuery<User | null>({
    queryKey: queryKeys.user(),
    queryFn: async () => {
      const res = await fetch('/api/user/me');
      if (!res.ok) return null;
      const json: unknown = await res.json();
      const parsed = UserSchema.safeParse(json);
      return parsed.success ? parsed.data : null;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return (
    <UserContext.Provider value={{ user, isLoading }}>
      {children}
    </UserContext.Provider>
  );
}

/**
 * Returns the current user context value.
 * Safe to call outside a UserProvider — returns the default value ({ user: null, isLoading: false }).
 * @returns UserContextValue
 */
export function useUserContext(): UserContextValue {
  return useContext(UserContext);
}
