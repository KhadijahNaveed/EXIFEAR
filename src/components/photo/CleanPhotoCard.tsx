// Covers R9.2, R9.5, R9.6, R9.8: per-photo clean card (idle, pending, done, error)

import React from 'react';

import type { Photo } from '../../types';
import { CLEAN_CARD_EYE_SIZE_PX } from '../../types/constants';
import GhostEye from '../ghost/GhostEye';
import DemoDataBadge from '../ui/DemoDataBadge';

import styles from './CleanPhotoCard.module.css';

export interface CleanPhotoCardProps {
  photo: Photo;
  onClean: (id: string) => void;
  isDemo?: boolean;
}

function leakSummary(photo: Photo): string {
  const m = photo.metadata;
  if (m === null) return 'No location data';
  const parts: string[] = [];
  if (m.gps) parts.push('GPS');
  if (m.timestamp) parts.push('time');
  const camera = [m.cameraMake, m.cameraModel].filter(Boolean).join(' ');
  if (camera) parts.push(camera);
  if (parts.length === 0) return 'No location data';
  return parts.join(' · ');
}

export default function CleanPhotoCard({
  photo,
  onClean,
  isDemo = false,
}: CleanPhotoCardProps): React.ReactElement {
  const { cleanStatus } = photo;
  const hasGps = photo.metadata?.gps !== undefined;
  const isDone = cleanStatus === 'done';
  const isPending = cleanStatus === 'pending';
  const isError = cleanStatus === 'error';
  const eyeGlow = hasGps && !isDone ? 'red' : 'dim';

  return (
    <article
      className={`${styles.card} ${isDone ? styles.done : ''} ${isError ? styles.failed : ''}`}
      data-testid="clean-photo-card"
      data-clean-status={cleanStatus}
      aria-busy={isPending}
    >
      <div className={styles.print}>
        <img className={styles.image} src={photo.objectUrl} alt={photo.file.name} loading="lazy" />
        <span
          className={`${styles.eyeBadge} ${eyeGlow === 'red' ? styles.eyeBadgeRed : ''} ${
            isDone ? styles.eyeClosed : ''
          }`}
          data-testid="eye-badge"
        >
          <GhostEye size={CLEAN_CARD_EYE_SIZE_PX} glow={eyeGlow} tracking={false} />
        </span>
        {isPending && <span className={styles.scan} aria-hidden="true" />}
      </div>

      <div className={styles.caption}>
        <span className={styles.fileName} title={photo.file.name}>
          {photo.file.name}
        </span>
        <span className={styles.leaks}>
          {isDone ? 'Nothing left to leak' : `What it leaks: ${leakSummary(photo)}`}
        </span>
        {isDemo && <DemoDataBadge />}
      </div>

      <div className={styles.actions}>
        {cleanStatus === 'idle' && (
          <button type="button" className={styles.button} onClick={() => onClean(photo.id)}>
            Clean this photo
          </button>
        )}
        {isPending && (
          <p className={styles.pending} role="status">
            Cleaning…
          </p>
        )}
        {isDone && photo.cleanObjectUrl !== undefined && (
          <>
            <span className={styles.check}>
              <span aria-hidden="true">✓</span> Clean
            </span>
            <a
              className={styles.download}
              href={photo.cleanObjectUrl}
              download={photo.cleanFileName}
              data-clean-download=""
            >
              Download clean copy
            </a>
          </>
        )}
        {isError && (
          <>
            <p className={styles.error} role="alert">
              {photo.cleanError ?? 'Could not clean this photo.'}
            </p>
            <button type="button" className={styles.button} onClick={() => onClean(photo.id)}>
              Try again
            </button>
          </>
        )}
      </div>
    </article>
  );
}
