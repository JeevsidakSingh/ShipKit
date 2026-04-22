import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ScoreGauge } from '@/components/report/ScoreGauge';

describe('ScoreGauge', () => {
  it('score 90 → aria-label "Score: 90" and green stroke', () => {
    const { container } = render(<ScoreGauge score={90} />);

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-label')).toBe('Score: 90');

    // The second circle is the progress arc
    const circles = container.querySelectorAll('circle');
    // circles[0] = background track, circles[1] = progress arc
    expect(circles[1].getAttribute('stroke')).toBe('#22c55e');
  });

  it('score 65 → amber stroke (#f59e0b)', () => {
    const { container } = render(<ScoreGauge score={65} />);

    const circles = container.querySelectorAll('circle');
    expect(circles[1].getAttribute('stroke')).toBe('#f59e0b');
  });

  it('score 40 → red stroke (#ef4444)', () => {
    const { container } = render(<ScoreGauge score={40} />);

    const circles = container.querySelectorAll('circle');
    expect(circles[1].getAttribute('stroke')).toBe('#ef4444');
  });
});
