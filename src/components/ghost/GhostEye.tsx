// Decorative Ghost Eye (R15.4, R15.5, R8.8): almond eye, red iris, optional pupil tracking and blink

import { useEffect, useId, useRef } from 'react';

import { useReducedMotion } from '../../context/ReducedMotionContext';
import { EYE_PUPIL_MAX_OFFSET_PX } from '../../types/constants';

import styles from './GhostEye.module.css';

export interface Point {
  x: number;
  y: number;
}

export interface GhostEyeProps {
  size?: number;
  glow?: 'red' | 'dim';
  tracking?: boolean;
  className?: string;
}

const VIEW_W = 200;
const VIEW_H = 100;
const ALMOND = 'M6 50 Q100 -10 194 50 Q100 110 6 50 Z';

/**
 * Offset of the pupil from the eye centre toward the pointer, with its
 * length clamped to `max`. Non-finite input yields a zero offset.
 */
export function computePupilOffset(
  eyeCenter: Point,
  pointer: Point,
  max: number = EYE_PUPIL_MAX_OFFSET_PX,
): Point {
  const dx = pointer.x - eyeCenter.x;
  const dy = pointer.y - eyeCenter.y;
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist === 0) return { x: 0, y: 0 };
  // Scale at most `max`; the small distance makes the eye follow smoothly near centre.
  const length = Math.min(dist, max);
  return { x: (dx / dist) * length, y: (dy / dist) * length };
}

// Fine radial strokes around the iris
const IRIS_STROKES = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2;
  const inner = 14 + (i % 3) * 2;
  const outer = 30 - (i % 4);
  return {
    key: i,
    x1: 100 + Math.cos(a) * inner,
    y1: 50 + Math.sin(a) * inner,
    x2: 100 + Math.cos(a) * outer,
    y2: 50 + Math.sin(a) * outer,
    dark: i % 2 === 0,
  };
});

export default function GhostEye({
  size = 160,
  glow = 'red',
  tracking = false,
  className,
}: GhostEyeProps) {
  const reducedMotion = useReducedMotion();
  const uid = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const irisRef = useRef<SVGGElement>(null);

  const ids = {
    sclera: `${uid}-sclera`,
    iris: `${uid}-iris`,
    clip: `${uid}-clip`,
  };

  useEffect(() => {
    if (!tracking || reducedMotion) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let frame = 0;
    let latest: Point | null = null;

    const apply = (): void => {
      frame = 0;
      const svg = svgRef.current;
      const iris = irisRef.current;
      if (!svg || !iris || !latest) return;
      const rect = svg.getBoundingClientRect();
      const offset = computePupilOffset(
        { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
        latest,
        EYE_PUPIL_MAX_OFFSET_PX,
      );
      // The group lives in viewBox units; convert screen px to user units.
      const scale = rect.width > 0 ? VIEW_W / rect.width : 1;
      iris.style.transform = `translate(${offset.x * scale}px, ${offset.y * scale}px)`;
    };

    const onMove = (event: PointerEvent): void => {
      latest = { x: event.clientX, y: event.clientY };
      if (frame === 0) frame = requestAnimationFrame(apply);
    };

    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [tracking, reducedMotion]);

  const classes = [
    styles.eye,
    glow === 'red' ? styles.glowRed : styles.glowDim,
    reducedMotion ? '' : styles.blinking,
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      ref={svgRef}
      className={classes}
      width={size}
      height={size * (VIEW_H / VIEW_W)}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      aria-hidden="true"
      focusable="false"
      style={{ pointerEvents: 'none' }}
    >
      <defs>
        <radialGradient id={ids.sclera} cx="50%" cy="50%" r="60%">
          <stop offset="0%" className={styles.scleraCore} />
          <stop offset="55%" className={styles.scleraMid} />
          <stop offset="100%" className={styles.scleraEdge} />
        </radialGradient>
        <radialGradient id={ids.iris} cx="50%" cy="50%" r="50%">
          <stop offset="25%" className={styles.irisCore} />
          <stop offset="70%" className={styles.irisMid} />
          <stop offset="100%" className={styles.irisEdge} />
        </radialGradient>
        <clipPath id={ids.clip}>
          <path d={ALMOND} />
        </clipPath>
      </defs>

      <path d={ALMOND} fill={`url(#${ids.sclera})`} />

      <g clipPath={`url(#${ids.clip})`}>
        <path className={styles.vein} d="M10 50 Q40 44 66 46 M12 54 Q44 58 70 52 M190 50 Q160 43 134 46 M188 55 Q156 60 130 53 M30 40 Q50 38 62 44 M170 61 Q150 62 138 56" />
        <g ref={irisRef} className={styles.irisGroup}>
          <circle cx="100" cy="50" r="31" fill={`url(#${ids.iris})`} />
          {IRIS_STROKES.map((s) => (
            <line
              key={s.key}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              className={s.dark ? styles.strokeDark : styles.stroke}
            />
          ))}
          <circle cx="100" cy="50" r="12" className={styles.pupil} />
          <circle cx="107" cy="43" r="3.5" className={styles.highlight} />
        </g>
        <rect className={styles.lid} x="0" y="-10" width={VIEW_W} height="120" />
      </g>

      <path className={styles.outline} d={ALMOND} />
    </svg>
  );
}
