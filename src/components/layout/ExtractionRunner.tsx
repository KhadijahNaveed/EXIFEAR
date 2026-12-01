// Covers R4.1, R6.1, R16, R8.6: mounts the extraction, inference and geocoding hooks once, app-wide

import { useEffect, useRef } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useSoundContext } from '../../context/SoundContext';
import { useExtraction } from '../../hooks/useExtraction';
import { useGeocoding } from '../../hooks/useGeocoding';
import { useInference } from '../../hooks/useInference';
import { useStory } from '../../hooks/useStory';

export default function ExtractionRunner(): null {
  useExtraction();
  useInference();
  useStory();
  useGeocoding();

  const { state } = useAppContext();
  const { playSound } = useSoundContext();
  const { photos } = state;
  const lastKey = useRef<string | null>(null);

  // Play 'analysis_done' once per photo set when every extraction has finished.
  useEffect(() => {
    if (photos.length === 0) {
      lastKey.current = null;
      return;
    }
    const allDone = photos.every((p) => p.metadata !== null || p.extractionError !== undefined);
    if (!allDone) return;
    const key = photos.map((p) => p.id).sort().join('|');
    if (lastKey.current === key) return;
    lastKey.current = key;
    playSound('analysis_done');
  }, [photos, playSound]);

  return null;
}
