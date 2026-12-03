// Covers R5.4, R1.4: renders the Google map, or an explanatory message when there is no key or the load fails

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Photo } from '../../types';
import GoogleMapView from './GoogleMapView';
import styles from './MapView.module.css';

interface MapViewProps {
  photos: Photo[];
  onSelectPhoto: (id: string) => void;
}

export const NO_KEY_MESSAGE =
  'Map unavailable: a Google Maps API key is required. Your photo data is still shown in the photo grid.';

export default function MapView({ photos, onSelectPhoto }: MapViewProps): React.ReactElement {
  const [failure, setFailure] = useState<string | null>(null);
  const key = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

  if (key === '' || failure !== null) {
    const text =
      key === ''
        ? NO_KEY_MESSAGE
        : `The map could not load: ${failure}. Your photo data is still shown in the photo grid.`;
    return (
      <div className={styles.message} role={key === '' ? 'status' : 'alert'}>
        <p>{text}</p>
        <Link to="/photos" className={styles.link}>
          Back to your photos
        </Link>
      </div>
    );
  }
  return <GoogleMapView photos={photos} onSelectPhoto={onSelectPhoto} onError={setFailure} />;
}