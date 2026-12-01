// Covers R2.1–R2.6, R15.11 — drag-and-drop / click-to-browse photo picker

import React, { useRef, useState } from 'react';

import { usePhotoUpload } from '../../hooks/usePhotoUpload';

import styles from './FileDropZone.module.css';

export interface FileDropZoneProps {
  variant?: 'full' | 'compact';
}

const ACCEPT = 'image/jpeg,image/png,image/webp,.heic,.heif';

export default function FileDropZone({
  variant = 'full',
}: FileDropZoneProps): React.ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const { handleFiles, warnings } = usePhotoUpload();

  const openPicker = (): void => inputRef.current?.click();

  const onChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const files = Array.from(e.target.files ?? []);
    void handleFiles(files);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent<HTMLElement>): void => {
    e.preventDefault();
    setDragOver(false);
    void handleFiles(Array.from(e.dataTransfer.files));
  };

  const onDragOver = (e: React.DragEvent<HTMLElement>): void => {
    e.preventDefault();
    setDragOver(true);
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={ACCEPT}
      className={styles.input}
      onChange={onChange}
      tabIndex={-1}
      aria-hidden="true"
      data-testid="file-input"
    />
  );

  const warningList = (
    <ul className={styles.warnings} aria-live="polite">
      {warnings.map((w, i) => (
        <li key={`${i}-${w}`}>{w}</li>
      ))}
    </ul>
  );

  if (variant === 'compact') {
    return (
      <div className={styles.compactWrap} onDrop={onDrop} onDragOver={onDragOver}>
        <button
          type="button"
          className={`${styles.compactButton} touch-target`}
          onClick={openPicker}
        >
          Pick Photos
        </button>
        {input}
        {warningList}
      </div>
    );
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  };

  return (
    <div className={styles.fullWrap}>
      <div
        className={`${styles.zone} ${dragOver ? styles.dragOver : ''} touch-target`}
        role="button"
        tabIndex={0}
        aria-label="Pick Photos"
        onClick={openPicker}
        onKeyDown={onKeyDown}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={() => setDragOver(false)}
      >
        <span className={`${styles.corner} ${styles.tl}`} aria-hidden="true" />
        <span className={`${styles.corner} ${styles.tr}`} aria-hidden="true" />
        <span className={`${styles.corner} ${styles.bl}`} aria-hidden="true" />
        <span className={`${styles.corner} ${styles.br}`} aria-hidden="true" />
        <span className={styles.scan} aria-hidden="true" />
        <svg
          className={styles.icon}
          width="44"
          height="44"
          viewBox="0 0 48 48"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <rect x="4" y="12" width="40" height="28" rx="3" />
          <path d="M4 34l11-10 8 7 7-6 14 12" />
          <circle cx="34" cy="21" r="3" />
          <path d="M24 4v10M19 9l5-5 5 5" />
        </svg>
        <span className={styles.text}>
          <span className={styles.title}>Drop photos to summon the ghost</span>
          <span className={styles.actionRow}>
            <span className={styles.label}>Pick Photos</span>
            <span className={styles.sub}>or click to browse</span>
          </span>
          <span className={styles.hint}>
            JPEG, PNG or WebP · up to 20 MB each · 50 max
          </span>
        </span>
      </div>
      {input}
      {warningList}
    </div>
  );
}
