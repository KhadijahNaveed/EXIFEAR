// Covers R8.4, R8.5, R8.6: every photo as a card with a glowing-eye indicator

import React, { useState } from 'react';
import { Link } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import { useAiScan } from '../../hooks/useAiScan';
import PhotoThumbnail from '../photo/PhotoThumbnail';
import ParticleCanvas from '../particles/ParticleCanvas';
import DemoDataBadge from '../ui/DemoDataBadge';

import ghost from './GhostSpeaksScreen.module.css';
import styles from './PhotoGridScreen.module.css';

type Filter = 'all' | 'leaking' | 'clean';

const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'leaking', label: 'Leaking location' },
  { id: 'clean', label: 'Clean' },
];

export default function PhotoGridScreen(): React.ReactElement {
  const { state } = useAppContext();
  const { photos, isSampleSession } = state;
  const [filter, setFilter] = useState<Filter>('all');
  const { scan, isScanning, notice } = useAiScan();

  const aiResults = photos.map((p) => state.aiFingerprintResults[p.id]);
  const aiFound = aiResults.filter((r) => r?.status === 'detected').length;
  const aiFailed = aiResults.filter((r) => r?.status === 'error').length;

  const leaking = photos.filter((p) => p.metadata?.gps !== undefined).length;
  const visible = photos.filter((p) => {
    const hasGps = p.metadata?.gps !== undefined;
    if (filter === 'leaking') return hasGps;
    if (filter === 'clean') return !hasGps;
    return true;
  });

  return (
    <div className={ghost.screen}>
      <ParticleCanvas />
      <div className={ghost.atmosphere} aria-hidden="true">
        <div className={ghost.vignette} />
        <div className={ghost.scanlines} />
        <div className={ghost.grain} />
      </div>
      <div className={ghost.bleed} aria-hidden="true" />

      <div className={styles.content}>
        <header className={ghost.heading}>
          <h1 className={ghost.title}>Every photo is watching</h1>
        </header>

        <p className={styles.summary}>
          <span className={styles.count}>{leaking}</span> of {photos.length} photos leak their
          location
          {isSampleSession && <DemoDataBadge />}
        </p>

        <div className={styles.scanRow}>
          <button
            type="button"
            className={styles.scanButton}
            disabled={isScanning}
            aria-busy={isScanning}
            onClick={() => {
              void scan().catch(() => undefined);
            }}
          >
            {isScanning ? 'Scanning…' : 'Scan for AI fingerprints'}
          </button>
          <p className={styles.scanSummary} aria-live="polite">
            AI scan: {aiFound} of {photos.length} photos carry AI markers
            {aiFailed > 0 && ` · ${aiFailed} ${aiFailed === 1 ? 'check' : 'checks'} failed`}
            {notice !== null && ` · ${notice}`}
          </p>
        </div>

        <div className={styles.filters} role="group" aria-label="Filter photos">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={styles.filter}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <p className={styles.empty} role="status">
            No photos match this filter.
          </p>
        ) : (
          <ul className={styles.grid} aria-label="Photos">
            {visible.map((photo) => (
              <li key={photo.id} className={styles.cell}>
                <PhotoThumbnail
                  photo={photo}
                  isDemo={isSampleSession}
                  aiFingerprint={state.aiFingerprintResults[photo.id]}
                />
              </li>
            ))}
          </ul>
        )}

        <nav className={ghost.actions} aria-label="Next steps">
          <Link className={ghost.primary} to="/blind-ghost">
            Blind the ghost
          </Link>
          <Link className={styles.secondary} to="/ghost-speaks">
            Back to the story
          </Link>
        </nav>
      </div>
    </div>
  );
}
