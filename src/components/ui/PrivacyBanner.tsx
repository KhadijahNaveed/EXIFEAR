// Covers R1.3 — privacy assurance statement on entry screen

import React from 'react';

import styles from './PrivacyBanner.module.css';

export default function PrivacyBanner(): React.ReactElement {
  return (
    <aside className={styles.banner} role="note" aria-label="Privacy assurance">
      <svg
        className={styles.icon}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        width="20"
        height="20"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
      <p className={styles.text}>
        <strong>Your photos never leave your device.</strong> Photos and metadata are
        processed locally in your browser. If you choose to reveal place names, only the GPS
        latitude and longitude are sent to Google Maps.
      </p>
    </aside>
  );
}
