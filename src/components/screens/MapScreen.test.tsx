// Covers R1.4: OpenStreetMap disclosure
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Action, Photo } from '../../types';
import MapScreen from './MapScreen';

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
afterEach(() => cleanup());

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
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    expect(screen.getByRole('heading', { name: 'Where your photos have been' })).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(/Map tiles are fetched from OpenStreetMap\./)).toBeTruthy();
    expect(screen.queryByTestId('map-mount')).toBeNull();
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('"I understand" acknowledges and shows map-mount', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] });
    fireEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(screen.getByTestId('map-mount')).toBeTruthy();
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

  it('requires acknowledgement again after RESET', () => {
    renderScreen();
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] }, { type: 'OSM_NOTICE_ACK' });
    expect(screen.getByTestId('map-mount')).toBeTruthy();
    dispatch({ type: 'RESET' }, { type: 'PHOTOS_LOADED', photos: [makePhoto('b', true)] });
    expect(screen.queryByTestId('map-mount')).toBeNull();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
