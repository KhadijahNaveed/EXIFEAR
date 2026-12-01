// Covers R9.1, R9.3, R9.5, R9.6: canvas cleaner
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanFileName, cleanPhoto } from './cleaner';

interface Fakes {
  close: ReturnType<typeof vi.fn>;
  drawImage: ReturnType<typeof vi.fn>;
}

function stubBitmap(): Fakes {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 4, height: 3, close })));
  return { close, drawImage: vi.fn() };
}

function stubOffscreen(fakes: Fakes, encode: (type: string) => Promise<Blob>) {
  class FakeOffscreen {
    width: number;
    height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }
    getContext() {
      return { drawImage: fakes.drawImage };
    }
    convertToBlob(opts: { type: string; quality?: number }) {
      return encode(opts.type);
    }
  }
  vi.stubGlobal('OffscreenCanvas', FakeOffscreen);
}

const okEncode = async (type: string) => new Blob(['x'], { type });
const file = (name: string, type: string) => new File(['data'], name, { type });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cleanPhoto', () => {
  it('returns a jpeg blob and -clean name', async () => {
    const f = stubBitmap();
    stubOffscreen(f, okEncode);
    const r = await cleanPhoto(file('photo.JPG', 'image/jpeg'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.blob.type).toBe('image/jpeg');
      expect(r.fileName).toBe('photo-clean.jpg');
    }
    expect(f.drawImage).toHaveBeenCalled();
    expect(f.close).toHaveBeenCalledTimes(1);
  });

  it('keeps png as png and converts heic to jpeg', async () => {
    const f = stubBitmap();
    stubOffscreen(f, okEncode);
    const png = await cleanPhoto(file('a.b.png', 'image/png'));
    expect(png.ok && png.blob.type).toBe('image/png');
    const heic = await cleanPhoto(file('IMG.HEIC', 'image/heic'));
    expect(heic.ok && heic.fileName).toBe('IMG-clean.jpg');
  });

  it('reports decode failure and no blob', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('bad'); }));
    const r = await cleanPhoto(file('x.jpg', 'image/jpeg'));
    expect(r).toEqual({ ok: false, error: 'Could not decode this image.' });
  });

  it('falls back to createImageBitmap(file) when options throw TypeError', async () => {
    const f = stubBitmap();
    const fn = vi.fn()
      .mockRejectedValueOnce(new TypeError('options'))
      .mockResolvedValueOnce({ width: 2, height: 2, close: f.close });
    vi.stubGlobal('createImageBitmap', fn);
    stubOffscreen(f, okEncode);
    const r = await cleanPhoto(file('x.jpg', 'image/jpeg'));
    expect(r.ok).toBe(true);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('reports encode failure, no blob, and closes the bitmap', async () => {
    const f = stubBitmap();
    stubOffscreen(f, async () => { throw new Error('enc'); });
    const r = await cleanPhoto(file('x.jpg', 'image/jpeg'));
    expect(r).toEqual({ ok: false, error: 'Could not encode the cleaned image.' });
    expect('blob' in r).toBe(false);
    expect(f.close).toHaveBeenCalledTimes(1);
  });

  it('uses an HTMLCanvasElement when OffscreenCanvas is undefined', async () => {
    const f = stubBitmap();
    vi.stubGlobal('OffscreenCanvas', undefined);
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: f.drawImage }),
      toBlob: (cb: (b: Blob | null) => void, type: string) => cb(new Blob(['x'], { type })),
    };
    const spy = vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLCanvasElement);
    const r = await cleanPhoto(file('p.png', 'image/png'));
    spy.mockRestore();
    expect(r.ok && r.fileName).toBe('p-clean.png');
    expect(f.drawImage).toHaveBeenCalled();
    expect(f.close).toHaveBeenCalledTimes(1);
  });

  it('falls back to png when webp is not encoded', async () => {
    const f = stubBitmap();
    stubOffscreen(f, async (type) => new Blob(['x'], { type: type === 'image/webp' ? 'image/png' : type }));
    const r = await cleanPhoto(file('w.webp', 'image/webp'));
    expect(r.ok && r.blob.type).toBe('image/png');
    expect(r.ok && r.fileName).toBe('w-clean.png');
  });
});

describe('cleanFileName', () => {
  it('handles extension cases', () => {
    expect(cleanFileName('photo.JPG', 'jpg')).toBe('photo-clean.jpg');
    expect(cleanFileName('noext', 'jpg')).toBe('noext-clean.jpg');
    expect(cleanFileName('a.b.png', 'png')).toBe('a.b-clean.png');
    expect(cleanFileName('IMG.HEIC', 'jpg')).toBe('IMG-clean.jpg');
    expect(cleanFileName('dir/sub\\x.', 'jpg')).toBe('x-clean.jpg');
  });
});
