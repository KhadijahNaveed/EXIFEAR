// Covers R9.2, R9.5, R9.6, R9.8, R9.9: cleans photos through the canvas cleaner

import { useCallback, useEffect, useRef } from 'react';

import { useAppContext } from '../context/AppContext';
import { cleanPhoto as cleanPhotoFile } from '../modules/cleaner';
import { CLEAN_CONCURRENCY } from '../types/constants';
import type { Photo } from '../types/index';

export interface CleanerApi {
  cleanPhoto: (id: string) => Promise<void>;
  cleanAll: () => Promise<void>;
  isCleaning: boolean;
}

const ERR_GENERIC = 'Could not clean this photo.';

function safeRevoke(url: string | undefined): void {
  if (url === undefined) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore revoke failures
  }
}

export function useCleaner(): CleanerApi {
  const { state, dispatch } = useAppContext();
  const { photos } = state;

  const photosRef = useRef<Photo[]>(photos);
  photosRef.current = photos;
  /** ids currently being cleaned by this hook instance */
  const inFlight = useRef<Set<string>>(new Set());
  /** clean URLs we know about, keyed by photo id */
  const knownUrls = useRef<Map<string, string>>(new Map());

  // Revoke clean URLs that disappeared (RESET, photo removed) or were replaced.
  useEffect(() => {
    const current = new Map<string, string>();
    for (const p of photos) {
      if (p.cleanObjectUrl !== undefined) current.set(p.id, p.cleanObjectUrl);
    }
    for (const [id, url] of knownUrls.current) {
      if (current.get(id) !== url) safeRevoke(url);
    }
    knownUrls.current = current;
  }, [photos]);

  const cleanPhoto = useCallback(
    async (id: string): Promise<void> => {
      const photo = photosRef.current.find((p) => p.id === id);
      if (!photo) return;
      if (photo.cleanStatus === 'pending' || photo.cleanStatus === 'done') return;
      if (inFlight.current.has(id)) return;

      inFlight.current.add(id);
      dispatch({ type: 'CLEAN_START', photoId: id });
      try {
        const result = await cleanPhotoFile(photo.file);
        const stillThere = photosRef.current.find((p) => p.id === id);
        if (!stillThere) return; // removed by RESET while cleaning
        if (result.ok && result.blob) {
          safeRevoke(stillThere.cleanObjectUrl);
          const objectUrl = URL.createObjectURL(result.blob);
          dispatch({ type: 'CLEAN_DONE', photoId: id, objectUrl, fileName: result.fileName });
        } else {
          dispatch({
            type: 'CLEAN_ERROR',
            photoId: id,
            error: result.ok ? ERR_GENERIC : result.error,
          });
        }
      } catch {
        if (photosRef.current.some((p) => p.id === id)) {
          dispatch({ type: 'CLEAN_ERROR', photoId: id, error: ERR_GENERIC });
        }
      } finally {
        inFlight.current.delete(id);
      }
    },
    [dispatch],
  );

  const cleanAll = useCallback(async (): Promise<void> => {
    const queue = photosRef.current
      .filter((p) => p.cleanStatus !== 'done' && p.cleanStatus !== 'pending')
      .map((p) => p.id);

    const worker = async (): Promise<void> => {
      for (;;) {
        const id = queue.shift();
        if (id === undefined) return;
        await cleanPhoto(id);
      }
    };

    const workers: Promise<void>[] = [];
    for (let i = 0; i < Math.min(CLEAN_CONCURRENCY, queue.length); i += 1) {
      workers.push(worker());
    }
    await Promise.all(workers);
  }, [cleanPhoto]);

  const isCleaning = photos.some((p) => p.cleanStatus === 'pending');

  return { cleanPhoto, cleanAll, isCleaning };
}
