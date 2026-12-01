// Covers R13.4–R13.7, R10.1: navigation gating

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from './App';
import { AppProvider, useAppContext } from './context/AppContext';
import { SoundProvider } from './context/SoundContext';
import { ReducedMotionProvider } from './context/ReducedMotionContext';
import type { Photo } from './types/index';

// Heavy screens are replaced with markers; the gating logic under test is real.
vi.mock('./components/screens/EntryScreen', () => ({
  default: () => <div>entry-screen</div>,
}));
vi.mock('./components/screens/MapScreen', () => ({
  default: () => <div>map-screen</div>,
}));
vi.mock('./components/screens/GhostSpeaksScreen', () => ({
  default: () => <div>ghost-screen</div>,
}));
vi.mock('./components/screens/PhotoGridScreen', () => ({
  default: () => <div>grid-screen</div>,
}));
vi.mock('./components/screens/BlindGhostScreen', () => ({
  default: () => <div>blind-screen</div>,
}));

// jsdom lacks matchMedia; provide a minimal environment implementation.
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

function makePhoto(): Photo {
  return {
    id: 'p1',
    file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    objectUrl: 'blob:test',
    source: 'user',
    metadata: null,
    cleanStatus: 'idle',
  };
}

function Seed({ children }: { children: React.ReactNode }): React.ReactElement {
  const { dispatch } = useAppContext();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto()] });
  }, [dispatch]);
  return <>{children}</>;
}

function renderAt(path: string, withPhotos: boolean) {
  const shell = <AppShell />;
  return render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter initialEntries={[path]}>
            {withPhotos ? <Seed>{shell}</Seed> : shell}
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
}

describe('navigation gating', () => {
  it('hides navigation but keeps MuteToggle with 0 photos', () => {
    renderAt('/', false);
    expect(screen.queryAllByRole('navigation')).toHaveLength(0);
    expect(screen.getByRole('button', { name: /unmute sound/i })).toBeTruthy();
  });

  it('shows both navs once photos are loaded', async () => {
    renderAt('/', true);
    expect((await screen.findAllByRole('navigation', { hidden: true })).length).toBe(2);
    expect(screen.getByRole('button', { name: /unmute sound/i })).toBeTruthy();
  });

  it('redirects /map to / with 0 photos', () => {
    renderAt('/map', false);
    expect(screen.getByText('entry-screen')).toBeTruthy();
    expect(screen.queryByText('map-screen')).toBeNull();
  });

  it('renders /prevention with 0 photos and a Back to start link', () => {
    renderAt('/prevention', false);
    expect(screen.getByText('Prevention Guide')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Back to start' });
    expect(link.getAttribute('href')).toBe('/');
  });
});
