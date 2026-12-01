// Covers R10.1–R10.4: Prevention Guide
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlatformTabs from './PlatformTabs';

const tabs = [
  { id: 'a', label: 'Alpha', content: <p>alpha body</p> },
  { id: 'b', label: 'Beta', content: <p>beta body</p> },
  { id: 'c', label: 'Gamma', content: <p>gamma body</p> },
];

describe('PlatformTabs', () => {
  it('selects the default tab and sets ARIA attributes', () => {
    render(<PlatformTabs tabs={tabs} defaultTabId="b" ariaLabel="Phones" />);
    expect(screen.getByRole('tablist').getAttribute('aria-label')).toBe('Phones');
    const beta = screen.getByRole('tab', { name: 'Beta' });
    const alpha = screen.getByRole('tab', { name: 'Alpha' });
    expect(beta.getAttribute('aria-selected')).toBe('true');
    expect(beta.tabIndex).toBe(0);
    expect(alpha.getAttribute('aria-selected')).toBe('false');
    expect(alpha.tabIndex).toBe(-1);
    const panel = screen.getByRole('tabpanel');
    expect(panel.id).toBe(beta.getAttribute('aria-controls'));
    expect(panel.getAttribute('aria-labelledby')).toBe(beta.id);
    expect(screen.getByText('beta body')).toBeTruthy();
  });

  it('switches on click', () => {
    render(<PlatformTabs tabs={tabs} defaultTabId="a" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Gamma' }));
    expect(screen.getByRole('tab', { name: 'Gamma' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('gamma body')).toBeTruthy();
  });

  it('moves with arrow, Home and End keys', () => {
    render(<PlatformTabs tabs={tabs} defaultTabId="a" />);
    const alpha = screen.getByRole('tab', { name: 'Alpha' });
    fireEvent.keyDown(alpha, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Beta' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Gamma' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Gamma' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Alpha' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alpha' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Gamma' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Gamma' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Alpha' }).getAttribute('aria-selected')).toBe('true');
  });
});
