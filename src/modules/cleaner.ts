// Canvas-based metadata cleaner. R9.1, R9.3, R9.5, R9.6
// Re-encodes a photo through a canvas so EXIF/IPTC/XMP are not carried over.
// Pure Canvas module: no exifr, no network, no React, no dispatching.
import type { CleanResult } from '../types';
import { CLEAN_JPEG_QUALITY } from '../types/constants';

type OutputMime = 'image/jpeg' | 'image/png' | 'image/webp';

const MIME_EXT: Record<OutputMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ERR_DECODE = 'Could not decode this image.';
const ERR_SURFACE = 'Could not create a drawing surface.';
const ERR_ENCODE = 'Could not encode the cleaned image.';

interface Surface {
  getContext: () => { drawImage: (img: ImageBitmap, x: number, y: number) => void } | null;
  encode: (type: string, quality?: number) => Promise<Blob | null>;
}

function lastSegment(name: string): string {
  const parts = name.split(/[\\/]/);
  return parts[parts.length - 1] ?? '';
}

/** `<basename>-clean.<ext>`; extension is lowercase, never a trailing dot. */
export function cleanFileName(name: string, outputExt: string): string {
  const base = lastSegment(name).trim();
  const ext = outputExt.replace(/^\.+/, '').toLowerCase() || 'jpg';
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base.replace(/\.+$/, '');
  return `${stem || 'photo'}-clean.${ext}`;
}

function outputMimeFor(file: File): OutputMime {
  const type = file.type.toLowerCase();
  const ext = lastSegment(file.name).split('.').pop()?.toLowerCase() ?? '';
  if (type === 'image/png' || ext === 'png') return 'image/png';
  if (type === 'image/webp' || ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

async function decode(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e: unknown) {
    if (!(e instanceof TypeError)) return null;
    try {
      return await createImageBitmap(file);
    } catch {
      return null;
    }
  }
}

function createSurface(width: number, height: number): Surface | null {
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const c = new OffscreenCanvas(width, height);
      return {
        getContext: () => c.getContext('2d'),
        encode: (type, quality) => c.convertToBlob({ type, quality }),
      };
    }
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      return {
        getContext: () => c.getContext('2d'),
        encode: (type, quality) =>
          new Promise<Blob | null>((resolve) => {
            try {
              c.toBlob((b) => resolve(b), type, quality);
            } catch {
              resolve(null);
            }
          }),
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function tryEncode(surface: Surface, mime: OutputMime): Promise<Blob | null> {
  try {
    const quality = mime === 'image/jpeg' ? CLEAN_JPEG_QUALITY : undefined;
    const blob = await surface.encode(mime, quality);
    return blob && blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

/** Strip metadata by redrawing the photo on a canvas. Never throws. */
export async function cleanPhoto(file: File): Promise<CleanResult> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await decode(file);
    if (!bitmap) return { ok: false, error: ERR_DECODE };

    const surface = createSurface(bitmap.width, bitmap.height);
    const ctx = surface?.getContext() ?? null;
    if (!surface || !ctx) return { ok: false, error: ERR_SURFACE };
    ctx.drawImage(bitmap, 0, 0);

    let mime = outputMimeFor(file);
    let blob = await tryEncode(surface, mime);
    if (mime === 'image/webp' && (!blob || blob.type !== 'image/webp')) {
      mime = 'image/png';
      blob = await tryEncode(surface, mime);
    }
    if (!blob) return { ok: false, error: ERR_ENCODE };

    return { ok: true, blob, fileName: cleanFileName(file.name, MIME_EXT[mime]) };
  } catch {
    return { ok: false, error: ERR_ENCODE };
  } finally {
    try {
      bitmap?.close();
    } catch {
      // ignore close failures
    }
  }
}
