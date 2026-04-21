'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

const GAUGE_RADIUS = 80;
const GAUGE_CX = 100;
const GAUGE_CY = 100;
const STROKE_WIDTH = 14;
// Circumference of a half-circle (180°)
const ARC_LENGTH = Math.PI * GAUGE_RADIUS; // ~251.3

const FAKE_ISSUES = [
  { severity: 'CRITICAL', message: 'Hardcoded API key', location: 'src/lib/openai.ts:3' },
  { severity: 'HIGH', message: 'Missing auth on POST', location: 'api/orders/route.ts:8' },
  { severity: 'MEDIUM', message: 'Unhandled rejection', location: 'app/api/users/route.ts:22' },
] as const;

const TARGET_SCORE = 73;
const SCORE_ANIM_MS = 2000;
const HOLD_MS = 3000;
const ISSUE_FADE_MS = 400;
const ISSUE_STAGGER_MS = 600;
const RESET_WAIT_MS = 2000;

/**
 * Returns the color class for a given score.
 * @param score Numeric score 0-100
 */
function scoreColor(score: number): string {
  if (score >= 80) return '#22c55e'; // green-500
  if (score >= 50) return '#f59e0b'; // amber-500
  return '#ef4444'; // red-500
}

/**
 * Converts a score (0–100) to a strokeDashoffset for a 180° arc gauge.
 * @param score Score 0-100
 */
function scoreToOffset(score: number): number {
  const fraction = Math.min(Math.max(score, 0), 100) / 100;
  return ARC_LENGTH * (1 - fraction);
}

/**
 * Animated SVG gauge demo for the landing page.
 * Counts 0→73 over 2s, shows fake issues, then loops.
 * Pure animation — no API calls.
 * @returns Div containing SVG gauge + issue list
 */
export function ScoreDemo() {
  const [score, setScore] = React.useState(0);
  const [visibleIssues, setVisibleIssues] = React.useState(0);
  const phaseRef = React.useRef<'animating' | 'holding' | 'resetting'>('animating');
  const rafRef = React.useRef<number | null>(null);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Clears all pending animation frames and timers */
  function clearAll() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
  }

  /** Runs one full loop: animate score → show issues → hold → reset */
  const runLoop = React.useCallback(() => {
    clearAll();
    setScore(0);
    setVisibleIssues(0);
    phaseRef.current = 'animating';

    const start = performance.now();
    function animateScore(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / SCORE_ANIM_MS, 1);
      const current = Math.round(progress * TARGET_SCORE);
      setScore(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animateScore);
      } else {
        phaseRef.current = 'holding';
        // Stagger-reveal issues
        for (let i = 0; i < FAKE_ISSUES.length; i++) {
          timerRef.current = setTimeout(
            () => setVisibleIssues(i + 1),
            i * ISSUE_STAGGER_MS + ISSUE_FADE_MS,
          );
        }
        // After all issues shown + hold, reset
        timerRef.current = setTimeout(
          () => {
            phaseRef.current = 'resetting';
            runLoop();
          },
          FAKE_ISSUES.length * ISSUE_STAGGER_MS + HOLD_MS,
        );
      }
    }
    rafRef.current = requestAnimationFrame(animateScore);
  }, []);

  React.useEffect(() => {
    runLoop();
    return clearAll;
  }, [runLoop]);

  const color = scoreColor(score);
  const offset = scoreToOffset(score);

  return (
    <div className="flex flex-col items-center gap-6 select-none">
      {/* SVG Gauge */}
      <div className="relative">
        <svg width="200" height="110" viewBox="0 0 200 110" aria-label={`Score gauge showing ${score}`}>
          {/* Track */}
          <path
            d={`M ${GAUGE_CX - GAUGE_RADIUS} ${GAUGE_CY} A ${GAUGE_RADIUS} ${GAUGE_RADIUS} 0 0 1 ${GAUGE_CX + GAUGE_RADIUS} ${GAUGE_CY}`}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
          {/* Score arc */}
          <path
            d={`M ${GAUGE_CX - GAUGE_RADIUS} ${GAUGE_CY} A ${GAUGE_RADIUS} ${GAUGE_RADIUS} 0 0 1 ${GAUGE_CX + GAUGE_RADIUS} ${GAUGE_CY}`}
            fill="none"
            stroke={color}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={ARC_LENGTH}
            strokeDashoffset={offset}
            style={{ transition: 'stroke 0.3s ease' }}
          />
        </svg>
        {/* Score label centered below arc */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="text-4xl font-extrabold tabular-nums" style={{ color }}>
            {score}
          </span>
          <span className="text-xs text-muted-foreground mt-0.5">Production Score</span>
        </div>
      </div>

      {/* Issue list */}
      <ul className="w-full max-w-sm space-y-2" aria-live="polite">
        {FAKE_ISSUES.map((issue, i) => (
          <li
            key={issue.location}
            className={cn(
              'flex items-start gap-2 rounded-md border px-3 py-2 text-xs font-mono transition-all duration-500',
              i < visibleIssues ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none',
              issue.severity === 'CRITICAL' && 'border-red-500/40 bg-red-500/5 text-red-600 dark:text-red-400',
              issue.severity === 'HIGH' && 'border-amber-500/40 bg-amber-500/5 text-amber-600 dark:text-amber-400',
              issue.severity === 'MEDIUM' && 'border-yellow-500/40 bg-yellow-500/5 text-yellow-600 dark:text-yellow-400',
            )}
          >
            <span className="font-bold shrink-0">[{issue.severity}]</span>
            <span>
              {issue.message} — <span className="text-muted-foreground">{issue.location}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
