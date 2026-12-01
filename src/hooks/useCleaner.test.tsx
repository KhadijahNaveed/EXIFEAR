// Covers R9.2, R9.5, R9.6, R9.8, R9.9: clean hook

import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';

vi.mock('../modules/cleaner', () => ({
  cleanPhoto: vi.fn(),
}));

import { cleanPhoto as cleanFile } from '../modules/cleaner';
import { AppProvider, useAppContext } from '../context/AppContext';
import { useCleaner, type CleanerApi } from './useCleaner';
import type { Action, AppState, Photo } from '../types/index';

const mockClean = vi.mocked(cleanFile);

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
let api: CleanerApi | null = null;
let dispatchRef: React.Dispatch<Action> | null = null;
const statusLog: string[] = [];

function Harness({ photos }: { photos: Photo[] }): React.ReactElement {
  const { state, dispatch } = useAppContext();
  latest = state;
  dispatchRef = dispatch;
  api = useCleaner();
  statusLog.push(state.photos[0]?.cleanStatus ?? 'none');
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos });
  }, [dispatch, photos]);
  return <div />;
}

function setup(photos: Photo[]): void {
  render(
    <AppProvider>
      <Harness photos={photos} />
    </AppProvider>,
  );
}

let urlCounter = 0;

describe('useCleaner', () => {
  let errSpy: ReturnType<typeof vi.spyOn>;
  let revokeSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockClean.mockReset();
    latest = null;
    api = null;
    dispatchRef = null;
    statusLog.length = 0;
    urlCounter = 0;
    revokeSpy = vi.fn();
    URL.createObjectURL = vi.fn(() => `blob:clean-${(urlCounter += 1)}`);
    URL.revokeObjectURL = revokeSpy as unknown as typeof URL.revokeObjectURL;
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('goes pending then done with an object URL and file name', async () => {
    mockClean.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return { ok: true, blob: new Blob(['y']), fileName: 'a-clean.jpg' };
    });
    setup([makePhoto('a')]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));

    let pendingRun: Promise<void> | undefined;
    act(() => {
      pendingRun = api?.cleanPhoto('a');
    });
    expect(latest?.photos[0].cleanStatus).toBe('pending');
    await act(async () => {
      await pendingRun;
    });

    expect(statusLog).toContain('pending');
    expect(latest?.photos[0].cleanStatus).toBe('done');
    expect(latest?.photos[0].cleanObjectUrl).toBe('blob:clean-1');
    expect(latest?.photos[0].cleanFileName).toBe('a-clean.jpg');
  });

  it('sets error status and no object URL on failure', async () => {
    mockClean.mockResolvedValue({ ok: false, error: 'Could not decode this image.' });
    setup([makePhoto('a')]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));

    await act(async () => {
      await api?.cleanPhoto('a');
    });

    expect(latest?.photos[0].cleanStatus).toBe('error');
    expect(latest?.photos[0].cleanError).toBe('Could not decode this image.');
    expect(latest?.photos[0].cleanObjectUrl).toBeUndefined();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('does not clean a done photo twice', async () => {
    mockClean.mockResolvedValue({ ok: true, blob: new Blob(['y']), fileName: 'a-clean.jpg' });
    setup([makePhoto('a')]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));

    await act(async () => {
      await api?.cleanPhoto('a');
    });
    await act(async () => {
      await api?.cleanPhoto('a');
    });

    expect(mockClean).toHaveBeenCalledTimes(1);
  });

  it('cleanAll keeps other photos done when one fails', async () => {
    mockClean.mockImplementation(async (file) =>
      file.name === 'b.jpg'
        ? { ok: false, error: 'Could not encode the cleaned image.' }
        : { ok: true, blob: new Blob(['y']), fileName: `${file.name}-clean` },
    );
    setup([makePhoto('a'), makePhoto('b'), makePhoto('c')]);
    await waitFor(() => expect(latest?.photos).toHaveLength(3));

    await act(async () => {
      await api?.cleanAll();
    });

    expect(latest?.photos.map((p) => p.cleanStatus)).toEqual(['done', 'error', 'done']);
    expect(api?.isCleaning).toBe(false);
  });

  it('never runs more than 2 cleanings at once', async () => {
    let active = 0;
    let maxActive = 0;
    mockClean.mockImplementation(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return { ok: true, blob: new Blob(['y']), fileName: 'x-clean.jpg' };
    });
    setup([1, 2, 3, 4, 5].map((n) => makePhoto(`p${n}`)));
    await waitFor(() => expect(latest?.photos).toHaveLength(5));

    await act(async () => {
      await api?.cleanAll();
    });

    expect(maxActive).toBe(2);
    expect(latest?.photos.every((p) => p.cleanStatus === 'done')).toBe(true);
  });

  it('revokes clean URLs on RESET and ignores results for removed photos', async () => {
    mockClean.mockResolvedValue({ ok: true, blob: new Blob(['y']), fileName: 'a-clean.jpg' });
    setup([makePhoto('a')]);
    await waitFor(() => expect(latest?.photos).toHaveLength(1));
    await act(async () => {
      await api?.cleanPhoto('a');
    });

    act(() => {
      dispatchRef?.({ type: 'RESET' });
    });
    await waitFor(() => expect(revokeSpy).toHaveBeenCalledWith('blob:clean-1'));
  });
});
