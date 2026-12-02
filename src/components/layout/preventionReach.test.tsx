// Covers R10.1: Prevention Guide within 2 taps

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '../../App';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { SoundProvider } from '../../context/SoundContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import type { Photo } from '../../types/index';

vi.mock('../particles/ParticleCanvas', () => ({ default: () => null }));
vi.mock('../map/MapView', () => ({ default: () => <div>map-view</div> }));
vi.mock('../screens/GhostSpeaksScreen', () => ({ default: () => <div>ghost-screen</div> }));
vi.mock('../screens/PhotoGridScreen', () => ({ default: () => <div>grid-screen</div> }));
vi.mock('../screens/PhotoDetailScreen', () => ({ default: () => <div>detail-screen</div> }));
vi.mock('../screens/BlindGhostScreen', () => ({ default: () => <div>blind-screen</div> }));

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
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
});

function makePhoto(): Photo {
  return {
    id: 'p1',
    file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    objectUrl: 'blob:test',
    source: 'user',
    metadata: {
      gps: { latitude: 10, longitude: 20 },
      c2paClaimPresent: false,
      rawXmpFields: {},
    },
    cleanStatus: 'idle',
  };
}

function Seed({ children }: { children: React.ReactNode }): React.ReactElement | null {
  const { state, dispatch } = useAppContext();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto()] });
  }, [dispatch]);
  // Mount the shell only once photos exist so RequirePhotos does not redirect away.
  return state.photos.length > 0 ? <>{children}</> : null;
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

const GUIDE_TITLE = 'Blind the ghost before it sees you';

function preventionLinks(): HTMLElement[] {
  return screen
    .getAllByRole('link', { hidden: true })
    .filter((l) => l.getAttribute('href') === '/prevention');
}

describe('Prevention Guide reachability', () => {
  it('is 1 tap from the landing page with 0 photos', () => {
    renderAt('/', false);
    const links = preventionLinks();
    expect(links.length).toBeGreaterThan(0);
    fireEvent.click(links[0]);
    expect(screen.getByText(GUIDE_TITLE)).toBeTruthy();
  });

  for (const route of ['/ghost-speaks', '/photos', '/photos/p1', '/map', '/blind-ghost']) {
    it(`is 1 tap from ${route} once photos are loaded`, async () => {
      renderAt(route, true);
      await screen.findAllByRole('navigation', { hidden: true });
      if (route === '/map') {
        fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
        // tap 1 sent the user to Ghost Speaks; tap 2 is the nav link
        await screen.findByText('ghost-screen');
      }
      const links = preventionLinks();
      expect(links.length).toBeGreaterThan(0);
      fireEvent.click(links[0]);
      expect(screen.getByText(GUIDE_TITLE)).toBeTruthy();
    });
  }
});
