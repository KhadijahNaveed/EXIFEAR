// Covers R10.1–R10.4: Prevention Guide
import React, { useEffect } from 'react';
import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PreventionGuideScreen from './PreventionGuideScreen';
import { ANDROID_SECTIONS, IPHONE_SECTIONS, MAX_STEP_LENGTH } from './preventionSteps';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { SoundProvider } from '../../context/SoundContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import type { Photo } from '../../types/index';

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

function Seed({ children }: { children: React.ReactNode }): React.ReactElement {
  const { dispatch } = useAppContext();
  useEffect(() => {
    const photo: Photo = {
      id: 'p1',
      file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
      objectUrl: 'blob:test',
      source: 'user',
      metadata: null,
      cleanStatus: 'idle',
    };
    dispatch({ type: 'PHOTOS_LOADED', photos: [photo] });
  }, [dispatch]);
  return <>{children}</>;
}

function renderScreen(withPhotos: boolean) {
  const screenEl = <PreventionGuideScreen />;
  return render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter>{withPhotos ? <Seed>{screenEl}</Seed> : screenEl}</MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
}

const SECTION_TITLES = [
  'Stop your camera tagging location',
  "Revoke the camera app's location permission",
  'Strip location when you share',
  'Check a photo before you post',
];

function headings(): string[] {
  return screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '');
}

describe('PreventionGuideScreen', () => {
  it('shows Android by default with four sections', () => {
    renderScreen(false);
    expect(screen.getByRole('tab', { name: 'Android' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Blind the ghost before it sees you',
    );
    expect(headings()).toEqual(SECTION_TITLES);
  });

  it('shows four sections on the iPhone tab', () => {
    renderScreen(false);
    fireEvent.click(screen.getByRole('tab', { name: 'iPhone' }));
    expect(headings()).toEqual(SECTION_TITLES);
  });

  it('keeps every step within the length limit and has a revoke section per platform', () => {
    for (const sections of [ANDROID_SECTIONS, IPHONE_SECTIONS]) {
      for (const section of sections) {
        for (const step of section.steps) {
          expect(step.length).toBeLessThanOrEqual(MAX_STEP_LENGTH);
        }
      }
      expect(sections.some((s) => /location permission/i.test(s.title))).toBe(true);
    }
  });

  it('shows Back to start with 0 photos and no photo-only links', () => {
    renderScreen(false);
    expect(screen.getByRole('link', { name: 'Back to start' }).getAttribute('href')).toBe('/');
    expect(screen.queryByRole('link', { name: 'Blind the ghost' })).toBeNull();
  });

  it('shows story and clean links when photos are loaded', async () => {
    renderScreen(true);
    expect(await screen.findByRole('link', { name: 'Back to the story' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Blind the ghost' }).getAttribute('href')).toBe(
      '/blind-ghost',
    );
    expect(screen.queryByRole('link', { name: 'Back to start' })).toBeNull();
  });
});
