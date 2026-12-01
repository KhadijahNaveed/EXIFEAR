// Covers R15.9: local processing, OSM disclosure and cleaning caveat

import type { ReactNode } from 'react';

import { useReveal } from '../../hooks/useReveal';
import PrivacyBanner from '../ui/PrivacyBanner';

import styles from './TrustSection.module.css';

const REVEAL_STEP_MS = 150;

const ICON_PROPS = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  width: 24,
  height: 24,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

function Point({
  index,
  children,
}: {
  index: number;
  children: ReactNode;
}) {
  const ref = useReveal<HTMLLIElement>({ delay: index * REVEAL_STEP_MS });
  return (
    <li ref={ref} className={styles.point}>
      {children}
    </li>
  );
}

export default function TrustSection() {
  return (
    <section id="trust" className={styles.section} aria-labelledby="trust-title">
      <h2 id="trust-title" className={styles.title}>
        The ghost stays in your browser
      </h2>
      <ul className={styles.dossier}>
        <Point index={0}>
          <PrivacyBanner />
        </Point>
        <Point index={1}>
          <span className={styles.icon}>
            <svg {...ICON_PROPS}>
              <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
              <path d="M9 4v14M15 6v14" />
            </svg>
          </span>
          <div className={styles.body}>
            <p className={styles.text}>
              Map tiles are fetched from OpenStreetMap. This reveals the approximate area you
              are viewing to OpenStreetMap&apos;s tile servers.
            </p>
            <p className={styles.note}>You&apos;ll be asked before the map loads.</p>
          </div>
        </Point>
        <Point index={2}>
          <span className={styles.icon}>
            <svg {...ICON_PROPS}>
              <path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </span>
          <div className={styles.body}>
            <p className={styles.text}>
              Optional place names: if you agree, the latitude and longitude of each photo are
              sent to Google Maps to look up the street, neighbourhood or landmark.
            </p>
            <p className={styles.note}>Sent only after you agree. Never your photos or other metadata.</p>
          </div>
        </Point>
        <Point index={3}>
          <span className={styles.icon}>
            <svg {...ICON_PROPS}>
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </span>
          <div className={styles.body}>
            <p className={styles.note}>An honest caveat: after cleaning, we tell you that</p>
            <p className={styles.text}>
              Standard EXIF metadata has been removed. This process cannot guarantee removal of
              steganographic content or non-standard metadata.
            </p>
          </div>
        </Point>
      </ul>
    </section>
  );
}
