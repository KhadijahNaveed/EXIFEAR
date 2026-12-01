// Covers R8.2, R8.8: layered fog

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';

import ParticleCanvas from './ParticleCanvas';
import { createPuffs, layerCounts, stepPuffs } from './fogHelpers';

vi.mock('../../context/ReducedMotionContext', () => ({
  useReducedMotion: () => true,
}));

afterEach(() => cleanup());

describe('fog helpers', () => {
  it('creates 20/16/10 puffs per layer on desktop, total <= 60', () => {
    expect(layerCounts(1280)).toEqual([20, 16, 10]);
    const puffs = createPuffs(1280, 720, 1280);
    expect(puffs.length).toBeLessThanOrEqual(60);
    expect(puffs.filter((p) => p.layer === 0)).toHaveLength(20);
  });

  it('halves counts below 768 px', () => {
    expect(layerCounts(375)).toEqual([10, 8, 5]);
  });

  it('wraps puffs from top to bottom', () => {
    const [p] = createPuffs(1000, 800, 1280);
    p.y = -p.height;
    stepPuffs([p], 16.7, 1000, 800, 0);
    expect(p.y).toBeGreaterThan(700);
  });

  it('rolls puffs sideways and wraps them at the screen edge', () => {
    const [p] = createPuffs(1000, 800, 1280);
    p.y = 400;
    p.x = 500;
    p.sway = 0;
    p.drift = 0.5;
    stepPuffs([p], 16.7, 1000, 800, 0);
    expect(p.x).toBeGreaterThan(500.4);
    p.x = 1000 + p.width;
    stepPuffs([p], 16.7, 1000, 800, 0);
    expect(p.x).toBeLessThan(0);
  });

  it('clamps large frame deltas', () => {
    const [p] = createPuffs(1000, 800, 1280);
    p.y = 400;
    p.speed = 0.4;
    stepPuffs([p], 100000, 1000, 800, 0);
    expect(400 - p.y).toBeLessThan(2);
  });
});

describe('ParticleCanvas reduced motion', () => {
  it('draws a static frame and never calls requestAnimationFrame', () => {
    const ctx = {
      clearRect: vi.fn(), drawImage: vi.fn(), setTransform: vi.fn(), save: vi.fn(),
      restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), beginPath: vi.fn(),
      arc: vi.fn(), fill: vi.fn(), fillRect: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      globalAlpha: 1, fillStyle: '',
    };
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    render(<ParticleCanvas />);
    expect(ctx.clearRect).toHaveBeenCalled();
    expect(raf).not.toHaveBeenCalled();
    getContext.mockRestore();
    raf.mockRestore();
  });
});
