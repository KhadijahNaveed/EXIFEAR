// Covers R6.1, R6.6: computes GPS clusters once all extractions have finished

import { useEffect, useRef } from 'react';
import { useAppContext } from '../context/AppContext';
import { cluster } from '../modules/inferenceEngine';

export function useInference(): void {
  const { state, dispatch } = useAppContext();
  const { photos } = state;
  const lastKey = useRef<string | null>(null);

  useEffect(() => {
    if (photos.length === 0) {
      lastKey.current = null;
      return;
    }
    const done = photos.filter((p) => p.metadata !== null || p.extractionError !== undefined);
    if (done.length !== photos.length) return;
    const key = `${photos.map((p) => p.id).sort().join('|')}#${done.length}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    dispatch({ type: 'CLUSTERS_COMPUTED', clusters: cluster(photos) });
  }, [photos, dispatch]);
}
