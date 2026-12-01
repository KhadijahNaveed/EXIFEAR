// Covers R16.1: asks before any GPS position is sent to Google for reverse geocoding

import React from 'react';

import { useAppContext } from '../../context/AppContext';

import styles from './GeocodeConsentNotice.module.css';

export default function GeocodeConsentNotice(): React.ReactElement | null {
  const { state, dispatch } = useAppContext();
  const hasGps = state.photos.some((p) => p.metadata?.gps !== undefined);
  const apiKey: string | undefined = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;
  if (state.geocodeConsent !== 'unknown' || !hasGps) return null;

  return (
    <section className={styles.notice} role="region" aria-labelledby="geocode-consent-title">
      <h2 id="geocode-consent-title" className={styles.title}>
        Reveal real place names?
      </h2>
      <p className={styles.text}>
        Exifear can ask Google Maps for the street, neighbourhood or landmark at each photo&apos;s
        GPS position. Only the latitude and longitude are sent to Google — never your photos or
        other metadata.
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.button} ${styles.primary}`}
          onClick={() => dispatch({ type: 'GEOCODE_CONSENT', consent: 'granted' })}
        >
          Reveal place names
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => dispatch({ type: 'GEOCODE_CONSENT', consent: 'denied' })}
        >
          Keep it offline
        </button>
      </div>
    </section>
  );
}
