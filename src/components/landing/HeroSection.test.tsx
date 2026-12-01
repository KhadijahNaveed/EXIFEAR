// Covers R15.2–R15.7, R15.12: landing hero and leak demo

import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import { AppProvider } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import HeroSection from './HeroSection';

function renderHero() {
  return render(
    <AppProvider>
      <ReducedMotionProvider>
        <MemoryRouter>
          <HeroSection />
        </MemoryRouter>
      </ReducedMotionProvider>
    </AppProvider>,
  );
}

vi.mock('../ui/FileDropZone', () => ({
  default: () => <button type="button">Pick Photos</button>,
}));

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

describe('HeroSection', () => {
  it('renders a single h1 EXIFEAR', () => {
    renderHero();
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toBe('EXIFEAR');
  });

  it('shows headline, description and trust line', () => {
    renderHero();
    expect(screen.getByText('Your photos are talking.')).toBeTruthy();
    expect(
      screen.getByText(/reads the hidden location, time and camera data in your photos/),
    ).toBeTruthy();
    expect(
      screen.getByText('Your photos never leave your browser.'),
    ).toBeTruthy();
  });

  it('renders both CTAs and the scroll cue', () => {
    renderHero();
    expect(screen.getByRole('button', { name: 'Pick Photos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /try sample photos/i })).toBeTruthy();
    const cue = screen.getByRole('link', { name: /see what a photo leaks/i });
    expect(cue.getAttribute('href')).toBe('#leak-demo');
  });
});
