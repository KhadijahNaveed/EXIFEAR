// Covers R7.5, R8.8, R9.4: typewriter story reveal with skip, screen-reader full text and reduced motion

import { useEffect, useMemo, useRef, useState } from 'react';

import { useReducedMotion } from '../../context/ReducedMotionContext';
import { STORY_CHAR_MS } from '../../types/constants';

import styles from './StoryReveal.module.css';

export interface StoryRevealProps {
  text: string;
  onDone?: () => void;
  onProgress?: (shown: number, total: number) => void;
  className?: string;
}

interface Segment {
  start: number;
  end: number;
  emphasis: boolean;
}

const INFERENCE_MARKER = 'Inference:';

/** Split text into plain and emphasised ranges; the "Inference:" sentence is emphasised. */
function splitSegments(text: string): Segment[] {
  const start = text.indexOf(INFERENCE_MARKER);
  if (start === -1) return [{ start: 0, end: text.length, emphasis: false }];
  const stop = text.indexOf('. ', start);
  const end = stop === -1 ? text.length : stop + 1;
  const segments: Segment[] = [];
  if (start > 0) segments.push({ start: 0, end: start, emphasis: false });
  segments.push({ start, end, emphasis: true });
  if (end < text.length) segments.push({ start: end, end: text.length, emphasis: false });
  return segments;
}

export default function StoryReveal({ text, onDone, onProgress, className }: StoryRevealProps) {
  const reducedMotion = useReducedMotion();
  const total = text.length;
  const [count, setCount] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const doneNotified = useRef(false);
  const onDoneRef = useRef(onDone);
  const onProgressRef = useRef(onProgress);
  onDoneRef.current = onDone;
  onProgressRef.current = onProgress;

  // A new text restarts the reveal.
  useEffect(() => {
    setCount(0);
    setSkipped(false);
    doneNotified.current = false;
  }, [text]);

  const shown = reducedMotion || skipped ? total : Math.min(count, total);
  const finished = shown >= total;

  useEffect(() => {
    if (reducedMotion || skipped || finished) return;
    const timer = setInterval(() => {
      setCount((c) => c + 1);
    }, STORY_CHAR_MS);
    return () => clearInterval(timer);
  }, [reducedMotion, skipped, finished, text]);

  useEffect(() => {
    onProgressRef.current?.(shown, total);
  }, [shown, total]);

  useEffect(() => {
    if (!finished || doneNotified.current) return;
    doneNotified.current = true;
    onDoneRef.current?.();
  }, [finished]);

  const segments = useMemo(() => splitSegments(text), [text]);

  return (
    <div className={[styles.story, className ?? ''].filter(Boolean).join(' ')}>
      <p className={styles.srOnly} data-testid="story-full-text">
        {text}
      </p>
      <p className={styles.text} aria-hidden="true" data-testid="story-animated-text">
        {segments.map((seg) => {
          const visible = Math.max(0, Math.min(seg.end, shown) - seg.start);
          return (
            <span key={seg.start} className={seg.emphasis ? styles.emphasis : undefined}>
              {text.slice(seg.start, seg.start + visible)}
            </span>
          );
        })}
        {!finished && <span className={styles.caret} />}
      </p>
      {!finished && (
        <button
          type="button"
          className={styles.skip}
          onClick={() => setSkipped(true)}
        >
          Skip
        </button>
      )}
    </div>
  );
}
