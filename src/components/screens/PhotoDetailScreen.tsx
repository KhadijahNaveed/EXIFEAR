// Covers R4.4, R4.5, R6.6: single-photo evidence view with full metadata

import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import { DETAIL_EYE_SIZE_PX, MIN_CLUSTER_PHOTOS } from '../../types/constants';
import { useAiScan } from '../../hooks/useAiScan';
import GhostEye from '../ghost/GhostEye';
import AiFingerprintBadge from '../photo/AiFingerprintBadge';
import MetadataTable from '../photo/MetadataTable';
import ParticleCanvas from '../particles/ParticleCanvas';
import DemoDataBadge from '../ui/DemoDataBadge';

import ghost from './GhostSpeaksScreen.module.css';
import grid from './PhotoGridScreen.module.css';
import styles from './PhotoDetailScreen.module.css';

export default function PhotoDetailScreen(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state } = useAppContext();
  const { scan, isScanning, notice } = useAiScan();
  const { photos, clusters, isSampleSession } = state;

  const index = photos.findIndex((p) => p.id === id);
  const photo = index >= 0 ? photos[index] : undefined;

  const atmosphere = (
    <>
      <ParticleCanvas />
      <div className={ghost.atmosphere} aria-hidden="true">
        <div className={ghost.vignette} />
        <div className={ghost.scanlines} />
        <div className={ghost.grain} />
      </div>
    </>
  );

  if (!photo) {
    return (
      <div className={ghost.screen}>
        {atmosphere}
        <div className={grid.content}>
          <p className={grid.empty} role="status">
            This photo is no longer loaded.
          </p>
          <Link className={grid.secondary} to="/photos">
            ← All photos
          </Link>
        </div>
      </div>
    );
  }

  const gps = photo.metadata?.gps;
  const hasGps = gps !== undefined;
  const gpsCount = photos.filter((p) => p.metadata?.gps !== undefined).length;
  const labels =
    gpsCount >= MIN_CLUSTER_PHOTOS
      ? clusters
          .filter((c) => c.photoIds.includes(photo.id) && c.inferenceLabel?.trim())
          .map((c) => (c.inferenceLabel ?? '').trim())
      : [];

  const go = (offset: number): void => {
    const next = photos[(index + offset + photos.length) % photos.length];
    navigate(`/photos/${next.id}`);
  };

  let body: React.ReactNode;
  if (photo.metadata === null && photo.extractionError === undefined) {
    body = <p className={styles.note}>Reading…</p>;
  } else if (photo.extractionError !== undefined && photo.metadata === null) {
    body = <p className={styles.note}>Metadata could not be read: {photo.extractionError}</p>;
  } else {
    body = (
      <MetadataTable
        metadata={photo.metadata}
        isDemo={isSampleSession}
        geocode={photo.geocode}
        aiFingerprint={state.aiFingerprintResults[photo.id]}
      />
    );
  }

  return (
    <div className={ghost.screen}>
      {atmosphere}
      <div className={grid.content}>
        <div className={styles.topRow}>
          <Link className={grid.secondary} to="/photos">
            ← All photos
          </Link>
          <div className={styles.pager}>
            <button type="button" className={styles.button} onClick={() => go(-1)}>
              Previous photo
            </button>
            <button type="button" className={styles.button} onClick={() => go(1)}>
              Next photo
            </button>
          </div>
        </div>

        <div className={styles.layout}>
          <div className={styles.print}>
            <img className={styles.image} src={photo.objectUrl} alt={photo.file.name} />
          </div>

          <div className={styles.data}>
            <div className={styles.heading}>
              <h1 className={styles.title} title={photo.file.name}>
                {photo.file.name}
              </h1>
              {isSampleSession && <DemoDataBadge />}
            </div>

            <p className={`${styles.chip} ${hasGps ? styles.chipLeak : styles.chipDim}`}>
              <GhostEye
                size={DETAIL_EYE_SIZE_PX}
                glow={hasGps ? 'red' : 'dim'}
                tracking={false}
              />
              <span>{hasGps ? 'Location leaked' : 'No location data'}</span>
            </p>

            {body}

            <section aria-labelledby="ai-fingerprint-heading" className={styles.aiSection}>
              <h2 id="ai-fingerprint-heading" className={styles.sectionTitle}>
                AI fingerprint
              </h2>
              <AiFingerprintBadge
                result={state.aiFingerprintResults[photo.id]}
                isDemo={isSampleSession}
              />
              <button
                type="button"
                className={grid.scanButton}
                disabled={isScanning}
                aria-busy={isScanning}
                onClick={() => {
                  void scan([photo.id]).catch(() => undefined);
                }}
              >
                {isScanning ? 'Scanning…' : 'Scan this photo again'}
              </button>
              {notice !== null && (
                <p className={styles.note} aria-live="polite">
                  {notice}
                </p>
              )}
            </section>

            {labels.length > 0 && (
              <ul className={styles.inferences} aria-label="Inferences">
                {labels.map((label) => (
                  <li key={label} className={styles.warning}>
                    <span className={styles.warningText}>{label}</span>
                    {isSampleSession && <DemoDataBadge />}
                  </li>
                ))}
              </ul>
            )}

            <nav className={ghost.actions} aria-label="Photo actions">
              {hasGps && (
                <Link className={grid.secondary} to="/map">
                  See it on the map
                </Link>
              )}
              <Link className={ghost.primary} to="/blind-ghost">
                Blind this photo
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
