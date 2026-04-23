'use client';

import type { GeneratedFix } from '@shipkit/types';
import { useUserPlan } from '@/hooks/useUserPlan';
import { LockedFixPanel } from './LockedFixPanel';
import { UnlockedFixPanel } from './UnlockedFixPanel';

interface FixPanelProps {
  /** The fix associated with the issue */
  fix: GeneratedFix;
  /** UUID of the parent scan */
  scanId: string;
  /** Optional callback when the panel is dismissed by the user */
  onDismiss?: () => void;
}

/**
 * Orchestrates between LockedFixPanel (free users) and UnlockedFixPanel (paid users).
 * @param fix GeneratedFix object
 * @param scanId Parent scan UUID
 * @param onDismiss Optional dismiss callback
 * @returns The appropriate fix panel for the user's plan
 */
export function FixPanel({ fix, scanId, onDismiss }: FixPanelProps) {
  const plan = useUserPlan();

  if (plan === 'free') {
    return <LockedFixPanel fix={fix} scanId={scanId} />;
  }

  return <UnlockedFixPanel fix={fix} scanId={scanId} onDismiss={onDismiss} />;
}
