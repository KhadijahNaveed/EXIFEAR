// Covers R15.2–R15.7, R15.12: landing hero and leak demo

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';

import { ReducedMotionProvider } from '../context/ReducedMotionContext';

import { useReveal } from './useReveal';

function stubMatchMedia(matches: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function Probe() {
  const ref = useReveal<HTMLDivElement>();
  return <div ref={ref} data-testid="probe">x</div>;
}

class FakeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useReveal', () => {
  it('does not hide content when IntersectionObserver is undefined', () => {
    stubMatchMedia(false);
    vi.stubGlobal('IntersectionObserver', undefined);
    const { getByTestId } = render(
      <ReducedMotionProvider>
        <Probe />
      </ReducedMotionProvider>,
    );
    expect(getByTestId('probe').getAttribute('data-reveal')).toBeNull();
  });

  it('does not hide content when reduced motion is on', () => {
    stubMatchMedia(true);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const { getByTestId } = render(
      <ReducedMotionProvider>
        <Probe />
      </ReducedMotionProvider>,
    );
    expect(getByTestId('probe').getAttribute('data-reveal')).toBeNull();
  });

  it('sets pending when observer exists and motion is allowed', () => {
    stubMatchMedia(false);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const { getByTestId } = render(
      <ReducedMotionProvider>
        <Probe />
      </ReducedMotionProvider>,
    );
    expect(getByTestId('probe').getAttribute('data-reveal')).toBe('pending');
  });
});
