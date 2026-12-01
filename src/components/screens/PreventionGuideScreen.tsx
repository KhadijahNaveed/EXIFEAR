// Covers R10.1–R10.4: Prevention Guide screen (no device permission APIs, R10.5)

import React from 'react';
import { Link } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import PlatformTabs from '../ui/PlatformTabs';
import { ANDROID_SECTIONS, IPHONE_SECTIONS } from './preventionSteps';
import type { PreventionSection } from './preventionSteps';

import ghost from './GhostSpeaksScreen.module.css';
import styles from './PreventionGuideScreen.module.css';

function Sections({ sections }: { sections: PreventionSection[] }): React.ReactElement {
  return (
    <div className={styles.cards}>
      {sections.map((section) => (
        <section key={section.title} className={styles.card}>
          <h2 className={styles.cardTitle}>{section.title}</h2>
          <ol className={styles.steps}>
            {section.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export default function PreventionGuideScreen(): React.ReactElement {
  const { state } = useAppContext();
  const hasPhotos = state.photos.length > 0;

  return (
    <div className={ghost.screen}>
      <div className={ghost.atmosphere} aria-hidden="true">
        <div className={ghost.vignette} />
        <div className={ghost.scanlines} />
        <div className={ghost.grain} />
      </div>
      <div className={ghost.bleed} aria-hidden="true" />

      <div className={ghost.content}>
        <header className={ghost.heading}>
          <span className={styles.eyebrow}>Prevention Guide</span>
        </header>
        <h1 className={`${ghost.title} ${styles.title}`}>Blind the ghost before it sees you</h1>
        <p className={styles.intro}>Stop new photos from leaking where you are.</p>

        <PlatformTabs
          ariaLabel="Choose your phone"
          defaultTabId="android"
          tabs={[
            { id: 'android', label: 'Android', content: <Sections sections={ANDROID_SECTIONS} /> },
            { id: 'iphone', label: 'iPhone', content: <Sections sections={IPHONE_SECTIONS} /> },
          ]}
        />

        <aside className={styles.callout}>
          <p>
            Already-taken photos still carry their location. Use Blind the Ghost to clean copies
            before sharing.
          </p>
          {hasPhotos && (
            <Link className={ghost.primary} to="/blind-ghost">
              Blind the ghost
            </Link>
          )}
        </aside>

        <nav className={ghost.actions} aria-label="Guide navigation">
          {!hasPhotos && (
            <Link to="/" className={`${ghost.startOver} touch-target`}>
              Back to start
            </Link>
          )}
          {hasPhotos && (
            <Link to="/ghost-speaks" className={`${ghost.startOver} touch-target`}>
              Back to the story
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
