// Covers R6.1, R6.6: inference hook

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';

vi.mock('../modules/inferenceEngine', () => ({
  cluster: vi.fn(() => []),
}));

import { cluster } from '../modules/inferenceEngine';
import { AppProvider, useAppContext } from '../context/AppContext';
import { useInference } from './useInference';
import type { Action, Photo } from '../types/index';

const mockCluster = vi.mocked(cluster);

function makePhoto(id: string, done = false): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: done ? { c2paClaimPresent: false, rawXmpFields: {} } : null,
    cleanStatus: 'idle',
  };
}

let dispatchRef: React.Dispatch<Action> | null = null;

function Probe(): React.ReactElement {
  const { dispatch } = useAppContext();
  dispatchRef = dispatch;
  useInference();
  useEffect(() => undefined, []);
  return <div />;
}

const meta = { c2paClaimPresent: false, rawXmpFields: {} };

describe('useInference', () => {
  beforeEach(() => {
    mockCluster.mockClear();
    dispatchRef = null;
  });

  it('does nothing with zero photos or while extraction is pending', () => {
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    expect(mockCluster).not.toHaveBeenCalled();
    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('a'), makePhoto('b')] }));
    act(() => dispatchRef?.({ type: 'EXTRACTION_DONE', photoId: 'a', metadata: meta }));
    expect(mockCluster).not.toHaveBeenCalled();
  });

  it('runs once when all done, not on re-render, and again for a new photo set', () => {
    const { rerender } = render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('a'), makePhoto('b')] }));
    act(() => dispatchRef?.({ type: 'EXTRACTION_DONE', photoId: 'a', metadata: meta }));
    act(() => dispatchRef?.({ type: 'EXTRACTION_ERROR', photoId: 'b', error: 'bad' }));
    expect(mockCluster).toHaveBeenCalledTimes(1);

    rerender(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    expect(mockCluster).toHaveBeenCalledTimes(1);

    act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos: [makePhoto('c', true)] }));
    expect(mockCluster).toHaveBeenCalledTimes(2);
  });
});
