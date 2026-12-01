// Covers R16: geocoding hook (consent gate, GPS-only requests, dedupe, no console.error)

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';

import { AppProvider, useAppContext } from '../context/AppContext';
import { clearGeocodeCache } from '../modules/geocoder';
import { useGeocoding } from './useGeocoding';
import type { Action, AppState, Photo } from '../types/index';

function makePhoto(id: string, gps?: { latitude: number; longitude: number }): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: { c2paClaimPresent: false, rawXmpFields: {}, ...(gps ? { gps } : {}) },
    cleanStatus: 'idle',
  };
}

let latest: AppState | null = null;
let dispatchRef: React.Dispatch<Action> | null = null;

function Probe({ photos }: { photos: Photo[] }): React.ReactElement {
  const { state, dispatch } = useAppContext();
  latest = state;
  dispatchRef = dispatch;
  useGeocoding();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos });
  }, [dispatch, photos]);
  return <div />;
}

const okBody = {
  results: [
    {
      formattedAddress: 'Chicago, IL, USA',
      addressComponents: [{ longText: 'Chicago', shortText: 'Chicago', types: ['locality'] }],
    },
  ],
};

const A = { latitude: 41.88, longitude: -87.63 };
const B = { latitude: 48.85, longitude: 2.35 };

let fetchMock: ReturnType<typeof vi.fn>;
let errSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearGeocodeCache();
  latest = null;
  dispatchRef = null;
  fetchMock = vi.fn(async () => new Response(JSON.stringify(okBody), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key');
  errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  errSpy.mockRestore();
});

function mount(photos: Photo[]): void {
  render(
    <AppProvider>
      <Probe photos={photos} />
    </AppProvider>,
  );
}

describe('useGeocoding', () => {
  it('makes no request before consent', async () => {
    mount([makePhoto('a', A)]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(latest?.photos[0].geocode).toBeUndefined();
  });

  it('makes no request when consent is denied', async () => {
    mount([makePhoto('a', A)]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));
    act(() => dispatchRef?.({ type: 'GEOCODE_CONSENT', consent: 'denied' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests once after consent and stores the result', async () => {
    mount([makePhoto('a', A)]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));
    act(() => dispatchRef?.({ type: 'GEOCODE_CONSENT', consent: 'granted' }));
    await waitFor(() => expect(latest?.photos[0].geocode?.status).toBe('success'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/location/41.88,-87.63');
  });

  it('never requests photos without GPS and shares one request for equal coordinates', async () => {
    mount([makePhoto('a', A), makePhoto('b', A), makePhoto('c'), makePhoto('d', B)]);
    await waitFor(() => expect(latest?.photos).toHaveLength(4));
    act(() => dispatchRef?.({ type: 'GEOCODE_CONSENT', consent: 'granted' }));
    await waitFor(() => {
      expect(latest?.photos[0].geocode?.status).toBe('success');
      expect(latest?.photos[1].geocode?.status).toBe('success');
      expect(latest?.photos[3].geocode?.status).toBe('success');
    });
    expect(latest?.photos[2].geocode).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(errSpy).not.toHaveBeenCalled();
  });
});
