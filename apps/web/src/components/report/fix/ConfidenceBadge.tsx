interface ConfidenceBadgeProps {
  /** Confidence value between 0 and 1 */
  confidence: number;
}

/**
 * Coloured pill that communicates how confident the fix generator is.
 * @param confidence Number between 0 and 1
 * @returns Styled span element
 */
export function ConfidenceBadge({ confidence }: ConfidenceBadgeProps) {
  const isReady = confidence >= 0.8;

  return (
    <span
      className={
        isReady
          ? 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-green-100 text-green-700'
          : 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-100 text-amber-700'
      }
    >
      {isReady ? 'Ready to Apply' : 'Needs Review'}
    </span>
  );
}
