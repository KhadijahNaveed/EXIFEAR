// Covers R11: HEIC Format Handling

import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkHeicSupport, isHeicFile } from './heicChecker';

const file = (name: string): File => new File(['x'], name);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('isHeicFile', () => {
  it('matches .heic/.heif case-insensitively', () => {
    expect(isHeicFile(file('a.heic'))).toBe(true);
    expect(isHeicFile(file('a.HEIF'))).toBe(true);
    expect(isHeicFile(file('a.jpg'))).toBe(false);
    expect(isHeicFile(file('heic'))).toBe(false);
  });
});

describe('checkHeicSupport', () => {
  it('skips the probe for non-HEIC files', async () => {
    const probe = vi.fn();
    vi.stubGlobal('createImageBitmap', probe);
    expect(await checkHeicSupport(file('a.jpg'))).toBe('unknown');
    expect(probe).not.toHaveBeenCalled();
  });

  it('returns supported and closes the bitmap', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close }));
    expect(await checkHeicSupport(file('a.HEIC'))).toBe('supported');
    expect(close).toHaveBeenCalledOnce();
  });

  it('returns unsupported when decoding rejects', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('nope')));
    expect(await checkHeicSupport(file('a.heif'))).toBe('unsupported');
  });

  it('returns timeout when the probe hangs for 5000 ms', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('createImageBitmap', vi.fn().mockReturnValue(new Promise(() => undefined)));
    const result = checkHeicSupport(file('a.heic'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(await result).toBe('timeout');
  });
});
