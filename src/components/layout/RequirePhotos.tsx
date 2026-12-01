// Covers R13.5, R13.6 — redirect to the landing page while no photos are loaded

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

interface RequirePhotosProps {
  children: React.ReactNode;
}

export default function RequirePhotos({ children }: RequirePhotosProps): React.ReactElement {
  const { state } = useAppContext();
  if (state.photos.length === 0) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
