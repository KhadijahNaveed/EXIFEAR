// Covers R7.1, R7.2: generates the ghost story once clusters are computed for the photo set

import { useEffect, useRef } from 'react';

import { useAppContext } from '../context/AppContext';
import { nearestPlace } from '../modules/placeNames';
import { generateStory } from '../modules/storyEngine';
import type { GpsCluster } from '../types/index';
import { usePlacesReady } from './usePlacesReady';

export function useStory(): void {
  const { state, dispatch } = useAppContext();
  const { photos, clusters } = state;
  const placesReady = usePlacesReady();

  // Clusters array seen when the set finished extracting; a different array means
  // CLUSTERS_COMPUTED has run for this set.
  const staleClusters = useRef<GpsCluster[] | null>(null);
  const generated = useRef<{ key: string; placesReady: boolean } | null>(null);

  useEffect(() => {
    if (photos.length === 0) {
      staleClusters.current = null;
      generated.current = null;
      return;
    }
    const done = photos.filter((p) => p.metadata !== null || p.extractionError !== undefined);
    if (done.length !== photos.length) {
      staleClusters.current = null;
      return;
    }
    const key = `${photos.map((p) => p.id).sort().join('|')}#${done.length}`;
    if (generated.current !== null && generated.current.key !== key) {
      generated.current = null;
      staleClusters.current = null;
    }
    if (staleClusters.current === null) {
      staleClusters.current = clusters;
      return;
    }
    if (clusters === staleClusters.current) return;
    if (generated.current && generated.current.placesReady === placesReady) return;
    generated.current = { key, placesReady };
    dispatch({ type: 'STORY_GENERATED', story: generateStory(photos, clusters, nearestPlace) });
  }, [photos, clusters, placesReady, dispatch]);
}
