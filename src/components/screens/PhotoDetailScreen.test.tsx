// Covers R4.4, R4.5, R6.6: photo detail
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Action, GpsCluster, Photo } from '../../types';
import { AI_SCAN_MIN_MS } from '../../types/constants';
import PhotoDetailScreen from './PhotoDetailScreen';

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

function makePhoto(id: string, source: Photo['source']): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source,
    metadata: null,
    cleanStatus: 'idle',
  };
}

let dispatchRef: ((a: Action) => void) | null = null;
function Capture(): null {
  dispatchRef = useAppContext().dispatch;
  return null;
}

function seed(photos: Photo[], gpsIds: string[], clusters: GpsCluster[] = []): void {
  act(() => {
    dispatchRef?.({ type: 'PHOTOS_LOADED', photos });
    for (const p of photos) {
      dispatchRef?.({
        type: 'EXTRACTION_DONE',
        photoId: p.id,
        metadata: {
          c2paClaimPresent: false,
          rawXmpFields: {},
          ...(gpsIds.includes(p.id) ? { gps: { latitude: 41.8, longitude: -87.6 } } : {}),
        },
      });
    }
    dispatchRef?.({ type: 'CLUSTERS_COMPUTED', clusters });
  });
}

function renderAt(path: string) {
  return render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter initialEntries={[path]}>
            <Capture />
            <Routes>
              <Route path="/photos/:id" element={<PhotoDetailScreen />} />
            </Routes>
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
}

const LABEL = 'Inference: you may spend a lot of time near here.';
const cluster = (ids: string[]): GpsCluster => ({
  centroid: { latitude: 41.8, longitude: -87.6 },
  photoIds: ids,
  inferenceLabel: LABEL,
});

describe('PhotoDetailScreen', () => {
  it('shows leak details and a map link for a GPS photo', () => {
    renderAt('/photos/a');
    seed([makePhoto('a', 'user'), makePhoto('b', 'user')], ['a']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('a.jpg');
    expect(screen.getByText('Location leaked')).toBeTruthy();
    expect(screen.getByText(/41\.80000, -87\.60000/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /see it on the map/i }).getAttribute('href')).toBe('/map');
    expect(screen.getByRole('link', { name: /blind this photo/i }).getAttribute('href')).toBe('/blind-ghost');
    expect(screen.queryByText('Demo Data')).toBeNull();
  });

  it('shows the AI fingerprint badge under the "AI fingerprint" heading', () => {
    renderAt('/photos/a');
    seed([makePhoto('a', 'user')], []);
    act(() => {
      dispatchRef?.({
        type: 'AI_FINGERPRINT_DONE',
        photoId: 'a',
        result: {
          status: 'detected',
          detectedFields: [{ field: 'xmp:CreatorTool', value: 'Adobe Firefly' }],
        },
      });
    });
    expect(screen.getByRole('heading', { level: 2, name: 'AI fingerprint' })).toBeTruthy();
    expect(screen.getByText('AI Fingerprint Detected')).toBeTruthy();
    expect(screen.getByText('Adobe Firefly')).toBeTruthy();
  });

  it('"Scan this photo again" re-runs the scan and stores a result', async () => {
    vi.useFakeTimers();
    try {
      renderAt('/photos/a');
      seed([makePhoto('a', 'user')], []);
      fireEvent.click(screen.getByRole('button', { name: 'Scan this photo again' }));
      expect(screen.getByRole('button', { name: 'Scanning…' }).getAttribute('aria-busy')).toBe('true');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(AI_SCAN_MIN_MS);
      });
      expect(screen.getByText('No AI fingerprint detected')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Scan this photo again' })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows "No location data" and no map link without GPS', () => {
    renderAt('/photos/b');
    seed([makePhoto('a', 'user'), makePhoto('b', 'user')], ['a']);
    expect(screen.getByText('No location data')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /see it on the map/i })).toBeNull();
  });

  it('reports an unknown id', () => {
    renderAt('/photos/zzz');
    seed([makePhoto('a', 'user')], ['a']);
    expect(screen.getByText('This photo is no longer loaded.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /all photos/i }).getAttribute('href')).toBe('/photos');
  });

  it('renders an inference when in a cluster with 3+ GPS photos', () => {
    renderAt('/photos/a');
    const photos = ['a', 'b', 'c'].map((id) => makePhoto(id, 'user'));
    seed(photos, ['a', 'b', 'c'], [cluster(['a', 'b', 'c'])]);
    expect(screen.getByText(LABEL)).toBeTruthy();
  });

  it('renders no inference when fewer than 3 photos have GPS', () => {
    renderAt('/photos/a');
    const photos = ['a', 'b', 'c'].map((id) => makePhoto(id, 'user'));
    seed(photos, ['a', 'b'], [cluster(['a', 'b'])]);
    expect(screen.queryByText(LABEL)).toBeNull();
    expect(screen.queryByLabelText('Inferences')).toBeNull();
  });

  it('shows Demo Data badges in a sample session', () => {
    renderAt('/photos/a');
    const photos = ['a', 'b', 'c'].map((id) => makePhoto(id, 'sample'));
    seed(photos, ['a', 'b', 'c'], [cluster(['a', 'b', 'c'])]);
    expect(screen.getAllByText('Demo Data').length).toBeGreaterThan(1);
  });

  it('navigates to the neighbouring photos with wrap-around', () => {
    renderAt('/photos/a');
    seed(['a', 'b', 'c'].map((id) => makePhoto(id, 'user')), []);
    const title = () => screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(screen.getByRole('button', { name: /next photo/i }));
    expect(title()).toBe('b.jpg');
    fireEvent.click(screen.getByRole('button', { name: /previous photo/i }));
    fireEvent.click(screen.getByRole('button', { name: /previous photo/i }));
    expect(title()).toBe('c.jpg');
  });
});
