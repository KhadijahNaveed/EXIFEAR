// Covers R7.1, R7.2: story hook

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';

vi.mock('../modules/storyEngine', () => ({
  generateStory: vi.fn(() => ({ text: 'story', templateId: 't' })),
}));
vi.mock('../modules/placeNames', () => ({
  loadPlaces: vi.fn(() => Promise.resolve()),
  placesLoaded: vi.fn(() => true),
  nearestPlace: vi.fn(() => undefined),
}));

import { generateStory } from '../modules/storyEngine';
import { AppProvider, useAppContext } from '../context/AppContext';
import { useStory } from './useStory';
import type { Action, AppState, Photo } from '../types/index';

const mockStory = vi.mocked(generateStory);
const meta = { c2paClaimPresent: false, rawXmpFields: {} };

function makePhoto(id: string, done = false): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: done ? meta : null,
    cleanStatus: 'idle',
  };
}

let dispatchRef: React.Dispatch<Action> | null = null;
let latest: AppState | null = null;

function Probe(): React.ReactElement {
  const { state, dispatch } = useAppContext();
  dispatchRef = dispatch;
  latest = state;
  useStory();
  return <div />;
}

function tree(): React.ReactElement {
  return (
    <AppProvider>
      <Probe />
    </AppProvider>
  );
}

describe('useStory', () => {
  beforeEach(() => {
    mockStory.mockClear();
    dispatchRef = null;
    latest = null;
  });

  it('generates nothing with zero photos or before clustering finishes', () => {
    render(tree());
    expect(mockStory).not.toHaveBeenCalled();
    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('a'), makePhoto('b')] }));
    act(() => dispatchRef?.({ type: 'EXTRACTION_DONE', photoId: 'a', metadata: meta }));
    act(() => dispatchRef?.({ type: 'EXTRACTION_DONE', photoId: 'b', metadata: meta }));
    expect(mockStory).not.toHaveBeenCalled();
    expect(latest?.story).toBeNull();
  });

  it('generates once after clustering, not on re-render, and again for a new set', () => {
    const { rerender } = render(tree());
    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('a', true)] }));
    act(() => dispatchRef?.({ type: 'CLUSTERS_COMPUTED', clusters: [] }));
    expect(mockStory).toHaveBeenCalledTimes(1);
    expect(latest?.story).toEqual({ text: 'story', templateId: 't' });

    rerender(tree());
    expect(mockStory).toHaveBeenCalledTimes(1);

    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('c', true)] }));
    expect(mockStory).toHaveBeenCalledTimes(1);
    act(() => dispatchRef?.({ type: 'CLUSTERS_COMPUTED', clusters: [] }));
    expect(mockStory).toHaveBeenCalledTimes(2);
  });
});
