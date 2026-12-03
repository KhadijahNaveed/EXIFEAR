// Covers R5.1, R5.2, R5.4, R5.5, R1.4: Google map
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import type { Photo } from '../../types';
import MapView from './GoogleMapView';

vi.mock('@googlemaps/js-api-loader', () => ({
  setOptions: vi.fn(),
  importLibrary: vi.fn(),
}));

const clusterer = { clearMarkers: vi.fn() };
vi.mock('@googlemaps/markerclusterer', () => ({
  MarkerClusterer: vi.fn(),
}));

interface FakeMarker {
  listeners: Record<string, () => void>;
  addListener: (name: string, cb: () => void) => void;
  setMap: () => void;
}

let createdMarkers: FakeMarker[] = [];
let mapOptions: google.maps.MapOptions | undefined;

function installGoogle(): void {
  class FakeMap {
    constructor(_el: unknown, options: google.maps.MapOptions) {
      mapOptions = options;
    }
    fitBounds = vi.fn();
    getZoom = vi.fn(() => 5);
    setZoom = vi.fn();
  }
  class FakeMarkerImpl implements FakeMarker {
    listeners: Record<string, () => void> = {};
    constructor() {
      createdMarkers.push(this);
    }
    addListener(name: string, cb: () => void): void {
      this.listeners[name] = cb;
    }
    setMap(): void {}
  }
  class FakeBounds {
    extend = vi.fn();
  }
  (globalThis as unknown as { google: unknown }).google = {
    maps: {
      Map: FakeMap,
      Marker: FakeMarkerImpl,
      LatLngBounds: FakeBounds,
      MapTypeControlStyle: { HORIZONTAL_BAR: 1 },
      ControlPosition: { TOP_LEFT: 5 },
      event: { clearInstanceListeners: vi.fn(), addListenerOnce: vi.fn() },
    },
  };
}

function makePhoto(id: string, lat: number, lng: number): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'sample',
    metadata: { c2paClaimPresent: false, rawXmpFields: {}, gps: { latitude: lat, longitude: lng } },
    cleanStatus: 'idle',
  };
}

function renderMap(photos: Photo[], onSelect = vi.fn()) {
  return render(
    <MemoryRouter>
      <MapView photos={photos} onSelectPhoto={onSelect} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  createdMarkers = [];
  installGoogle();
  vi.mocked(importLibrary).mockReset();
  vi.mocked(importLibrary).mockResolvedValue({} as never);
  vi.mocked(setOptions).mockReset();
  clusterer.clearMarkers.mockReset();
  vi.mocked(MarkerClusterer).mockReset();
  vi.mocked(MarkerClusterer).mockImplementation(function () {
    return clusterer as never;
  } as never);
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('GoogleMapView', () => {
  it('shows a message and never calls the loader without a key', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
    renderMap([makePhoto('a', 1, 2)]);
    expect(screen.getByText('Map unavailable: no Google Maps key is configured.')).toBeTruthy();
    expect(importLibrary).not.toHaveBeenCalled();
  });

  it('creates one marker per photo and passes all to the clusterer', async () => {
    renderMap([makePhoto('a', 1, 2), makePhoto('b', 1, 2), makePhoto('c', 3, 4)]);
    await waitFor(() => expect(MarkerClusterer).toHaveBeenCalledTimes(1));
    expect(createdMarkers).toHaveLength(3);
    const args = vi.mocked(MarkerClusterer).mock.calls[0][0];
    expect(args.markers).toHaveLength(3);
  });

  it('enables the map type control with satellite view', async () => {
    renderMap([makePhoto('a', 1, 2)]);
    await waitFor(() => expect(MarkerClusterer).toHaveBeenCalled());
    expect(mapOptions?.mapTypeControl).toBe(true);
    expect(mapOptions?.mapTypeId).toBe('roadmap');
    expect(mapOptions?.mapTypeControlOptions?.mapTypeIds).toContain('satellite');
  });

  it('reports a loader failure through onError', async () => {
    vi.mocked(importLibrary).mockRejectedValue(new Error('network down'));
    const onError = vi.fn();
    render(
      <MemoryRouter>
        <MapView photos={[makePhoto('a', 1, 2)]} onSelectPhoto={vi.fn()} onError={onError} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(onError).toHaveBeenCalledWith('network down'));
  });

  it('calls onSelectPhoto when a marker is clicked', async () => {
    const onSelect = vi.fn();
    renderMap([makePhoto('a', 1, 2)], onSelect);
    await waitFor(() => expect(createdMarkers).toHaveLength(1));
    createdMarkers[0].listeners.click();
    expect(onSelect).toHaveBeenCalledWith('a');
  });

  it('shows an error when the loader rejects', async () => {
    vi.mocked(importLibrary).mockRejectedValue(new Error('network down'));
    renderMap([makePhoto('a', 1, 2)]);
    expect(await screen.findByText(/The map could not load: network down\./)).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/photos');
  });

  it('shows an error when gm_authFailure is called', async () => {
    renderMap([makePhoto('a', 1, 2)]);
    await waitFor(() => expect(MarkerClusterer).toHaveBeenCalled());
    act(() => {
      window.gm_authFailure?.();
    });
    expect(await screen.findByText(/The map could not load:/)).toBeTruthy();
  });

  it('clears the clusterer on unmount', async () => {
    const { unmount } = renderMap([makePhoto('a', 1, 2)]);
    await waitFor(() => expect(MarkerClusterer).toHaveBeenCalled());
    unmount();
    expect(clusterer.clearMarkers).toHaveBeenCalled();
  });
});
