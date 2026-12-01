// Covers R7.5, R8.8, R9.4: typewriter reveal at 30 ms/char, skip, screen-reader text, reduced motion
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { STORY_CHAR_MS } from '../../types/constants';
import StoryReveal from './StoryReveal';

const TEXT = 'I see you. Inference: you may spend nights near the lake. Goodbye.';

function stubMatchMedia(reduced: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: reduced && query.includes('reduce'),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function renderStory(onDone?: () => void, onProgress?: (s: number, t: number) => void) {
  return render(
    <ReducedMotionProvider>
      <StoryReveal text={TEXT} onDone={onDone} onProgress={onProgress} />
    </ReducedMotionProvider>,
  );
}

const animated = () => screen.getByTestId('story-animated-text');

beforeEach(() => {
  vi.useFakeTimers();
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('StoryReveal', () => {
  it('grows over time and fires onDone after length x 30 ms', () => {
    const onDone = vi.fn();
    const onProgress = vi.fn();
    renderStory(onDone, onProgress);
    expect(animated().textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(STORY_CHAR_MS * 5);
    });
    expect(animated().textContent).toBe(TEXT.slice(0, 5));
    expect(onProgress).toHaveBeenLastCalledWith(5, TEXT.length);
    expect(onDone).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(STORY_CHAR_MS * (TEXT.length - 5));
    });
    expect(animated().textContent).toBe(TEXT);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('exposes the full text to screen readers from the start and hides the animation', () => {
    renderStory();
    expect(screen.getByTestId('story-full-text').textContent).toBe(TEXT);
    expect(animated().getAttribute('aria-hidden')).toBe('true');
  });

  it('Skip shows the full text at once and fires onDone', () => {
    const onDone = vi.fn();
    renderStory(onDone);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(animated().textContent).toBe(TEXT);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  });

  it('emphasises the Inference sentence', () => {
    renderStory();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    const spans = Array.from(animated().querySelectorAll('span'));
    const emphasised = spans.find((s) => s.textContent?.startsWith('Inference:'));
    expect(emphasised?.textContent).toBe('Inference: you may spend nights near the lake.');
    expect(emphasised?.className).toContain('emphasis');
  });

  it('shows everything immediately and calls onDone under reduced motion', () => {
    stubMatchMedia(true);
    const onDone = vi.fn();
    renderStory(onDone);
    expect(animated().textContent).toBe(TEXT);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('clears its timer on unmount', () => {
    const onDone = vi.fn();
    const { unmount } = renderStory(onDone);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(onDone).not.toHaveBeenCalled();
  });
});
