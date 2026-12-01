import { useEffect, useState } from 'react';

import { loadPlaces, placesLoaded } from '../modules/placeNames';

/** Triggers the lazy offline city load and re-renders once it is available. */
export function usePlacesReady(): boolean {
  const [ready, setReady] = useState(placesLoaded());
  useEffect(() => {
    let active = true;
    void loadPlaces().then(() => {
      if (active) setReady(placesLoaded());
    });
    return () => {
      active = false;
    };
  }, []);
  return ready;
}
