// Covers R7.5, R8.8, R9.4: decorative ghost with idle float, speaking ripple and closing eyelids

import { useId, type CSSProperties } from 'react';

import { useReducedMotion } from '../../context/ReducedMotionContext';
import { GHOST_DEFAULT_SIZE_PX, GHOST_EYE_CLOSE_MS } from '../../types/constants';

import GhostEye from './GhostEye';
import styles from './GhostCharacter.module.css';

export type GhostState = 'idle' | 'speaking' | 'blind';

export interface GhostCharacterProps {
  state: GhostState;
  size?: number;
  className?: string;
}

const VIEW_W = 200;
const VIEW_H = 240;
const BODY_ASPECT = VIEW_H / VIEW_W;
/** Eye width as a fraction of the ghost width, and eye centre positions. */
const EYE_WIDTH_RATIO = 0.3;
const EYE_LEFT_PCT = 35;
const EYE_RIGHT_PCT = 65;
const EYE_TOP_PCT = 38;

// Flowing sheet with a wavy hem
const BODY =
  'M30 110 C30 36 66 8 100 8 C134 8 170 36 170 110 L170 212 ' +
  'Q152 238 135 212 Q117 188 100 212 Q82 238 65 212 Q47 188 30 212 Z';
const HEM_GLOW = 'M30 212 Q47 188 65 212 Q82 238 100 212 Q117 188 135 212 Q152 238 170 212';

export default function GhostCharacter({
  state,
  size = GHOST_DEFAULT_SIZE_PX,
  className,
}: GhostCharacterProps) {
  const reducedMotion = useReducedMotion();
  const uid = useId();
  const ids = { body: `${uid}-body`, glow: `${uid}-glow` };

  const eyeSize = Math.round(size * EYE_WIDTH_RATIO);
  const stateClass =
    state === 'speaking' ? styles.speaking : state === 'blind' ? styles.blind : styles.idle;
  const classes = [styles.ghost, stateClass, reducedMotion ? styles.still : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  const eyeSlot = (leftPct: number) => (
    <span
      className={styles.eyeSlot}
      style={{ left: `${leftPct}%`, top: `${EYE_TOP_PCT}%` }}
    >
      <GhostEye size={eyeSize} glow="red" tracking={false} />
      <span className={styles.lid} />
    </span>
  );

  return (
    <div
      className={classes}
      data-state={state}
      aria-hidden="true"
      style={
        {
          width: size,
          height: size * BODY_ASPECT,
          '--ghost-eye-close-ms': `${GHOST_EYE_CLOSE_MS}ms`,
        } as CSSProperties
      }
    >
      <div className={styles.floater}>
        <svg
          className={styles.body}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          width={size}
          height={size * BODY_ASPECT}
          focusable="false"
        >
          <defs>
            <linearGradient id={ids.body} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className={styles.bodyTop} />
              <stop offset="100%" className={styles.bodyBottom} />
            </linearGradient>
            <radialGradient id={ids.glow} cx="50%" cy="38%" r="55%">
              <stop offset="0%" className={styles.glowCore} />
              <stop offset="100%" className={styles.glowEdge} />
            </radialGradient>
          </defs>
          <path className={styles.sheet} d={BODY} fill={`url(#${ids.body})`} />
          <path className={styles.inner} d={BODY} fill={`url(#${ids.glow})`} />
          <path className={styles.hem} d={HEM_GLOW} />
          <path className={styles.fold} d="M70 120 Q64 170 72 206 M130 120 Q136 170 128 206" />
        </svg>
        {eyeSlot(EYE_LEFT_PCT)}
        {eyeSlot(EYE_RIGHT_PCT)}
      </div>
    </div>
  );
}
