// Covers R15.10, R15.11: closing call to action and footer

import { Link } from 'react-router-dom';

import { useReveal } from '../../hooks/useReveal';
import FileDropZone from '../ui/FileDropZone';
import SamplePhotosButton from '../ui/SamplePhotosButton';

import styles from './FinalCta.module.css';

export default function FinalCta() {
  const panelRef = useReveal<HTMLDivElement>();

  return (
    <section className={styles.section} aria-labelledby="final-title">
      <div ref={panelRef} className={styles.panel}>
        <h2 id="final-title" className={styles.title}>
          Find out what your photos are saying
        </h2>
        <div className={styles.actions}>
          <FileDropZone variant="compact" />
          <SamplePhotosButton />
        </div>
        <Link to="/prevention" className={styles.guide}>
          Stop the leak at the source: Prevention Guide →
        </Link>
      </div>
      <footer className={styles.footer}>
        <p className={styles.credit}>Created by Khadijah Naveed &amp; Tehreem Noor</p>
        EXIFEAR · Built for Kiroween 2026 · Your photos are processed locally in your browser.
        <small className={styles.attribution}>Place names © GeoNames (CC BY 4.0)</small>
      </footer>
    </section>
  );
}
