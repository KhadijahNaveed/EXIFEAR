// Covers R8.4, R8.5, R8.6: photo card with glowing-eye indicator

import React, { useRef } from 'react';
import { Link } from 'react-router-dom';

import { useSoundContext } from '../../context/SoundContext';
import { usePlacesReady } from '../../hooks/usePlacesReady';
import { nearestPlace } from '../../modules/placeNames';
import type { AiFingerprintResult, Photo } from '../../types';
import {
  GPS_HOVER_THROTTLE_MS,
  GRID_EYE_SIZE_PX,
  GRID_MAX_FACTS,
} from '../../types/constants';
import GhostEye from '../ghost/GhostEye';
import DemoDataBadge from '../ui/DemoDataBadge';

import AiFingerprintBadge from './AiFingerprintBadge';

import styles from './PhotoThumbnail.module.css';

export interface PhotoThumbnailProps {
  photo: Photo;
  isDemo?: boolean;
  aiFingerprint?: AiFingerprintResult;
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export default function PhotoThumbnail({
  photo,
  isDemo = false,
  aiFingerprint,
}: PhotoThumbnailProps): React.ReactElement {
  const { playSound } = useSoundContext();
  const placesReady = usePlacesReady();
  const lastHoverRef = useRef<number>(Number.NEGATIVE_INFINITY);

  const { metadata, extractionError } = photo;
  const gps = metadata?.gps;
  const hasGps = gps !== undefined;

  const handleEyeEnter = (): void => {
    if (!hasGps) return;
    const now = Date.now();
    if (now - lastHoverRef.current < GPS_HOVER_THROTTLE_MS) return;
    lastHoverRef.current = now;
    playSound('gps_hover');
  };

  const facts: string[] = [];
  if (metadata !== null) {
    if (gps) {
      const place = placesReady ? nearestPlace(gps) : undefined;
      facts.push(
        place
          ? `${place.name}, ${place.country}`
          : `${gps.latitude.toFixed(2)}, ${gps.longitude.toFixed(2)}`,
      );
    }
    if (metadata.timestamp) facts.push(DATE_FORMAT.format(metadata.timestamp));
    if (metadata.cameraModel) facts.push(metadata.cameraModel);
  }

  let status: React.ReactNode = null;
  if (extractionError !== undefined) status = 'Metadata unreadable';
  else if (metadata === null) status = 'Reading…';

  return (
    <Link
      to={`/photos/${photo.id}`}
      className={`${styles.card} ${hasGps ? styles.leaking : ''}`}
      data-testid="photo-thumbnail"
    >
      <span className={styles.print}>
        <img
          className={styles.image}
          src={photo.objectUrl}
          alt={photo.file.name}
          loading="lazy"
        />
        <span
          className={`${styles.eyeBadge} ${hasGps ? styles.eyeBadgeRed : styles.eyeBadgeDim}`}
          data-testid="eye-badge"
          onPointerEnter={handleEyeEnter}
        >
          <GhostEye
            size={GRID_EYE_SIZE_PX}
            glow={hasGps ? 'red' : 'dim'}
            tracking={false}
          />
        </span>
        <span className={styles.visuallyHidden}>
          {hasGps ? 'Location data found' : 'No location data'}
        </span>
      </span>
      <span className={styles.caption}>
        <span className={styles.fileName} title={photo.file.name}>
          {photo.file.name}
        </span>
        {status !== null ? (
          <span className={styles.fact}>{status}</span>
        ) : (
          facts.slice(0, GRID_MAX_FACTS).map((fact) => (
            <span key={fact} className={styles.fact}>
              {fact}
            </span>
          ))
        )}
        <AiFingerprintBadge compact showAll result={aiFingerprint} />
        {isDemo && <DemoDataBadge />}
        <span className={styles.detailsButton} aria-hidden="true">
          View details →
        </span>
      </span>
    </Link>
  );
}
