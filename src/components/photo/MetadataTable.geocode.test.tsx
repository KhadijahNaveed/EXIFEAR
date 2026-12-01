// Covers R16: consent notice + geocoding hook + MetadataTable, with mocked extractor and fetch

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('../../modules/extractor', () => ({
  extractMetadata: vi.fn(async () => ({
    metadata: {
      c2paClaimPresent: false,
      rawXmpFields: {},
      gps: { latitude: 41.88, longitude: -87.63 },
    },
  })),
}));

import { AppProvider, useAppContext } from '../../context/AppContext';
import { SoundProvider } from '../../context/SoundContext';
import ExtractionRunner from '../layout/ExtractionRunner';
import GeocodeConsentNotice from '../ui/GeocodeConsentNotice';
import { clearGeocodeCache } from '../../modules/geocoder';
import MetadataTable from './MetadataTable';
import type { Photo } from '../../types';

const PHOTO: Photo = {
  id: 'p1',
  file: new File(['x'], 'p1.jpg', { type: 'image/jpeg' }),
  objectUrl: 'blob:p1',
  source: 'user',
  metadata: null,
  cleanStatus: 'idle',
};

function Loader(): React.ReactElement {
  const { state, dispatch } = useAppContext();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos: [PHOTO] });
  }, [dispatch]);
  const p = state.photos[0];
  return p ? <MetadataTable metadata={p.metadata} geocode={p.geocode} /> : <div />;
}

function mount(): void {
  render(
    <AppProvider>
      <SoundProvider>
        <ExtractionRunner />
        <GeocodeConsentNotice />
        <Loader />
      </SoundProvider>
    </AppProvider>,
  );
}

const googleBody = {
  results: [
    {
      formattedAddress: 'Millennium Park, Chicago, IL, USA',
      addressComponents: [
        { longText: 'Millennium Park', shortText: 'Millennium Park', types: ['park'] },
      ],
    },
  ],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  clearGeocodeCache();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('reverse geocoding flow', () => {
  it('shows the Google label after consent', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(googleBody), { status: 200 }));
    mount();
    const accept = await screen.findByRole('button', { name: 'Reveal place names' });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(accept);

    const result = await screen.findByTestId('geocode-result');
    expect(result.textContent).toContain('Millennium Park');
    expect(result.textContent).toContain('via Google Maps');
    expect(screen.getByText('41.88000, -87.63000')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reveal place names' })).toBeNull();
  });

  it('shows the loading text while the request is pending', async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Reveal place names' }));
    const loading = await screen.findByTestId('geocode-loading');
    expect(loading.textContent).toBe('Looking up the place…');
    expect(loading.getAttribute('aria-live')).toBe('polite');
  });

  it('keeps the coordinates and the offline city when Google fails', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 403, message: 'denied', status: 'PERMISSION_DENIED' } }),
        { status: 403 },
      ),
    );
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Reveal place names' }));

    const err = await screen.findByTestId('geocode-error');
    expect(err.textContent).toContain('Place name unavailable');
    expect(err.textContent).toContain('PERMISSION_DENIED');
    expect(screen.getByText('41.88000, -87.63000')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('place-name').textContent).toContain('Chicago'));
  });

  it('hides the consent notice and makes no request without an API key', async () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
    mount();
    await waitFor(() => expect(screen.getByText('41.88000, -87.63000')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Reveal place names' })).toBeNull();
    expect(screen.queryByTestId('geocode-loading')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('makes no request when the user keeps it offline', async () => {
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Keep it offline' }));
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('geocode-result')).toBeNull();
  });
});
