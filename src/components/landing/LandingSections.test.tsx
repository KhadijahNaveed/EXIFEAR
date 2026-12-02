// Covers R15.8–R15.11: How It Works, Trust, Final CTA

import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { AppProvider } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import FinalCta from './FinalCta';
import HowItWorks from './HowItWorks';
import TrustSection from './TrustSection';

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

function renderAll() {
  return render(
    <AppProvider>
      <ReducedMotionProvider>
        <MemoryRouter>
          <HowItWorks />
          <TrustSection />
          <FinalCta />
        </MemoryRouter>
      </ReducedMotionProvider>
    </AppProvider>,
  );
}

describe('landing sections', () => {
  it('lists the three steps in order', () => {
    const { container } = renderAll();
    const ol = container.querySelector('ol');
    expect(ol).not.toBeNull();
    expect(within(ol as HTMLElement).getAllByRole('listitem')).toHaveLength(3);
    const names = screen
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(names).toEqual(['The Ghost Speaks', 'The Map', 'Blind the Ghost']);
  });

  it('shows the OSM sentence and the cleaning caveat exactly', () => {
    renderAll();
    expect(
      screen.getByText(
        "Map tiles are fetched from OpenStreetMap. This reveals the approximate area you are viewing to OpenStreetMap's tile servers.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Standard EXIF metadata has been removed. This process cannot guarantee removal of steganographic content or non-standard metadata.',
      ),
    ).toBeTruthy();
    expect(screen.getByText("You'll be asked before the map loads.")).toBeTruthy();
  });

  it('credits the team in the footer', () => {
    const { container } = renderAll();
    const footer = container.querySelector('footer') as HTMLElement;
    expect(
      within(footer).getByText('Created by Khadijah Naveed & Tehreem Noor'),
    ).toBeTruthy();
  });

  it('final CTA has both buttons and the prevention link', () => {
    renderAll();
    expect(screen.getByRole('button', { name: 'Pick Photos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /try sample photos/i })).toBeTruthy();
    const link = screen.getByRole('link', { name: /prevention guide/i });
    expect(link.getAttribute('href')).toBe('/prevention');
  });
});
