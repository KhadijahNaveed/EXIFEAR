// Covers R15.12: scroll reveal as progressive enhancement (content visible unless hook runs)

import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

import { useReducedMotion } from '../context/ReducedMotionContext';

export interface UseRevealOptions {
  /** Milliseconds to wait after intersecting before showing. */
  delay?: number;
}

export function useReveal<T extends HTMLElement = HTMLElement>(
  options: UseRevealOptions = {},
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const reducedMotion = useReducedMotion();
  const delay = options.delay ?? 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    el.setAttribute('data-reveal', 'pending');

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const show = (): void => {
          el.setAttribute('data-reveal', 'shown');
        };
        if (delay > 0) timer = setTimeout(show, delay);
        else show();
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timer !== undefined) clearTimeout(timer);
      el.removeAttribute('data-reveal');
    };
  }, [reducedMotion, delay]);

  return ref;
}

export default useReveal;
