// Covers R12.2, R12.3, R12.5: AI scan action
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { AppProvider, useAppContext } from '../context/AppContext';
import type { Photo } from '../types';
import { AI_SCAN_MIN_MS } from '../types/constants';
import { useAiScan } from './useAiScan';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function makePhoto(id: string, withMetadata: boolean, c2pa = false): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: withMetadata ? { c2paClaimPresent: c2pa, rawXmpFields: {} } : null,
    cleanStatus: 'idle',
  };
}

function setup(photos: Photo[]) {
  const wrapper = ({ children }: { children: React.ReactNode }): React.ReactElement => (
    <AppProvider>{children}</AppProvider>
  );
  const hook = renderHook(
    () => ({ ai: useAiScan(), ctx: useAppContext() }),
    { wrapper },
  );
  act(() => hook.result.current.ctx.dispatch({ type: 'PHOTOS_LOADED', photos }));
  return hook;
}

describe('useAiScan', () => {
  it('dispatches a result per photo and stays scanning for the minimum duration', async () => {
    vi.useFakeTimers();
    const { result } = setup([makePhoto('a', true, true), makePhoto('b', true)]);

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.ai.scan();
    });
    expect(result.current.ai.isScanning).toBe(true);
    expect(result.current.ai.scanningIds.has('a')).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(AI_SCAN_MIN_MS - 1);
    });
    expect(result.current.ai.isScanning).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await pending;
    });
    expect(result.current.ai.isScanning).toBe(false);
    const results = result.current.ctx.state.aiFingerprintResults;
    expect(results['a']?.status).toBe('detected');
    expect(results['b']?.status).toBe('not_detected');
  });

  it('skips photos whose metadata is still null and reports them', async () => {
    vi.useFakeTimers();
    const { result } = setup([makePhoto('a', true), makePhoto('b', false)]);

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.ai.scan();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(AI_SCAN_MIN_MS);
      await pending;
    });
    const results = result.current.ctx.state.aiFingerprintResults;
    expect(results['a']).toBeDefined();
    expect(results['b']).toBeUndefined();
    expect(result.current.ai.notice).toMatch(/1 photo is still being read/);
  });

  it('scans only the requested ids', async () => {
    vi.useFakeTimers();
    const { result } = setup([makePhoto('a', true), makePhoto('b', true)]);
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.ai.scan(['b']);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(AI_SCAN_MIN_MS);
      await pending;
    });
    const results = result.current.ctx.state.aiFingerprintResults;
    expect(results['a']).toBeUndefined();
    expect(results['b']).toBeDefined();
  });
});
