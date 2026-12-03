// Covers R5.1, R5.2, R5.4, R5.5, R1.4: Google Maps notice gating
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Action, Photo } from '../../types';
import MapScreen from './MapScreen';

vi.mock('../../hooks/usePlacesReady', () => ({ usePlacesReady: () => false }));
vi.mock('../map/MapView', () => ({
  default: ({ onSelectPhoto, photos }: { onSelectPhoto: (id: string) => void; photos: Photo[] }) => (
    <div data-testid="map-view">
      {photos.map((p) => (
        <button key={p.id} type="button" onClick={() => onSelectPhoto(p.id)}>
          {`select ${p.id}`}
        </button>
      ))}
    </div>
  ),
}));

function stubMatchMedia(): void {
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
}

beforeAll(() => stubMatchMedia());
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function makePhoto(id: string, gps: boolean): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'sample',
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
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter initialEntries={['/map']}>
            <Capture />
            <Routes>
              <Route path="/map" element={<MapScreen />} />
              <Route path="/ghost-speaks" element={<div>ghost-speaks-page</div>} />
            </Routes>
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
}

function dispatch(...actions: Action[]): void {
  act(() => {
    actions.forEach((a) => dispatchRef?.(a));
  });
}

describe('MapScreen', () => {
  it('shows the modal and no map mount before acknowledgement', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    expect(screen.getByRole('heading', { name: 'Where your photos have been' })).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(/The map is loaded from Google Maps\./)).toBeTruthy();
    expect(screen.queryByTestId('map-mount')).toBeNull();
    expect(screen.queryByTestId('map-view')).toBeNull();
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('"I understand" acknowledges and shows map-mount', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    fireEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(screen.getByTestId('map-mount')).toBeTruthy();
    expect(screen.getByTestId('map-view')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('"Not now" and Escape go back to /ghost-speaks', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.getByText('ghost-speaks-page')).toBeTruthy();
  });

  it('Escape goes back to /ghost-speaks', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByText('ghost-speaks-page')).toBeTruthy();
  });

  it('skips the modal and shows the no-location message without GPS photos', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', false)] });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('No location data was found in your photos.')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/photos');
  });

  it('opens, replaces and closes the marker detail panel', () => {
    renderScreen();
    dispatch(
      { type: 'PHOTOS_LOADED', photos: [makePhoto('a', true), makePhoto('b', true)] },
      { type: 'MAP_NOTICE_ACK' },
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'select a' }));
    expect(screen.getByRole('heading', { name: 'a.jpg' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'select b' }));
    expect(screen.getByRole('heading', { name: 'b.jpg' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'a.jpg' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('requires acknowledgement again after RESET', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] }, { type: 'MAP_NOTICE_ACK' });
    expect(screen.getByTestId('map-mount')).toBeTruthy();
    dispatch({ type: 'RESET' }, { type: 'PHOTOS_LOADED', photos: [makePhoto('b', true)] });
    expect(screen.queryByTestId('map-mount')).toBeNull();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
