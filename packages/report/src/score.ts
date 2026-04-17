import type { Issue, ScanScore } from '@shipkit/types';

// Severity weights
const SEVERITY_WEIGHTS = {
  critical: 25,
  high: 10,
  medium: 4,
  low: 1,
} as const;

// Category weights (must sum to 1.0)
const CATEGORY_WEIGHTS = {
  secrets: 0.30,
  auth: 0.25,
  deployment: 0.15,
  errors: 0.10,
  database: 0.10,
  deps: 0.05,
  config: 0.05,
} as const;

export function computeScore(_issues: Issue[]): ScanScore {
  // Implementation in Phase 3
  throw new Error('Not implemented — Phase 3');
}

export { SEVERITY_WEIGHTS, CATEGORY_WEIGHTS };
