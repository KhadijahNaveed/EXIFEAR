// Covers R15.4, R15.5, R8.8: decorative ghost eye

import { render } from '@testing-library/react';
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { EYE_PUPIL_MAX_OFFSET_PX } from '../../types/constants';

import GhostEye, { computePupilOffset } from './GhostEye';

function mockMedia(reduced: boolean, fine: boolean): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduced : query.includes('pointer: fine') ? fine : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  })) as unknown as typeof window.matchMedia;
}

function pointermoveCalls(spy: { mock: { calls: unknown[][] } }): number {
  return spy.mock.calls.filter((c) => c[0] === 'pointermove').length;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('computePupilOffset', () => {
  it('never exceeds the max for random and extreme points', () => {
    const coord = fc.oneof(
      fc.double({ min: -1e6, max: 1e6, noNaN: true }),
      fc.constantFrom(0, -0, 1e12, -1e12, Number.MAX_VALUE, -Number.MAX_VALUE),
    );
    fc.assert(
      fc.property(coord, coord, coord, coord, (cx, cy, px, py) => {
        const o = computePupilOffset({ x: cx, y: cy }, { x: px, y: py }, EYE_PUPIL_MAX_OFFSET_PX);
        expect(Math.hypot(o.x, o.y)).toBeLessThanOrEqual(EYE_PUPIL_MAX_OFFSET_PX + 1e-9);
      }),
    );
  });

  it('returns zero at the centre and points toward the pointer', () => {
    expect(computePupilOffset({ x: 5, y: 5 }, { x: 5, y: 5 })).toEqual({ x: 0, y: 0 });
    expect(computePupilOffset({ x: 0, y: 0 }, { x: 100, y: 0 })).toEqual({ x: 8, y: 0 });
    expect(computePupilOffset({ x: 0, y: 0 }, { x: 3, y: 4 })).toEqual({ x: 3, y: 4 });
  });
});

describe('GhostEye', () => {
  it('renders an aria-hidden, non-focusable svg', () => {
    mockMedia(false, true);
    const { container } = render(<GhostEye />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
  });

  it('attaches no pointermove listener when reduced motion is on', () => {
    mockMedia(true, true);
    const spy = vi.spyOn(window, 'addEventListener');
    render(
      <ReducedMotionProvider>
        <GhostEye tracking />
      </ReducedMotionProvider>,
    );
    expect(pointermoveCalls(spy)).toBe(0);
  });

  it('attaches no pointermove listener for a coarse pointer', () => {
    mockMedia(false, false);
    const spy = vi.spyOn(window, 'addEventListener');
    render(
      <ReducedMotionProvider>
        <GhostEye tracking />
      </ReducedMotionProvider>,
    );
    expect(pointermoveCalls(spy)).toBe(0);
  });

  it('attaches and removes the listener when tracking with a fine pointer', () => {
    mockMedia(false, true);
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <ReducedMotionProvider>
        <GhostEye tracking />
      </ReducedMotionProvider>,
    );
    expect(pointermoveCalls(add)).toBe(1);
    unmount();
    expect(pointermoveCalls(remove)).toBe(1);
  });
});
