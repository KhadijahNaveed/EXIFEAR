// Reverse geocoding via Google Geocoding API v4. The only module that calls Google. No React, no exifr.
// Only the rounded latitude and longitude are ever sent. Covers R16.

import { GEOCODE_COORD_DECIMALS, GEOCODE_TIMEOUT_MS } from '../types/constants';
import type { GeocodeComponents, GeocodeResult, GpsData } from '../types';

export const GEOCODE_ENDPOINT = 'https://geocode.googleapis.com/v4/geocode/location';
export const GEOCODE_FIELD_MASK =
  'results.formattedAddress,results.addressComponents,results.types,results.granularity';

export interface ReverseGeocodeOptions {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Session cache: the same coordinates share one request. Errors and timeouts are evicted. */
const cache = new Map<string, Promise<GeocodeResult>>();

const LANDMARK_TYPES = [
  'park',
  'point_of_interest',
  'tourist_attraction',
  'natural_feature',
  'airport',
  'establishment',
];

interface AddressComponent {
  longText: string;
  types: string[];
}

// ── Type guards ───────────────────────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');

function toComponents(v: unknown): AddressComponent[] {
  if (!Array.isArray(v)) return [];
  const out: AddressComponent[] = [];
  for (const c of v as unknown[]) {
    if (!isRecord(c)) continue;
    const text = typeof c.longText === 'string' ? c.longText.trim() : '';
    if (text && isStringArray(c.types)) out.push({ longText: text, types: c.types });
  }
  return out;
}

function findText(components: AddressComponent[], types: string[]): string | undefined {
  for (const type of types) {
    const hit = components.find((c) => c.types.includes(type));
    if (hit) return hit.longText;
  }
  return undefined;
}

// ── Response parsing ──────────────────────────────────────────────────────────

/** Turns a Google v4 response body into a result. Uses only fields Google returned. */
export function parseGeocodeResponse(body: unknown): GeocodeResult {
  if (!isRecord(body)) return { status: 'error', error: 'Unexpected response from Google' };
  const results = body.results;
  if (results === undefined) return { status: 'no_results' };
  if (!Array.isArray(results)) return { status: 'error', error: 'Unexpected response from Google' };
  const first: unknown = results[0];
  if (!isRecord(first)) return { status: 'no_results' };

  const comps = toComponents(first.addressComponents);
  const formattedAddress =
    typeof first.formattedAddress === 'string' && first.formattedAddress.trim()
      ? first.formattedAddress.trim()
      : undefined;
  const granularity = typeof first.granularity === 'string' ? first.granularity : undefined;

  const components: GeocodeComponents = {};
  const landmark = findText(comps, LANDMARK_TYPES);
  const street = findText(comps, ['route']);
  const neighborhood = findText(comps, ['neighborhood', 'sublocality', 'sublocality_level_1']);
  const city = findText(comps, ['locality', 'postal_town']);
  const region = findText(comps, ['administrative_area_level_1']);
  const country = findText(comps, ['country']);
  if (landmark) components.landmark = landmark;
  if (street) components.street = street;
  if (neighborhood) components.neighborhood = neighborhood;
  if (city) components.city = city;
  if (region) components.region = region;
  if (country) components.country = country;

  const join = (...parts: Array<string | undefined>): string | undefined => {
    const kept = parts.filter((p): p is string => Boolean(p));
    return kept.length > 0 ? kept.join(', ') : undefined;
  };
  const label =
    landmark ??
    join(street, neighborhood) ??
    join(city, region) ??
    country ??
    formattedAddress;

  if (!label) return { status: 'no_results' };
  const result: GeocodeResult = { status: 'success', label, components };
  if (formattedAddress) result.formattedAddress = formattedAddress;
  if (granularity) result.granularity = granularity;
  return result;
}

function describeGoogleError(httpStatus: number, body: unknown): string {
  if (isRecord(body) && isRecord(body.error)) {
    const status = typeof body.error.status === 'string' ? body.error.status : undefined;
    const message = typeof body.error.message === 'string' ? body.error.message : undefined;
    if (status || message) {
      return `Google refused the lookup: ${[status, message].filter(Boolean).join(' – ')}`;
    }
  }
  return `Google lookup failed (HTTP ${httpStatus})`;
}

// ── Request ───────────────────────────────────────────────────────────────────

const roundCoord = (v: number): number => {
  const f = 10 ** GEOCODE_COORD_DECIMALS;
  return Math.round(v * f) / f;
};

async function request(
  lat: number,
  lng: number,
  apiKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<GeocodeResult> {
  const params = new URLSearchParams({
    key: apiKey,
    fields: GEOCODE_FIELD_MASK,
    languageCode: 'en',
  });
  const url = `${GEOCODE_ENDPOINT}/${lat},${lng}?${params.toString()}`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      credentials: 'omit',
      signal: controller.signal,
    });
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    if (!response.ok) return { status: 'error', error: describeGoogleError(response.status, body) };
    if (body === undefined) return { status: 'error', error: 'Unexpected response from Google' };
    return parseGeocodeResponse(body);
  } catch (e) {
    if (timedOut) {
      return { status: 'timeout', error: `Google did not answer within ${Math.round(timeoutMs / 1000)} s` };
    }
    const msg = e instanceof Error && e.message ? e.message : 'request failed';
    return { status: 'error', error: `Network error: ${msg}` };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Looks up the place at a GPS position. Never throws. Sends only the rounded
 * latitude and longitude (in the URL path) plus the key, field mask and language.
 */
export function reverseGeocode(
  gps: GpsData,
  options: ReverseGeocodeOptions = {},
): Promise<GeocodeResult> {
  try {
    const apiKey = options.apiKey?.trim();
    if (!apiKey) return Promise.resolve({ status: 'unconfigured' });
    if (!Number.isFinite(gps.latitude) || !Number.isFinite(gps.longitude)) {
      return Promise.resolve({ status: 'error', error: 'Invalid coordinates' });
    }
    const lat = roundCoord(gps.latitude);
    const lng = roundCoord(gps.longitude);
    const key = `${lat},${lng}`;

    const cached = cache.get(key);
    if (cached) return cached;

    const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    const promise = request(lat, lng, apiKey, fetchImpl, options.timeoutMs ?? GEOCODE_TIMEOUT_MS)
      .catch((): GeocodeResult => ({ status: 'error', error: 'Lookup failed' }))
      .then((result) => {
        // Errors and timeouts are not kept, so a later call retries.
        if (result.status === 'error' || result.status === 'timeout') {
          if (cache.get(key) === promise) cache.delete(key);
        }
        return result;
      });
    cache.set(key, promise);
    return promise;
  } catch {
    return Promise.resolve({ status: 'error', error: 'Lookup failed' });
  }
}

/** Clears the whole session cache, or only the entry for one position (to force a retry). */
export function clearGeocodeCache(gps?: GpsData): void {
  if (!gps) {
    cache.clear();
    return;
  }
  cache.delete(`${roundCoord(gps.latitude)},${roundCoord(gps.longitude)}`);
}
