// Covers R8.7, R13.3, R13.4 — application shell with router and navigation

import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import { AppProvider, useAppContext } from './context/AppContext';
import { SoundProvider } from './context/SoundContext';
import { ReducedMotionProvider } from './context/ReducedMotionContext';
import BottomNav from './components/layout/BottomNav';
import SideNav from './components/layout/SideNav';
import MuteToggle from './components/layout/MuteToggle';
import RequirePhotos from './components/layout/RequirePhotos';
import ExtractionRunner from './components/layout/ExtractionRunner';
import GeocodeConsentNotice from './components/ui/GeocodeConsentNotice';

import EntryScreen from './components/screens/EntryScreen';
import GhostSpeaksScreen from './components/screens/GhostSpeaksScreen';
import MapScreen from './components/screens/MapScreen';
import PhotoGridScreen from './components/screens/PhotoGridScreen';
import PhotoDetailScreen from './components/screens/PhotoDetailScreen';
import BlindGhostScreen from './components/screens/BlindGhostScreen';
import PreventionGuideScreen from './components/screens/PreventionGuideScreen';

import './styles/global.css';

export function AppShell(): React.ReactElement {
  const { state } = useAppContext();
  const showNav = state.photos.length > 0;
  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {showNav && <SideNav />}
      <main
        style={{
          flex: 1,
          paddingBottom: showNav ? '56px' : undefined, /* clear BottomNav on mobile */
          position: 'relative',
        }}
      >
        <Routes>
          <Route path="/" element={<EntryScreen />} />
          <Route path="/ghost-speaks" element={<RequirePhotos><GhostSpeaksScreen /></RequirePhotos>} />
          <Route path="/map" element={<RequirePhotos><MapScreen /></RequirePhotos>} />
          <Route path="/photos" element={<RequirePhotos><PhotoGridScreen /></RequirePhotos>} />
          <Route path="/photos/:id" element={<RequirePhotos><PhotoDetailScreen /></RequirePhotos>} />
          <Route path="/blind-ghost" element={<RequirePhotos><BlindGhostScreen /></RequirePhotos>} />
          <Route path="/prevention" element={<PreventionGuideScreen />} />
        </Routes>
      </main>
      <ExtractionRunner />
      <GeocodeConsentNotice />
      <MuteToggle />
      {showNav && <BottomNav />}
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>
  );
}
