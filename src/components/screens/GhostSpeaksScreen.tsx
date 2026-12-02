// Covers R7.5, R8.8, R9.4: the ghost tells the story drawn from the photos' metadata

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import GhostCharacter from '../ghost/GhostCharacter';
import GhostEye from '../ghost/GhostEye';
import StoryReveal from '../ghost/StoryReveal';
import ParticleCanvas from '../particles/ParticleCanvas';
import DemoDataBadge from '../ui/DemoDataBadge';
import { GHOST_DEFAULT_SIZE_PX } from '../../types/constants';

import styles from './GhostSpeaksScreen.module.css';

const THUMB_EYE_SIZE_PX = 28;

export default function GhostSpeaksScreen(): React.ReactElement {
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();
  const { story, photos, isSampleSession } = state;

  // The reveal is done for one specific story text; a new story restarts it.
  const [doneText, setDoneText] = useState<string | null>(null);
  const done = story !== null && doneText === story.text;

  const processed = photos.filter(
    (p) => p.metadata !== null || p.extractionError !== undefined,
  ).length;

  const allCleaned = photos.length > 0 && photos.every((p) => p.cleanStatus === 'done');
  const ghostState =
    story !== null && !done ? 'speaking' : allCleaned ? 'blind' : 'idle';

  const handleStartOver = (): void => {
    dispatch({ type: 'RESET' });
    navigate('/');
  };

  return (
    <div className={styles.screen}>
      <ParticleCanvas />
      <div className={styles.atmosphere} aria-hidden="true">
        <div className={styles.vignette} />
        <div className={styles.scanlines} />
        <div className={styles.grain} />
      </div>
      <div className={styles.bleed} aria-hidden="true" />

      <div className={styles.content}>
        <div className={styles.ghostWrap}>
          <GhostCharacter state={ghostState} size={GHOST_DEFAULT_SIZE_PX} />
        </div>

        <header className={styles.heading}>
          <h1 className={styles.title}>The ghost speaks</h1>
          {isSampleSession && <DemoDataBadge />}
        </header>

        <section className={styles.story} aria-live="polite" aria-label="The ghost's story">
          {story === null ? (
            <div className={styles.waiting}>
              <p className={styles.waitingText}>The ghost is reading your photos…</p>
              <p className={styles.progress} role="status">
                {processed} of {photos.length} photos read
              </p>
            </div>
          ) : (
            <StoryReveal
              key={story.text}
              text={story.text}
              onDone={() => setDoneText(story.text)}
            />
          )}
        </section>

        {photos.length > 0 && (
          <ul className={styles.eyeGrid} aria-label="Your photos">
            {photos.map((photo, i) => {
              const hasGps = photo.metadata?.gps !== undefined;
              return (
                <li key={photo.id} className={styles.thumb}>
                  <Link
                    className={styles.thumbLink}
                    to={`/photos/${photo.id}`}
                    aria-label={`View details for ${photo.file.name}`}
                  >
                    <img
                      className={styles.thumbImg}
                      src={photo.objectUrl}
                      alt={`Photo ${i + 1}${hasGps ? ', has location data' : ', no location data'}`}
                      loading="lazy"
                    />
                    <span className={styles.thumbEye}>
                      <GhostEye
                        size={THUMB_EYE_SIZE_PX}
                        glow={hasGps ? 'red' : 'dim'}
                        tracking={false}
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {story !== null && (
          <nav className={styles.actions} aria-label="Next steps">
            <Link className={styles.primary} to="/map">
              See where you&apos;ve been
            </Link>
            <Link className={styles.primary} to="/photos">
              Inspect every photo
            </Link>
            <Link className={styles.primary} to="/blind-ghost">
              Blind the ghost
            </Link>
            <button type="button" className={styles.startOver} onClick={handleStartOver}>
              Start over
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
