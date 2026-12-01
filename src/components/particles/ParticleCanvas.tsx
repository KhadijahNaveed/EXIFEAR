// Covers R8.1, R8.2, R8.8 — layered cinematic fog on Canvas 2D; single static frame under prefers-reduced-motion

import React, { useEffect, useRef } from 'react';

import { useReducedMotion } from '../../context/ReducedMotionContext';
import { createPuffs, drawPuffs, stepPuffs } from './fogHelpers';

export default function ParticleCanvas(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let puffs = createPuffs(w, h, w);
    let rafId = 0;
    let last = 0;
    let running = false;

    const applySize = (): void => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const resize = (): void => {
      applySize();
      puffs = createPuffs(w, h, w);
      if (reducedMotion) drawPuffs(ctx, puffs, w, h, 0);
    };

    applySize();
    drawPuffs(ctx, puffs, w, h, 0);

    if (reducedMotion) {
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    const tick = (now: number): void => {
      const delta = last ? now - last : 16.7;
      last = now;
      stepPuffs(puffs, delta, w, h, now);
      drawPuffs(ctx, puffs, w, h, now);
      rafId = requestAnimationFrame(tick);
    };

    const start = (): void => {
      if (running || document.hidden) return;
      running = true;
      last = 0;
      rafId = requestAnimationFrame(tick);
    };
    const stop = (): void => {
      running = false;
      cancelAnimationFrame(rafId);
    };
    const onVisibility = (): void => {
      if (document.hidden) stop();
      else start();
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
}
