// Covers R3.4, R15.7: Demo Data label
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import DemoDataBadge from './DemoDataBadge';

describe('DemoDataBadge', () => {
  it('renders the visible text "Demo Data"', () => {
    render(<DemoDataBadge />);
    expect(screen.getByText('Demo Data')).toBeTruthy();
  });

  it('applies an extra className', () => {
    render(<DemoDataBadge className="extra" />);
    expect(screen.getByText('Demo Data').className).toContain('extra');
  });
});
