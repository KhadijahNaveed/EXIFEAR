// Covers R7.5, R8.8, R9.4: Ghost Speaks screen waiting state, story, actions and demo badge
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import type { Action, Photo } from '../../types';
import GhostSpeaksScreen from './GhostSpeaksScreen';

vi.mock('../particles/ParticleCanvas', () => ({ default: () => null }));

const STORY = 'On Friday, you may have been near Chicago. Inference: you may spend evenings here.';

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

beforeAll(() => stubMatchMedia(true));
afterEach(() => cleanup());

function makePhoto(id: string, source: Photo['source'], gps: boolean): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source,
    metadata: {
      c2paClaimPresent: false,
      rawXmpFields: {},
      ...(gps ? { gps: { latitude: 41.8, longitude: -87.6 } } : {}),
    },
    cleanStatus: 'idle',
  };
}

let dispatchRef: ((a: Action) => void) | null = null;
function Capture(): null {
  dispatchRef = useAppContext().dispatch;
  return null;
}

function renderScreen() {
  return render(
    <AppProvider>
      <ReducedMotionProvider>
        <MemoryRouter>
          <Capture />
          <GhostSpeaksScreen />
        </MemoryRouter>
      </ReducedMotionProvider>
    </AppProvider>,
  );
}

function dispatch(...actions: Action[]): void {
  act(() => {
    actions.forEach((a) => dispatchRef?.(a));
  });
}

describe('GhostSpeaksScreen', () => {
  it('shows the waiting state while the story is null', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', 'user', true)] });
    expect(screen.getByRole('heading', { level: 1, name: /the ghost speaks/i })).toBeTruthy();
    expect(screen.getByText(/The ghost is reading your photos/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('1 of 1');
    expect(screen.queryByRole('link', { name: /blind the ghost/i })).toBeNull();
  });

  it('links each thumbnail to its detail page', () => {
    renderScreen();
    dispatch({
      type: 'PHOTOS_LOADED',
      photos: [makePhoto('a', 'user', true), makePhoto('b', 'user', false)],
    });
    expect(
      screen.getByRole('link', { name: 'View details for a.jpg' }).getAttribute('href'),
    ).toBe('/photos/a');
    expect(
      screen.getByRole('link', { name: 'View details for b.jpg' }).getAttribute('href'),
    ).toBe('/photos/b');
  });

  it('shows the story and the next-step links as soon as the story is set', () => {
    renderScreen();
    dispatch(
      { type: 'PHOTOS_LOADED', photos: [makePhoto('a', 'user', true), makePhoto('b', 'user', false)] },
      { type: 'STORY_GENERATED', story: { text: STORY, templateId: 'gps_basic' } },
    );
    expect(screen.getByTestId('story-full-text').textContent).toBe(STORY);
    expect(screen.getByRole('link', { name: /see where you've been/i }).getAttribute('href')).toBe('/map');
    expect(screen.getByRole('link', { name: /inspect every photo/i }).getAttribute('href')).toBe('/photos');
    expect(screen.getByRole('link', { name: /blind the ghost/i }).getAttribute('href')).toBe('/blind-ghost');
    expect(screen.getByRole('button', { name: /start over/i })).toBeTruthy();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('shows the ghost as blind after the reveal when every photo is already cleaned', () => {
    const { container } = renderScreen();
    dispatch(
      { type: 'PHOTOS_LOADED', photos: [{ ...makePhoto('a', 'user', true), cleanStatus: 'done' }] },
      { type: 'STORY_GENERATED', story: { text: STORY, templateId: 'gps_basic' } },
    );
    expect(container.querySelector('[data-state="blind"]')).not.toBeNull();
  });

  it('shows a Demo Data badge only in sample sessions', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', 'user', true)] });
    expect(screen.queryByText('Demo Data')).toBeNull();
    cleanup();

    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('s', 'sample', true)] });
    expect(screen.getByText('Demo Data')).toBeTruthy();
  });
});
