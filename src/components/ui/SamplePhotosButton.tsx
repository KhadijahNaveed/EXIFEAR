// Covers R3.1–R3.4, R3.6: sample photos button

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAppContext } from '../../context/AppContext';
import { loadSamplePhotos } from '../../modules/sampleLoader';

import styles from './SamplePhotosButton.module.css';

const ERROR_MESSAGE = 'Sample data is unavailable. Please try again.';

export default function SamplePhotosButton(): React.ReactElement | null {
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  if (state.photos.length > 0) return null;

  const handleClick = async (): Promise<void> => {
    setLoading(true);
    setFailed(false);
    try {
      const photos = await loadSamplePhotos();
      dispatch({ type: 'PHOTOS_LOADED', photos });
      navigate('/ghost-speaks');
    } catch {
      setFailed(true);
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`${styles.btn} touch-target`}
        aria-label={loading ? undefined : 'Try sample photos'}
        aria-busy={loading}
        disabled={loading}
        onClick={() => {
          void handleClick();
        }}
      >
        {loading ? 'Summoning samples…' : 'Try Sample Photos'}
      </button>
      <div aria-live="polite">{failed ? ERROR_MESSAGE : null}</div>
    </>
  );
}
