// Covers R15.1, R15.3, R15.13, R13.1: landing page composed of five sections over cinematic fog

import React from 'react';

import FinalCta from '../landing/FinalCta';
import HeroSection from '../landing/HeroSection';
import HowItWorks from '../landing/HowItWorks';
import LeakDemo from '../landing/LeakDemo';
import TrustSection from '../landing/TrustSection';
import ParticleCanvas from '../particles/ParticleCanvas';

import styles from './EntryScreen.module.css';

function Divider(): React.ReactElement {
  return <div className={styles.divider} aria-hidden="true" />;
}

export default function EntryScreen(): React.ReactElement {
  return (
    <div className={styles.screen}>
      {/* Fixed fog behind everything; decorative layers sit above it, content above those */}
      <ParticleCanvas />
      <div className={styles.atmosphere} aria-hidden="true">
        <div className={styles.vignette} />
        <div className={styles.scanlines} />
        <div className={styles.grain} />
      </div>
      <div className={styles.bleed} aria-hidden="true" />

      <div className={styles.content}>
        <HeroSection />
        <Divider />
        <LeakDemo />
        <Divider />
        <HowItWorks />
        <Divider />
        <TrustSection />
        <Divider />
        <FinalCta />
      </div>
    </div>
  );
}
