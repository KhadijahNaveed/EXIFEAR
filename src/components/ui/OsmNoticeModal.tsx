// Covers R1.4: OpenStreetMap disclosure modal shown before any tile request

import React, { useEffect, useRef } from 'react';
import styles from './OsmNoticeModal.module.css';

export const OSM_DISCLOSURE =
  "Map tiles are fetched from OpenStreetMap. This reveals the approximate area you are viewing to OpenStreetMap's tile servers.";
export const OSM_REASSURANCE =
  'Your photos and their metadata are never sent. Only the map area you look at is requested.';

interface OsmNoticeModalProps {
  onAcknowledge: () => void;
  onCancel?: () => void;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function OsmNoticeModal({
  onAcknowledge,
  onCancel,
}: OsmNoticeModalProps): React.ReactElement {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    return () => {
      if (previous && previous.isConnected) previous.focus();
    };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>): void {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCancel?.();
      return;
    }
    if (e.key !== 'Tab') return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialog)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    } else if (active === dialog || !dialog.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className={styles.backdrop}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="osm-notice-title"
        aria-describedby="osm-notice-desc"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <h2 id="osm-notice-title" className={styles.title}>
          Before the map loads
        </h2>
        <div id="osm-notice-desc">
          <p className={styles.text}>{OSM_DISCLOSURE}</p>
          <p className={styles.text}>{OSM_REASSURANCE}</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onAcknowledge}>
            I understand
          </button>
          <button type="button" className={styles.button} onClick={() => onCancel?.()}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
