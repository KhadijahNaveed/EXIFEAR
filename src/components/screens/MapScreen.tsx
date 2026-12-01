// Covers R1.4, R5.5: Map screen gated by the OpenStreetMap notice (MapView mounts in task 9.2)

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import OsmNoticeModal from '../ui/OsmNoticeModal';
import styles from './MapScreen.module.css';

export default function MapScreen(): React.ReactElement {
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();
  const hasGps = state.photos.some((p) => p.metadata?.gps !== undefined);

  if (!hasGps) {
    return (
      <main className={styles.screen}>
        <h1 className={styles.heading}>Where your photos have been</h1>
        <p className={styles.message}>No location data was found in your photos.</p>
        <Link to="/photos" className={styles.link}>
          Back to your photos
        </Link>
      </main>
    );
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.heading}>Where your photos have been</h1>
      {state.osmNoticeAcknowledged ? (
        <div data-testid="map-mount" className={styles.mount} />
      ) : (
        <OsmNoticeModal
          onAcknowledge={() => dispatch({ type: 'OSM_NOTICE_ACK' })}
          onCancel={() => navigate('/ghost-speaks')}
        />
      )}
    </main>
  );
}
