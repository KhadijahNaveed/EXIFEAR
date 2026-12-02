// Covers R4.1, R4.7: runs metadata extraction for every loaded photo

import { useCallback, useEffect, useRef } from 'react';

import { useAppContext } from '../context/AppContext';
import { extractMetadata } from '../modules/extractor';
import { inspectAiFingerprint } from '../modules/c2paInspector';
import { EXTRACTION_CONCURRENCY } from '../types/constants';
import type { Photo } from '../types/index';

export interface ExtractionProgress {
  isExtracting: boolean;
  doneCount: number;
  total: number;
}

export function useExtraction(): ExtractionProgress {
  const { state, dispatch } = useAppContext();
  const { photos } = state;

  const photosRef = useRef<Photo[]>(photos);
  photosRef.current = photos;
  /** ids currently being extracted */
  const inFlight = useRef<Set<string>>(new Set());
  /** ids already started once (prevents repeats, even when no result is stored) */
  const started = useRef<Set<string>>(new Set());
  const cancelled = useRef(false);
  const pumpRef = useRef<() => void>(() => undefined);

  const pump = useCallback((): void => {
    if (cancelled.current) return;
    const current = photosRef.current;
    const ids = new Set(current.map((p) => p.id));
    // Forget ids of photos that were removed (e.g. RESET) and are no longer running.
    for (const id of Array.from(started.current)) {
      if (!ids.has(id) && !inFlight.current.has(id)) started.current.delete(id);
    }

    for (const photo of current) {
      if (inFlight.current.size >= EXTRACTION_CONCURRENCY) break;
      if (photo.metadata !== null || photo.extractionError !== undefined) continue;
      if (started.current.has(photo.id)) continue;

      started.current.add(photo.id);
      inFlight.current.add(photo.id);
      const photoId = photo.id;

      extractMetadata(photo.file)
        .then((result) => {
          if (cancelled.current) return;
          if (!photosRef.current.some((p) => p.id === photoId)) return;
          if (result.extractionError !== undefined) {
            dispatch({ type: 'EXTRACTION_ERROR', photoId, error: result.extractionError });
            dispatch({ type: 'AI_FINGERPRINT_DONE', photoId, result: inspectAiFingerprint(null) });
          } else if (result.metadata !== null) {
            dispatch({ type: 'EXTRACTION_DONE', photoId, metadata: result.metadata });
            dispatch({
              type: 'AI_FINGERPRINT_DONE',
              photoId,
              result: inspectAiFingerprint(result.metadata),
            });
          } else {
            dispatch({
              type: 'EXTRACTION_ERROR',
              photoId,
              error: 'Could not read metadata',
            });
            dispatch({ type: 'AI_FINGERPRINT_DONE', photoId, result: inspectAiFingerprint(null) });
          }
        })
        .catch(() => {
          if (cancelled.current) return;
          if (!photosRef.current.some((p) => p.id === photoId)) return;
          dispatch({ type: 'EXTRACTION_ERROR', photoId, error: 'Could not read metadata' });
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
      // Sets are kept so StrictMode's effect re-run does not extract twice.
      cancelled.current = true;
    };
  }, []);

  useEffect(() => {
    pump();
  }, [photos, pump]);

  const total = photos.length;
  const doneCount = photos.filter(
    (p) => p.metadata !== null || p.extractionError !== undefined,
  ).length;

  return { isExtracting: doneCount < total, doneCount, total };
}
