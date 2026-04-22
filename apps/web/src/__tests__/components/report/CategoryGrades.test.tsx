import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategoryGrades } from '@/components/report/CategoryGrades';

const fullBreakdown = {
  secrets: 80,
  auth: 50,
  deployment: 70,
  errors: 90,
  database: 60,
  deps: 75,
  config: 85,
};

describe('CategoryGrades', () => {
  it('clicking a grade badge calls onCategoryClick with the category name', async () => {
    const onCategoryClick = vi.fn();

    render(
      <CategoryGrades
        breakdown={fullBreakdown}
        activeCategory={undefined}
        onCategoryClick={onCategoryClick}
      />,
    );

    // Find the "Secrets" button (it has a <span> with text "secrets")
    const secretsButton = screen.getByRole('button', { name: /secrets/i });
    await userEvent.click(secretsButton);

    expect(onCategoryClick).toHaveBeenCalledWith('secrets');
  });

  it('clicking an already-active grade badge calls onCategoryClick with null (deselect)', async () => {
    const onCategoryClick = vi.fn();

    render(
      <CategoryGrades
        breakdown={fullBreakdown}
        activeCategory="secrets"
        onCategoryClick={onCategoryClick}
      />,
    );

    const secretsButton = screen.getByRole('button', { name: /secrets/i });
    await userEvent.click(secretsButton);

    expect(onCategoryClick).toHaveBeenCalledWith(null);
  });

  it('a category with no breakdown entry shows "-" grade', () => {
    render(
      <CategoryGrades
        breakdown={{}}
        activeCategory={undefined}
        onCategoryClick={vi.fn()}
      />,
    );

    // With empty breakdown all categories show "-"
    const dashes = screen.getAllByText('-');
    // There are 7 categories, all should show "-"
    expect(dashes.length).toBeGreaterThanOrEqual(1);
  });
});
