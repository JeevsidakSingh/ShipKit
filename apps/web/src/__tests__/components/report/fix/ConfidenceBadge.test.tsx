import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConfidenceBadge } from '@/components/report/fix/ConfidenceBadge';

describe('ConfidenceBadge', () => {
  it('renders "Ready to Apply" when confidence >= 0.8', () => {
    render(<ConfidenceBadge confidence={0.9} />);
    expect(screen.getByText('Ready to Apply')).toBeInTheDocument();
  });

  it('renders "Needs Review" when confidence < 0.8', () => {
    render(<ConfidenceBadge confidence={0.7} />);
    expect(screen.getByText('Needs Review')).toBeInTheDocument();
  });

  it('renders "Ready to Apply" at the exact boundary confidence === 0.8', () => {
    render(<ConfidenceBadge confidence={0.8} />);
    expect(screen.getByText('Ready to Apply')).toBeInTheDocument();
  });
});
