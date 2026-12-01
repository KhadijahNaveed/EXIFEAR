// Covers R15.1, R15.3, R15.13, R13.1: landing composition

import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { AppProvider } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';

import EntryScreen from './EntryScreen';

const SECTION_TITLE_IDS = [
  'hero-title',
  'leak-demo-title',
  'how-title',
  'trust-title',
  'final-title',
];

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
  // jsdom has no canvas; ParticleCanvas returns early when there is no 2D context
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => cleanup());

function renderEntry() {
  return render(
    <AppProvider>
      <ReducedMotionProvider>
        <MemoryRouter>
          <EntryScreen />
        </MemoryRouter>
      </ReducedMotionProvider>
    </AppProvider>,
  );
}

describe('EntryScreen landing composition', () => {
  it('renders the five sections in order', () => {
    const { container } = renderEntry();
    const ids = Array.from(container.querySelectorAll('section[aria-labelledby]')).map((s) =>
      s.getAttribute('aria-labelledby'),
    );
    expect(ids).toEqual(SECTION_TITLE_IDS);
    for (const id of SECTION_TITLE_IDS) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it('has exactly one h1', () => {
    renderEntry();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('keeps every section in the document without any pointer events', () => {
    const { container } = renderEntry();
    for (const id of SECTION_TITLE_IDS) {
      const section = container.querySelector(`section[aria-labelledby="${id}"]`);
      expect(section).not.toBeNull();
      expect(container.contains(section)).toBe(true);
      expect(section?.getAttribute('hidden')).toBeNull();
      expect(section?.getAttribute('data-reveal')).not.toBe('pending');
    }
  });

  it('reaches the key controls with the keyboard and never focuses the eye', async () => {
    const user = userEvent.setup();
    renderEntry();
    const reached: string[] = [];
    for (let i = 0; i < 8; i++) {
      await user.tab();
      const el = document.activeElement;
      if (!el || el === document.body) break;
      expect(el.closest('svg')).toBeNull();
      reached.push(el.getAttribute('aria-label') ?? el.textContent ?? '');
    }
    expect(reached.some((n) => n === 'Pick Photos')).toBe(true);
    expect(reached.some((n) => /try sample photos/i.test(n))).toBe(true);
    expect(reached.some((n) => /see what a photo leaks/i.test(n))).toBe(true);
    expect(reached.some((n) => /prevention guide/i.test(n))).toBe(true);
  });
});
