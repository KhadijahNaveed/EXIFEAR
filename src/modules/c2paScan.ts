// Covers R12.1: local byte scan for C2PA manifests and PNG text chunks (pure, no network)

export type C2paSource = 'jpeg-app11' | 'png-cabx' | 'webp-c2pa';

export interface C2paDetection {
  present: boolean;
  source?: C2paSource;
}

/** Longest value kept for a PNG text field. */
export const PNG_TEXT_MAX_CHARS = 200;
/** PNG text keys that image generators use. */
export const PNG_AI_TEXT_KEYS = ['parameters', 'prompt', 'workflow'];

const NOT_PRESENT: C2paDetection = { present: false };

function toBytes(buffer: ArrayBuffer | Uint8Array): Uint8Array {
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
}

function ascii(b: Uint8Array, start: number, len: number): string {
  if (start < 0 || start + len > b.length) return '';
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(b[start + i]);
  return s;
}

function u32be(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function u32le(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function isPng(b: Uint8Array): boolean {
  return b.length >= 8 && PNG_SIGNATURE.every((v, i) => b[i] === v);
}

function isJpeg(b: Uint8Array): boolean {
  return b.length >= 4 && b[0] === 0xff && b[1] === 0xd8;
}

function isWebp(b: Uint8Array): boolean {
  return b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP';
}

function scanJpeg(b: Uint8Array): C2paDetection {
  let pos = 2;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) return NOT_PRESENT;
    const marker = b[pos + 1];
    if (marker === 0xff) {
      pos += 1; // fill byte
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return NOT_PRESENT; // SOS / EOI
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      pos += 2; // standalone markers
      continue;
    }
    const len = (b[pos + 2] << 8) | b[pos + 3];
    if (len < 2) return NOT_PRESENT;
    const start = pos + 4;
    const end = Math.min(pos + 2 + len, b.length);
    if (marker === 0xeb && end - start >= 16) {
      // APP11: 'JP' CI(2) En(2) Z(4), then a JUMBF superbox: LBox TBox('jumb') jumd box ...
      const head = ascii(b, start, Math.min(end - start, 96));
      if (head.slice(0, 2) === 'JP' && head.slice(12, 16) === 'jumb' && head.includes('c2pa')) {
        return { present: true, source: 'jpeg-app11' };
      }
    }
    pos += 2 + len;
  }
  return NOT_PRESENT;
}

function scanPngChunks(b: Uint8Array, onChunk: (type: string, start: number, len: number) => boolean): void {
  let pos = 8;
  while (pos + 12 <= b.length) {
    const len = u32be(b, pos);
    const type = ascii(b, pos + 4, 4);
    const start = pos + 8;
    if (start + len > b.length) {
      onChunk(type, start, Math.max(0, b.length - start));
      return;
    }
    if (onChunk(type, start, len)) return;
    pos = start + len + 4; // data + CRC
  }
}

function scanPng(b: Uint8Array): C2paDetection {
  let found = false;
  scanPngChunks(b, (type) => {
    if (type === 'caBX') found = true;
    return found || type === 'IEND';
  });
  return found ? { present: true, source: 'png-cabx' } : NOT_PRESENT;
}

function scanWebp(b: Uint8Array): C2paDetection {
  const riffEnd = Math.min(b.length, u32le(b, 4) + 8);
  let pos = 12;
  while (pos + 8 <= riffEnd) {
    const type = ascii(b, pos, 4);
    const len = u32le(b, pos + 4);
    if (type === 'C2PA') return { present: true, source: 'webp-c2pa' };
    pos += 8 + len + (len & 1);
  }
  return NOT_PRESENT;
}

/** Detects an embedded C2PA (JUMBF) manifest. Never throws; malformed input gives `present: false`. */
export function detectC2pa(buffer: ArrayBuffer | Uint8Array): C2paDetection {
  try {
    const b = toBytes(buffer);
    if (isJpeg(b)) return scanJpeg(b);
    if (isPng(b)) return scanPng(b);
    if (isWebp(b)) return scanWebp(b);
    return NOT_PRESENT;
  } catch {
    return NOT_PRESENT;
  }
}

function decodeText(b: Uint8Array, start: number, end: number, utf8: boolean): string {
  const slice = b.subarray(start, Math.min(end, start + PNG_TEXT_MAX_CHARS * 4));
  const text = new TextDecoder(utf8 ? 'utf-8' : 'latin1').decode(slice);
  return text.slice(0, PNG_TEXT_MAX_CHARS);
}

function indexOfZero(b: Uint8Array, from: number, end: number): number {
  for (let i = from; i < end; i++) if (b[i] === 0) return i;
  return -1;
}

/**
 * Reads PNG tEXt and uncompressed iTXt chunks whose keyword is one of `keys`.
 * Values are truncated to PNG_TEXT_MAX_CHARS. Returns {} for non-PNG or malformed input.
 */
export function readPngTextFields(
  buffer: ArrayBuffer | Uint8Array,
  keys: string[] = PNG_AI_TEXT_KEYS,
): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const b = toBytes(buffer);
    if (!isPng(b)) return out;
    scanPngChunks(b, (type, start, len) => {
      const end = start + len;
      if (type === 'tEXt') {
        const z = indexOfZero(b, start, end);
        if (z < 0) return false;
        const key = ascii(b, start, z - start);
        if (keys.includes(key) && !(key in out)) out[key] = decodeText(b, z + 1, end, false);
      } else if (type === 'iTXt') {
        const z = indexOfZero(b, start, end);
        if (z < 0 || z + 3 > end) return false;
        const key = ascii(b, start, z - start);
        const compressed = b[z + 1] === 1;
        if (!keys.includes(key) || compressed || key in out) return false;
        const z2 = indexOfZero(b, z + 3, end); // language tag
        const z3 = z2 < 0 ? -1 : indexOfZero(b, z2 + 1, end); // translated keyword
        if (z3 < 0) return false;
        out[key] = decodeText(b, z3 + 1, end, true);
      }
      return type === 'IEND';
    });
  } catch {
    return {};
  }
  return out;
}
