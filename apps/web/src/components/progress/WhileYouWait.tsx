'use client';

import * as React from 'react';

const STATS = [
  '80% of AI-generated apps have at least one critical security issue.',
  '60% of vibe-coded repos ship with hardcoded secrets.',
  'Missing .env.example is the #1 deployment failure cause.',
  'Unhandled promise rejections crash 1 in 3 AI apps in production.',
  'ShipKit catches issues in 15–30 seconds that take teams hours to find.',
];

/**
 * Rotating statistics panel shown while a scan is in progress.
 * Cycles through 5 stats every 8 seconds using an interval.
 * @returns Aside element with cycling stat text
 */
export function WhileYouWait() {
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % STATS.length);
    }, 8000);
    return () => clearInterval(id);
  }, []);

  return (
    <aside aria-live="polite" className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3">
      <p className="text-sm text-zinc-400 italic">{STATS[index]}</p>
    </aside>
  );
}
