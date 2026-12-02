// Covers R12.2–R12.5: AI fingerprint result badge

import React, { useState } from 'react';

import type { AiFingerprintResult } from '../../types';
import { GRID_EYE_SIZE_PX } from '../../types/constants';
import GhostEye from '../ghost/GhostEye';
import DemoDataBadge from '../ui/DemoDataBadge';

import styles from './AiFingerprintBadge.module.css';

export const AI_DISCLOSURE =
  'Missing C2PA or XMP markers do not prove a photo is not AI-generated, and present markers do not prove it is.';

const LONG_VALUE_CHARS = 80;

export interface AiFingerprintBadgeProps {
  result: AiFingerprintResult | undefined;
  isDemo?: boolean;
  compact?: boolean;
  /** Compact only: always show a status pill (none, checking, found, failed). */
  showAll?: boolean;
}

function FieldRow({ field, value }: { field: string; value: string }): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const isLong = value.length > LONG_VALUE_CHARS;
  const shown = isLong && !expanded ? `${value.slice(0, LONG_VALUE_CHARS)}…` : value;
  return (
    <li className={styles.field}>
      <code className={styles.fieldName}>{field}</code>
      <span aria-hidden="true"> — </span>
      <span className={styles.fieldValue}>{shown}</span>
      {isLong && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </li>
  );
}

export default function AiFingerprintBadge({
  result,
  isDemo = false,
  compact = false,
  showAll = false,
}: AiFingerprintBadgeProps): React.ReactElement | null {
  if (compact && showAll) {
    if (result === undefined) {
      return <span className={`${styles.pill} ${styles.pillNone}`}>AI: checking…</span>;
    }
    if (result.status === 'detected') {
      return <span className={`${styles.pill} ${styles.pillDetected}`}>AI marker found</span>;
    }
    if (result.status === 'error') {
      return <span className={`${styles.pill} ${styles.pillError}`}>AI check failed</span>;
    }
    return <span className={`${styles.pill} ${styles.pillNone}`}>AI: none found</span>;
  }
  if (compact) {
    if (result?.status === 'detected') {
      return <span className={`${styles.pill} ${styles.pillDetected}`}>AI marker</span>;
    }
    if (result?.status === 'error') {
      return <span className={`${styles.pill} ${styles.pillError}`}>AI check failed</span>;
    }
    return null;
  }

  const demo = isDemo ? <DemoDataBadge /> : null;
  let body: React.ReactNode;
  let tone = styles.neutral;

  if (result === undefined) {
    body = (
      <p className={styles.status} aria-live="polite">
        Checking for AI fingerprints…
      </p>
    );
  } else if (result.status === 'detected') {
    tone = styles.detected;
    const fields = result.detectedFields ?? [];
    body = (
      <>
        <div className={styles.headRow}>
          <h3 className={styles.heading}>AI Fingerprint Detected</h3>
          {demo}
        </div>
        {fields.length > 0 && (
          <ul className={styles.fields}>
            {fields.map((f) => (
              <FieldRow key={`${f.field}:${f.value}`} field={f.field} value={f.value} />
            ))}
          </ul>
        )}
      </>
    );
  } else if (result.status === 'not_detected') {
    body = (
      <div className={styles.headRow}>
        <span className={styles.eye}>
          <GhostEye size={GRID_EYE_SIZE_PX} glow="dim" tracking={false} />
        </span>
        <p className={styles.status}>No AI fingerprint detected</p>
        {demo}
      </div>
    );
  } else {
    tone = styles.error;
    body = (
      <>
        <div className={styles.headRow}>
          <p className={styles.status}>AI fingerprint inspection could not be completed</p>
          {demo}
        </div>
        {result.errorMessage && <p className={styles.reason}>{result.errorMessage}</p>}
      </>
    );
  }

  return (
    <div className={`${styles.panel} ${tone}`} data-testid="ai-fingerprint-badge">
      {body}
      <p className={styles.disclosure}>{AI_DISCLOSURE}</p>
    </div>
  );
}
