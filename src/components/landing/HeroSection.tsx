// Covers R15.2, R15.3, R15.4: landing hero

import { SAMPLE_METADATA } from '../../assets/samples/sampleData';
import GhostEye from '../ghost/GhostEye';
import DemoDataBadge from '../ui/DemoDataBadge';
import FileDropZone from '../ui/FileDropZone';
import SamplePhotosButton from '../ui/SamplePhotosButton';

import styles from './HeroSection.module.css';

const EYE_SIZE_PX = 360;

/** Floating "leaked data" chips come from the synthetic sample record only. */
function leakChips(): string[] {
  const rec = SAMPLE_METADATA[0];
  const hemisphere = rec.latitude >= 0 ? 'N' : 'S';
  const time = new Date(rec.timestamp).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return [
    `GPS ${Math.abs(rec.latitude).toFixed(2)}°${hemisphere}`,
    `${rec.make} ${rec.model}`,
    time,
  ];
}

const CHIP_CLASSES = [styles.chipA, styles.chipB, styles.chipC];

const TENDRILS = [
  'M200 130 C150 150 110 120 60 150 S10 200 0 230',
  'M200 130 C160 110 120 80 80 90 S30 60 10 20',
  'M200 130 C240 150 290 125 330 150 S390 190 400 235',
  'M200 130 C250 105 280 75 325 85 S380 60 395 15',
  'M200 130 C190 170 170 200 140 230 S110 255 100 260',
  'M200 130 C215 90 230 60 250 30 S270 5 285 0',
];

export default function HeroSection() {
  const chips = leakChips();

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.inner}>
        <div className={styles.entity} aria-hidden="true">
          <div className={styles.aura} />
          <div className={`${styles.ring} ${styles.ring1}`} />
          <div className={`${styles.ring} ${styles.ring2}`} />
          <div className={`${styles.ring} ${styles.ring3}`} />
          <svg
            className={styles.tendrils}
            viewBox="0 0 400 260"
            preserveAspectRatio="none"
            focusable="false"
          >
            {TENDRILS.map((d, i) => (
              <path key={d} d={d} className={i % 2 === 0 ? styles.tendrilA : styles.tendrilB} />
            ))}
          </svg>
          <GhostEye tracking size={EYE_SIZE_PX} className={styles.eye} />
          {chips.map((text, i) => (
            <span key={text} className={`${styles.chip} ${CHIP_CLASSES[i]}`}>
              <span className={styles.chipText}>{text}</span>
              <span className={styles.chipBadge}>
                <DemoDataBadge />
              </span>
            </span>
          ))}
        </div>

        <div className={styles.copy}>
          <p className={styles.eyebrow}>CASE FILE · METADATA EXPOSURE</p>
          <h1 id="hero-title" className={styles.title} data-text="EXIFEAR">
            EXIFEAR
          </h1>
          <p className={styles.headline}>Your photos are talking.</p>
          <p className={styles.description}>
            Exifear reads the hidden location, time and camera data in your photos, then helps you
            remove it.
          </p>

          <div className={styles.actions}>
            <FileDropZone />
          </div>

          <div className={styles.secondary}>
            <SamplePhotosButton />
            <p className={styles.trust}>
              <svg
                className={styles.lock}
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Your photos never leave your browser.
            </p>
          </div>
        </div>

        <a href="#leak-demo" className={`${styles.cue} touch-target`}>
          <span>See what a photo leaks</span>
          <svg
            className={styles.chevron}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </a>
      </div>
    </section>
  );
}
