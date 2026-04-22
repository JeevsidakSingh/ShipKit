'use client';

import * as React from 'react';

interface Props {
  score: number;
  size?: number;
}

/**
 * Returns the stroke color hex for a given score.
 * @param score Numeric score 0-100
 * @returns Hex color string
 */
function strokeColor(score: number): string {
  if (score >= 80) return '#22c55e';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

/**
 * Animated SVG circular gauge that transitions from 0 to the target score on mount.
 * @param score Score value 0-100
 * @param size Diameter of the SVG in px (default 120)
 * @returns SVG gauge element
 */
export function ScoreGauge({ score, size = 120 }: Props) {
  const [displayed, setDisplayed] = React.useState(0);

  React.useEffect(() => {
    let id1: number;
    const id2 = requestAnimationFrame(() => {
      id1 = requestAnimationFrame(() => setDisplayed(score));
    });
    return () => { cancelAnimationFrame(id2); cancelAnimationFrame(id1); };
  }, [score]);

  const cx = size / 2;
  const cy = size / 2;
  const r = cx - 10;
  const circumference = 2 * Math.PI * r;
  const progress = displayed / 100;
  const dashoffset = circumference * (1 - progress);
  const color = strokeColor(score);

  return (
    <svg width={size} height={size} aria-label={`Score: ${score}`}>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#e2e8f0"
        strokeWidth={10}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashoffset}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
      />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontSize={size * 0.2}
        fontWeight="bold"
      >
        {score}
      </text>
    </svg>
  );
}
