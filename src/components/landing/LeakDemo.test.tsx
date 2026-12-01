// Covers R15.2–R15.7, R15.12: landing hero and leak demo

import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DEMO_INFERENCE, SAMPLE_METADATA } from '../../assets/samples/sampleData';

import LeakDemo from './LeakDemo';

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

describe('LeakDemo', () => {
  const rec = SAMPLE_METADATA[0];

  it('has exactly six Demo Data badges', () => {
    render(<LeakDemo />);
    expect(screen.getAllByText('Demo Data')).toHaveLength(6);
  });

  it('shows the inference starting with "Inference:"', () => {
    render(<LeakDemo />);
    const el = screen.getByText(DEMO_INFERENCE);
    expect(el.textContent?.startsWith('Inference:')).toBe(true);
  });

  it('shows values from SAMPLE_METADATA[0]', () => {
    render(<LeakDemo />);
    expect(
      screen.getByText(`${rec.latitude.toFixed(5)}, ${rec.longitude.toFixed(5)}`),
    ).toBeTruthy();
    expect(screen.getByText(rec.make)).toBeTruthy();
    expect(screen.getByText(rec.model)).toBeTruthy();
    expect(screen.getByText(/March 4, 2024, 9:12 AM/)).toBeTruthy();
    expect(screen.getByText('45° NE')).toBeTruthy();
    expect(screen.getByAltText('Sample photo (synthetic)')).toBeTruthy();
  });

  it('has the leak-demo section id and h2', () => {
    const { container } = render(<LeakDemo />);
    expect(container.querySelector('section#leak-demo')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'What a single photo leaks',
    );
  });
});
