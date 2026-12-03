// Covers R1.4: Google Maps disclosure modal shown before any map tile is requested

import React, { useEffect, useRef } from 'react';
import styles from './MapNoticeModal.module.css';

export const GOOGLE_DISCLOSURE =
  'The map is loaded from Google Maps. This reveals the approximate area you are viewing to Google.';
export const MAP_REASSURANCE =
  'Your photos and their metadata are never sent. Only the map area you look at is requested.';

interface MapNoticeModalProps {
  onAcknowledge: () => void;
  onCancel?: () => void;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function MapNoticeModal({
  onAcknowledge,
  onCancel,
}: MapNoticeModalProps): React.ReactElement {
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
        aria-labelledby="map-notice-title"
        aria-describedby="map-notice-desc"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <h2 id="map-notice-title" className={styles.title}>
          Before the map loads
        </h2>
        <div id="map-notice-desc">
          <p className={styles.text}>{GOOGLE_DISCLOSURE}</p>
          <p className={styles.text}>{MAP_REASSURANCE}</p>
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
