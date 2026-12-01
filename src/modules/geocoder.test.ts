// Covers R16: Google Geocoding v4 reverse geocoding (URL, parsing, states, cache, timeout)

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { clearGeocodeCache, reverseGeocode } from './geocoder';
import type { GpsData } from '../types';

const GPS: GpsData = { latitude: 41.8781136, longitude: -87.6297982 };
const KEY = 'test-key';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const comp = (longText: string, ...types: string[]) => ({ longText, shortText: longText, types });

const CITY_ONLY = {
  results: [
    {
      formattedAddress: 'Chicago, IL, USA',
      granularity: 'APPROXIMATE',
      addressComponents: [
        comp('Chicago', 'locality', 'political'),
        comp('Illinois', 'administrative_area_level_1', 'political'),
        comp('United States', 'country', 'political'),
      ],
    },
  ],
};

beforeEach(() => {
  clearGeocodeCache();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('reverseGeocode', () => {
  it('requests the exact v4 URL with only rounded lat,lng, key, fields and languageCode, and no body', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(CITY_ONLY));
    await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://geocode.googleapis.com/v4/geocode/location/41.87811,-87.6298',
    );
    expect(Array.from(parsed.searchParams.keys()).sort()).toEqual(['fields', 'key', 'languageCode']);
    expect(parsed.searchParams.get('key')).toBe(KEY);
    expect(parsed.searchParams.get('languageCode')).toBe('en');
    expect(parsed.searchParams.get('fields')).toBe(
      'results.formattedAddress,results.addressComponents,results.types,results.granularity',
    );
    expect(init.body).toBeUndefined();
    expect(init.method).toBe('GET');
  });

  it('prefers the landmark for the label and keeps the formatted address and granularity', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      json({
        results: [
          {
            formattedAddress: 'Millennium Park, Chicago, IL, USA',
            granularity: 'ROOFTOP',
            addressComponents: [
              comp('Michigan Avenue', 'route'),
              comp('Millennium Park', 'park', 'point_of_interest'),
              comp('Chicago', 'locality'),
            ],
          },
        ],
      }),
    );
    const r = await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });
    expect(r.status).toBe('success');
    expect(r.label).toBe('Millennium Park');
    expect(r.formattedAddress).toBe('Millennium Park, Chicago, IL, USA');
    expect(r.granularity).toBe('ROOFTOP');
    expect(r.components?.city).toBe('Chicago');
  });

  it('falls back to street and neighbourhood, then to city and region', async () => {
    const street = vi.fn().mockResolvedValue(
      json({
        results: [
          {
            formattedAddress: '1 Main St',
            addressComponents: [
              comp('1', 'street_number'),
              comp('Main Street', 'route'),
              comp('Old Town', 'neighborhood'),
              comp('Chicago', 'locality'),
            ],
          },
        ],
      }),
    );
    expect((await reverseGeocode(GPS, { apiKey: KEY, fetchImpl: street })).label).toBe(
      'Main Street, Old Town',
    );

    clearGeocodeCache();
    const city = vi.fn().mockResolvedValue(json(CITY_ONLY));
    expect((await reverseGeocode(GPS, { apiKey: KEY, fetchImpl: city })).label).toBe('Chicago, Illinois');
  });

  it('returns no_results for an empty results list', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json({ results: [] }));
    const r = await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });
    expect(r.status).toBe('no_results');
    expect(r.label).toBeUndefined();
  });

  it('surfaces Google status and message on a 403', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      json({ error: { code: 403, message: 'API not enabled', status: 'PERMISSION_DENIED' } }, 403),
    );
    const r = await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });
    expect(r.status).toBe('error');
    expect(r.error).toContain('PERMISSION_DENIED');
    expect(r.error).toContain('API not enabled');
  });

  it('returns error on a network failure without throwing', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const r = await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });
    expect(r.status).toBe('error');
    expect(r.error).toContain('Failed to fetch');
  });

  it('returns timeout when Google does not answer in time', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const pending = reverseGeocode(GPS, { apiKey: KEY, fetchImpl, timeoutMs: 8000 });
    await vi.advanceTimersByTimeAsync(8000);
    expect((await pending).status).toBe('timeout');
  });

  it('returns unconfigured without calling fetch when there is no key', async () => {
    const fetchImpl = vi.fn();
    const r = await reverseGeocode(GPS, { apiKey: '', fetchImpl });
    expect(r.status).toBe('unconfigured');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fetches once for the same rounded coordinates, even concurrently', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(CITY_ONLY));
    const [a, b] = await Promise.all([
      reverseGeocode(GPS, { apiKey: KEY, fetchImpl }),
      reverseGeocode({ latitude: 41.878111, longitude: -87.629799 }, { apiKey: KEY, fetchImpl }),
    ]);
    await reverseGeocode(GPS, { apiKey: KEY, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it('does not cache errors permanently', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { code: 429, message: 'slow down', status: 'RESOURCE_EXHAUSTED' } }, 429))
      .mockResolvedValueOnce(json(CITY_ONLY));
    expect((await reverseGeocode(GPS, { apiKey: KEY, fetchImpl })).status).toBe('error');
    expect((await reverseGeocode(GPS, { apiKey: KEY, fetchImpl })).status).toBe('success');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
