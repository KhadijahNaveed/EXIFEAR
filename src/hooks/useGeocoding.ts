// Covers R16: reverse-geocodes GPS photos through Google, only after the user consented

import { useCallback, useEffect, useRef } from 'react';

import { useAppContext } from '../context/AppContext';
import { reverseGeocode } from '../modules/geocoder';
import { GEOCODE_CONCURRENCY } from '../types/constants';
import type { GeocodeConsent, Photo } from '../types/index';

export function useGeocoding(): void {
  const { state, dispatch } = useAppContext();
  const { photos, geocodeConsent } = state;

  const photosRef = useRef<Photo[]>(photos);
  photosRef.current = photos;
  const consentRef = useRef<GeocodeConsent>(geocodeConsent);
  consentRef.current = geocodeConsent;
  const inFlight = useRef<Set<string>>(new Set());
  const started = useRef<Set<string>>(new Set());
  const cancelled = useRef(false);
  const pumpRef = useRef<() => void>(() => undefined);

  const pump = useCallback((): void => {
    if (cancelled.current || consentRef.current !== 'granted') return;
    if (!import.meta.env.VITE_GOOGLE_MAPS_API_KEY) return;
    const current = photosRef.current;
    const ids = new Set(current.map((p) => p.id));
    for (const id of Array.from(started.current)) {
      if (!ids.has(id) && !inFlight.current.has(id)) started.current.delete(id);
    }

    for (const photo of current) {
      if (inFlight.current.size >= GEOCODE_CONCURRENCY) break;
      const gps = photo.metadata?.gps;
      if (!gps || photo.geocode !== undefined || started.current.has(photo.id)) continue;

      const photoId = photo.id;
      started.current.add(photoId);
      inFlight.current.add(photoId);
      dispatch({ type: 'GEOCODE_START', photoId });

      reverseGeocode(gps, { apiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY })
        .then((result) => {
          if (cancelled.current) return;
          if (!photosRef.current.some((p) => p.id === photoId)) return;
          dispatch({ type: 'GEOCODE_DONE', photoId, result });
        })
        .catch(() => {
          if (cancelled.current) return;
          if (!photosRef.current.some((p) => p.id === photoId)) return;
          dispatch({
            type: 'GEOCODE_DONE',
            photoId,
            result: { status: 'error', error: 'Lookup failed' },
          });
        })
        .finally(() => {
          inFlight.current.delete(photoId);
          pumpRef.current();
        });
    }
  }, [dispatch]);

  pumpRef.current = pump;

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    pump();
  }, [photos, geocodeConsent, pump]);
}
