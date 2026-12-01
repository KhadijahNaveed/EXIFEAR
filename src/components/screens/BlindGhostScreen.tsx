// Covers R9.2, R9.4–R9.9: Blind the Ghost, individual and bulk clean with download links

import React, { useRef } from 'react';
import { Link } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import { useCleaner } from '../../hooks/useCleaner';
import GhostCharacter from '../ghost/GhostCharacter';
import CleanPhotoCard from '../photo/CleanPhotoCard';
import ParticleCanvas from '../particles/ParticleCanvas';
import DemoDataBadge from '../ui/DemoDataBadge';
import {
  DOWNLOAD_ALL_DELAY_MS,
  DOWNLOAD_ALL_MIN_PHOTOS,
  GHOST_DEFAULT_SIZE_PX,
} from '../../types/constants';

import ghost from './GhostSpeaksScreen.module.css';
import styles from './BlindGhostScreen.module.css';

export const CLEAN_CAVEAT =
  'Standard EXIF metadata has been removed. This process cannot guarantee removal of steganographic content or non-standard metadata.';

export default function BlindGhostScreen(): React.ReactElement {
  const { state } = useAppContext();
  const { photos, isSampleSession } = state;
  const { cleanPhoto, cleanAll, isCleaning } = useCleaner();
  const gridRef = useRef<HTMLUListElement>(null);

  const total = photos.length;
  const doneCount = photos.filter((p) => p.cleanStatus === 'done').length;
  const finishedCount = photos.filter(
    (p) => p.cleanStatus === 'done' || p.cleanStatus === 'error',
  ).length;
  const stillLeaking = photos.filter(
    (p) => p.metadata?.gps !== undefined && p.cleanStatus !== 'done',
  ).length;
  const allClean = total > 0 && doneCount === total;
  const ghostState = doneCount > 0 && !isCleaning ? 'blind' : 'idle';
  const remaining = total - doneCount;

  const handleCleanOne = (id: string): void => {
    void cleanPhoto(id);
  };

  const handleCleanAll = (): void => {
    void cleanAll();
  };

  const handleDownloadAll = (): void => {
    const links = Array.from(
      gridRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-clean-download]') ?? [],
    );
    links.forEach((link, i) => {
      window.setTimeout(() => link.click(), i * DOWNLOAD_ALL_DELAY_MS);
    });
  };

  const calm = allClean ? styles.calm : '';

  return (
    <div className={ghost.screen}>
      <ParticleCanvas />
      <div className={`${ghost.atmosphere} ${styles.backdrop} ${calm}`} aria-hidden="true">
        <div className={ghost.vignette} />
        <div className={ghost.scanlines} />
        <div className={ghost.grain} />
      </div>
      <div className={`${ghost.bleed} ${styles.backdrop} ${calm}`} aria-hidden="true" />

      <div className={styles.content}>
        <div className={ghost.ghostWrap}>
          <GhostCharacter state={ghostState} size={GHOST_DEFAULT_SIZE_PX} />
        </div>

        <header className={ghost.heading}>
          <h1 className={ghost.title}>Blind the ghost</h1>
          {isSampleSession && <DemoDataBadge />}
        </header>

        {allClean && (
          <p className={styles.calmMessage} role="status">
            The ghost is blind. Your clean copies reveal nothing.
          </p>
        )}

        <p className={styles.summary}>
          <span>
            <span className={styles.count}>{doneCount}</span> of {total} photos cleaned
          </span>
          <span>
            <span className={styles.count}>{stillLeaking}</span> still leak location
          </span>
        </p>

        <div className={styles.bulk}>
          <button
            type="button"
            className={ghost.primary}
            onClick={handleCleanAll}
            disabled={isCleaning || remaining === 0}
          >
            Clean all photos
          </button>
          {isCleaning && (
            <p className={styles.progress} role="status">
              Cleaning {Math.min(finishedCount + 1, total)} of {total}…
            </p>
          )}
          {doneCount >= DOWNLOAD_ALL_MIN_PHOTOS && (
            <button type="button" className={styles.secondary} onClick={handleDownloadAll}>
              Download all clean copies
            </button>
          )}
        </div>

        <p className={styles.caveat}>{CLEAN_CAVEAT}</p>

        <ul ref={gridRef} className={styles.grid} aria-label="Photos to clean">
          {photos.map((photo) => (
            <li key={photo.id} className={styles.cell}>
              <CleanPhotoCard photo={photo} onClean={handleCleanOne} isDemo={isSampleSession} />
            </li>
          ))}
        </ul>

        <nav className={ghost.actions} aria-label="Next steps">
          <Link className={styles.secondary} to="/prevention">
            Stop future leaks: Prevention Guide
          </Link>
          <Link className={styles.secondary} to="/ghost-speaks">
            Back to the story
          </Link>
        </nav>
      </div>
    </div>
  );
}
