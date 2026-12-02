// Covers R8.4, R8.5, R8.6: photo grid eye indicators
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Action, Photo } from '../../types';
import { AI_SCAN_MIN_MS } from '../../types/constants';
import PhotoGridScreen from './PhotoGridScreen';

vi.mock('../particles/ParticleCanvas', () => ({ default: () => null }));
vi.mock('../../hooks/usePlacesReady', () => ({ usePlacesReady: () => false }));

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
  URL.createObjectURL = vi.fn(() => 'blob:stub');
});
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

function renderScreen(photos: Photo[]) {
  const result = render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter>
            <Capture />
            <PhotoGridScreen />
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
  act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos }));
  return result;
}

const THREE = (): Photo[] => [
  makePhoto('a', 'user', true),
  makePhoto('b', 'user', false),
  makePhoto('c', 'user', true),
];

describe('PhotoGridScreen', () => {
  it('renders every photo and the leak summary', () => {
    renderScreen(THREE());
    expect(screen.getByRole('heading', { level: 1, name: /every photo is watching/i })).toBeTruthy();
    expect(screen.getAllByTestId('photo-thumbnail')).toHaveLength(3);
    const summary = screen.getByText(/photos leak their/i);
    expect(summary.textContent).toContain('2 of 3 photos leak their');
    expect(screen.queryByText('Demo Data')).toBeNull();
  });

  it('filters to leaking and clean photos', () => {
    renderScreen(THREE());
    const leaking = screen.getByRole('button', { name: 'Leaking location' });
    fireEvent.click(leaking);
    expect(leaking.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByTestId('photo-thumbnail')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Clean' }));
    expect(screen.getAllByTestId('photo-thumbnail')).toHaveLength(1);
    expect(screen.getByText('No location data')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByTestId('photo-thumbnail')).toHaveLength(3);
  });

  it('shows an empty state when a filter has no matches', () => {
    renderScreen([makePhoto('a', 'user', true)]);
    fireEvent.click(screen.getByRole('button', { name: 'Clean' }));
    expect(screen.getByText(/no photos match/i)).toBeTruthy();
  });

  it('scan button goes busy then idle, and the summary counts markers', async () => {
    vi.useFakeTimers();
    try {
      renderScreen(THREE());
      act(() => {
        dispatchRef?.({ type: 'AI_FINGERPRINT_DONE', photoId: 'a', result: { status: 'detected' } });
        dispatchRef?.({ type: 'AI_FINGERPRINT_DONE', photoId: 'b', result: { status: 'error' } });
      });
      expect(screen.getByText(/AI scan: 1 of 3 photos carry AI markers · 1 check failed/)).toBeTruthy();

      const button = screen.getByRole('button', { name: 'Scan for AI fingerprints' });
      fireEvent.click(button);
      const busy = screen.getByRole('button', { name: 'Scanning…' });
      expect(busy.getAttribute('aria-busy')).toBe('true');
      expect((busy as HTMLButtonElement).disabled).toBe(true);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(AI_SCAN_MIN_MS);
      });
      const idle = screen.getByRole('button', { name: 'Scan for AI fingerprints' });
      expect((idle as HTMLButtonElement).disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('links onward and shows Demo Data in sample sessions', () => {
    renderScreen([makePhoto('s', 'sample', true)]);
    expect(screen.getByRole('link', { name: /blind the ghost/i }).getAttribute('href')).toBe('/blind-ghost');
    expect(screen.getByRole('link', { name: /back to the story/i }).getAttribute('href')).toBe('/ghost-speaks');
    expect(screen.getAllByText('Demo Data').length).toBeGreaterThan(0);
  });
});
