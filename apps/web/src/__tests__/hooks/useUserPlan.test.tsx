import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useUserPlan } from '@/hooks/useUserPlan';
import { UserContext } from '@/contexts/UserContext';
import type { User } from '@shipkit/types';

/** Helper component that renders the current plan as text */
function PlanDisplay() {
  const plan = useUserPlan();
  return <span data-testid="plan">{plan}</span>;
}

describe('useUserPlan', () => {
  it("returns 'free' when no UserProvider is present (uses default context)", () => {
    render(<PlanDisplay />);
    expect(screen.getByTestId('plan').textContent).toBe('free');
  });

  it("returns the user's plan when UserContext provides a user", () => {
    const mockUser = { plan: 'pro' } as unknown as User;
    render(
      <UserContext.Provider value={{ user: mockUser, isLoading: false }}>
        <PlanDisplay />
      </UserContext.Provider>,
    );
    expect(screen.getByTestId('plan').textContent).toBe('pro');
  });
});
