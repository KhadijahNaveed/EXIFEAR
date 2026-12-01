// Covers R15.6, R15.7, R15.12: leak demo built from synthetic sample data

import type { ReactNode } from 'react';

import { DEMO_INFERENCE, SAMPLE_METADATA } from '../../assets/samples/sampleData';
import sample01 from '../../assets/samples/sample_01.jpg';
import { usePlacesReady } from '../../hooks/usePlacesReady';
import { useReveal } from '../../hooks/useReveal';
import { formatPlace, nearestPlace } from '../../modules/placeNames';
import { LEAK_CONNECTOR_ORIGIN_Y, LEAK_CONNECTOR_ROW_Y } from '../../types/constants';
import DemoDataBadge from '../ui/DemoDataBadge';

import styles from './LeakDemo.module.css';

const REVEAL_STEP_MS = 150;
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function compass(bearing: number): string {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

interface RowProps {
  index: number;
  label: string;
  note: string;
  children: ReactNode;
  mono?: boolean;
}

function Row({ index, label, note, children, mono = false }: RowProps) {
  const ref = useReveal<HTMLLIElement>({ delay: index * REVEAL_STEP_MS });
  return (
    <li ref={ref} className={styles.row}>
      <span className={styles.label}>{label}</span>
      <span className={styles.valueLine}>
        <span className={mono ? styles.mono : styles.value}>{children}</span>
        <DemoDataBadge />
      </span>
      <span className={styles.note}>{note}</span>
    </li>
  );
}

export default function LeakDemo() {
  const record = SAMPLE_METADATA[0];
  const warnRef = useReveal<HTMLLIElement>({ delay: 5 * REVEAL_STEP_MS });
  const placesReady = usePlacesReady();
  const place = placesReady ? nearestPlace(record) : undefined;

  return (
    <section id="leak-demo" className={styles.section} aria-labelledby="leak-demo-title">
      <h2 id="leak-demo-title" className={styles.title}>
        What a single photo leaks
      </h2>
      <p className={styles.intro}>
        One ordinary photo can carry the place, the moment and the device behind it. This is
        synthetic demo data.
      </p>

      <div className={styles.columns}>
        <figure className={styles.figure}>
          <div className={styles.print}>
            <span className={`${styles.tape} ${styles.tapeLeft}`} aria-hidden="true" />
            <span className={`${styles.tape} ${styles.tapeRight}`} aria-hidden="true" />
            <div className={styles.frame}>
              <img className={styles.image} src={sample01} alt="Sample photo (synthetic)" />
              <svg
                className={styles.pin}
                width="28"
                height="36"
                viewBox="0 0 24 32"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M12 0C5.4 0 0 5.2 0 11.7 0 20 12 32 12 32s12-12 12-20.3C24 5.2 18.6 0 12 0z"
                  className={styles.pinBody}
                />
                <circle cx="12" cy="11.5" r="4.5" className={styles.pinDot} />
              </svg>
              <span className={styles.scanLine} aria-hidden="true" />
              <span className={styles.grain} aria-hidden="true" />
            </div>
            <figcaption className={styles.caption}>EXHIBIT A · SYNTHETIC</figcaption>
          </div>
        </figure>

        <svg
          className={styles.connectors}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {LEAK_CONNECTOR_ROW_Y.map((y) => (
            <path
              key={y}
              className={styles.connector}
              d={`M0 ${LEAK_CONNECTOR_ORIGIN_Y} C50 ${LEAK_CONNECTOR_ORIGIN_Y}, 50 ${y}, 100 ${y}`}
            />
          ))}
        </svg>

        <div className={styles.card}>
          <div className={styles.termBar} aria-hidden="true">
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.termName}>exif_dump.log</span>
          </div>
          <ul className={styles.rows}>
            <Row index={0} label="GPS coordinates" note="Where you stood." mono>
              {record.latitude.toFixed(5)}, {record.longitude.toFixed(5)}
              {place && (
                <span className={styles.place} data-testid="place-name">
                  {formatPlace(place)}
                </span>
              )}
            </Row>
            <Row index={1} label="Capture time" note="When you were there.">
              {formatTime(record.timestamp)}
            </Row>
            <Row index={2} label="Camera make" note="What you carry.">
              {record.make}
            </Row>
            <Row index={3} label="Camera model" note="What you carry.">
              {record.model}
            </Row>
            <Row index={4} label="Camera direction" note="Which way you were looking.">
              {record.bearing}° {compass(record.bearing)}
            </Row>
            <li ref={warnRef} className={styles.warning}>
              <svg
                className={styles.warnIcon}
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M12 3l10 18H2L12 3z" />
                <path d="M12 10v5M12 18v.01" />
              </svg>
              <span className={styles.warningText}>{DEMO_INFERENCE}</span>
              <DemoDataBadge />
            </li>
          </ul>
        </div>
      </div>    </section>
  );
}
