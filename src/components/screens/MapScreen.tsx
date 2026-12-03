// Covers R1.4, R5.5: Map screen gated by the Google Maps notice; MapView mounts after acknowledgement

import React, { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import { MIN_CLUSTER_PHOTOS } from '../../types/constants';
import MapView from '../map/MapView';
import MarkerDetailPanel from '../map/MarkerDetailPanel';
import MapNoticeModal from '../ui/MapNoticeModal';
import styles from './MapScreen.module.css';

export default function MapScreen(): React.ReactElement {
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const gpsPhotos = useMemo(
    () => state.photos.filter((p) => p.metadata?.gps !== undefined),
    [state.photos],
  );
  const selected = state.photos.find((p) => p.id === selectedId);
  const closePanel = useCallback(() => setSelectedId(null), []);
  // Same rule as PhotoDetailScreen: labels only with enough GPS photos for a cluster.
  const inferenceLabels =
    selected !== undefined && gpsPhotos.length >= MIN_CLUSTER_PHOTOS
      ? state.clusters
          .filter((c) => c.photoIds.includes(selected.id) && c.inferenceLabel?.trim())
          .map((c) => (c.inferenceLabel ?? '').trim())
      : [];

  if (gpsPhotos.length === 0) {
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
      {state.mapNoticeAcknowledged ? (
        <div data-testid="map-mount" className={styles.mount}>
          <MapView photos={gpsPhotos} onSelectPhoto={setSelectedId} />
          {selected && (
            <MarkerDetailPanel
              photo={selected}
              isDemo={state.isSampleSession}
              aiFingerprint={state.aiFingerprintResults[selected.id]}
              onClose={closePanel}
              inferenceLabels={inferenceLabels}
            />
          )}
        </div>
      ) : (
        <MapNoticeModal
          onAcknowledge={() => dispatch({ type: 'MAP_NOTICE_ACK' })}
          onCancel={() => navigate('/ghost-speaks')}
        />
      )}
    </main>
  );
}
