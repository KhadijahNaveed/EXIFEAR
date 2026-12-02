// Covers R4.1, R4.7: extraction hook

import React, { StrictMode, useEffect } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';

vi.mock('../modules/extractor', () => ({
  extractMetadata: vi.fn(),
}));

import { extractMetadata } from '../modules/extractor';
import { AppProvider, useAppContext } from '../context/AppContext';
import { useExtraction } from './useExtraction';
import type { AppState, Photo } from '../types/index';

const mockExtract = vi.mocked(extractMetadata);

function makePhoto(id: string): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: null,
    cleanStatus: 'idle',
  };
}

let latest: AppState | null = null;
let dispatchRef: React.Dispatch<import('../types/index').Action> | null = null;

function Probe({ photos }: { photos: Photo[] }): React.ReactElement {
  const { state, dispatch } = useAppContext();
  latest = state;
  dispatchRef = dispatch;
  useExtraction();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos });
  }, [dispatch, photos]);
  return <div />;
}

const okMeta = { c2paClaimPresent: false, rawXmpFields: {} };

describe('useExtraction', () => {
  beforeEach(() => {
    mockExtract.mockReset();
    latest = null;
    dispatchRef = null;
  });

  it('dispatches EXTRACTION_DONE on success and EXTRACTION_ERROR on failure, once per photo, no console.error', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockExtract.mockImplementation(async (file) => {
      const name = (file as File).name;
      return name === 'b.jpg'
        ? { metadata: null, extractionError: 'Could not read metadata: bad' }
        : { metadata: { ...okMeta, cameraMake: 'Acme' } };
    });
    const photos = [makePhoto('a'), makePhoto('b')];

    const { rerender } = render(
      <StrictMode>
        <AppProvider>
          <Probe photos={photos} />
        </AppProvider>
      </StrictMode>,
    );

    await waitFor(() => {
      expect(latest?.photos[0].metadata?.cameraMake).toBe('Acme');
      expect(latest?.photos[1].extractionError).toBe('Could not read metadata: bad');
    });

    rerender(
      <StrictMode>
        <AppProvider>
          <Probe photos={photos} />
        </AppProvider>
      </StrictMode>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockExtract).toHaveBeenCalledTimes(2);
    expect(latest?.aiFingerprintResults['a']?.status).toBe('not_detected');
    expect(latest?.aiFingerprintResults['b']?.status).toBe('error');
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('ignores results for photos removed by RESET', async () => {
    let resolve: (v: { metadata: typeof okMeta }) => void = () => undefined;
    mockExtract.mockImplementation(
      () => new Promise((r) => { resolve = r; }),
    );
    render(
      <AppProvider>
        <Probe photos={[makePhoto('z')]} />
      </AppProvider>,
    );
    await waitFor(() => expect(mockExtract).toHaveBeenCalledTimes(1));
    act(() => dispatchRef?.({ type: 'RESET' }));
    await act(async () => {
      resolve({ metadata: okMeta });
      await Promise.resolve();
    });
    expect(latest?.photos).toHaveLength(0);
  });
});
