// Detail panel for the selected map marker (R5.3): preview, metadata, place name, inferences

import React, { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { AiFingerprintResult, Photo } from '../../types';
import AiFingerprintBadge from '../photo/AiFingerprintBadge';
import MetadataTable from '../photo/MetadataTable';
import DemoDataBadge from '../ui/DemoDataBadge';
import styles from './MarkerDetailPanel.module.css';

export interface MarkerDetailPanelProps {
  photo: Photo;
  isDemo: boolean;
  onClose: () => void;
  aiFingerprint?: AiFingerprintResult;
  inferenceLabels?: string[];
}

export default function MarkerDetailPanel({
  photo,
  isDemo,
  onClose,
  aiFingerprint,
  inferenceLabels = [],
}: MarkerDetailPanelProps): React.ReactElement {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [photo.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside role="dialog" aria-labelledby={headingId} className={styles.panel}>
      <div className={styles.header}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.title}>
          {photo.file.name}
        </h2>
        {aiFingerprint?.status === 'detected' && (
          <AiFingerprintBadge compact result={aiFingerprint} />
        )}
        <button type="button" className={styles.close} onClick={onClose}>
          Close
        </button>
      </div>
      <img className={styles.preview} src={photo.objectUrl} alt={photo.file.name} />
      <MetadataTable metadata={photo.metadata} isDemo={isDemo} geocode={photo.geocode} />
      {inferenceLabels.length > 0 && (
        <ul className={styles.inferences} aria-label="Inferences">
          {inferenceLabels.map((label) => (
            <li key={label} className={styles.inference}>
              <span>{label}</span>
              {isDemo && <DemoDataBadge />}
            </li>
          ))}
        </ul>
      )}
      <nav className={styles.actions} aria-label="Photo actions">
        <Link className={styles.link} to={`/photos/${photo.id}`}>
          Open full details
        </Link>
        <Link className={styles.link} to="/blind-ghost">
          Blind this photo
        </Link>
      </nav>
    </aside>
  );
}
