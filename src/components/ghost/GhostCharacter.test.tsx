// Covers R7.5, R8.8, R9.4: GhostCharacter is decorative and exposes idle, speaking and blind states
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { GHOST_EYE_CLOSE_MS } from '../../types/constants';
import GhostCharacter from './GhostCharacter';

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

afterEach(() => cleanup());

function renderGhost(state: 'idle' | 'speaking' | 'blind') {
  return render(
    <ReducedMotionProvider>
      <GhostCharacter state={state} />
    </ReducedMotionProvider>,
  );
}

describe('GhostCharacter', () => {
  it('is aria-hidden and decorative', () => {
    const { container } = renderGhost('idle');
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(3);
  });

  it('sets the eye-close duration custom property from the constant', () => {
    const { container } = renderGhost('blind');
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.getPropertyValue('--ghost-eye-close-ms')).toBe(`${GHOST_EYE_CLOSE_MS}ms`);
  });

  it('closes the eyes within 1200 ms', () => {
    expect(GHOST_EYE_CLOSE_MS).toBeLessThanOrEqual(1200);
  });

  it.each(['idle', 'speaking', 'blind'] as const)('applies the %s state class', (state) => {
    const { container } = renderGhost(state);
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute('data-state')).toBe(state);
    expect(root.className).toContain(state);
  });

  it('reuses the GhostEye artwork for two eyes', () => {
    const { container } = renderGhost('speaking');
    // body svg plus two eye svgs
    expect(container.querySelectorAll('svg').length).toBe(3);
  });
});
