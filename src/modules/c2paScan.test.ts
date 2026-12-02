// Covers R12.1: C2PA manifest detection
import { describe, it, expect } from 'vitest';
import { detectC2pa, readPngTextFields } from './c2paScan';

const enc = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));
const u32be = (n: number): number[] => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u32le = (n: number): number[] => u32be(n).reverse();

function jpeg(withC2pa: boolean): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x04, 0x00, 0x00];
  const label = withC2pa ? 'c2pa' : 'abcd';
  const payload = [...enc('JP'), 0, 1, 0, 0, 0, 1, ...u32be(30), ...enc('jumb'), ...u32be(22), ...enc('jumd'), ...enc(label), 0];
  const app11 = [0xff, 0xeb, (payload.length + 2) >> 8, (payload.length + 2) & 255, ...payload];
  return new Uint8Array([0xff, 0xd8, ...app0, ...app11, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);
}

function chunk(type: string, data: number[]): number[] {
  return [...u32be(data.length), ...enc(type), ...data, 0, 0, 0, 0];
}
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe('detectC2pa', () => {
  it('finds a JUMBF c2pa box in a JPEG APP11 segment', () => {
    expect(detectC2pa(jpeg(true))).toEqual({ present: true, source: 'jpeg-app11' });
  });

  it('reports absent for a JPEG without a c2pa box', () => {
    expect(detectC2pa(jpeg(false))).toEqual({ present: false });
  });

  it('does not throw on truncated or malformed input', () => {
    const full = jpeg(true);
    for (let n = 0; n < full.length; n++) {
      expect(() => detectC2pa(full.slice(0, n))).not.toThrow();
      if (n < 20) expect(detectC2pa(full.slice(0, n)).present).toBe(false);
    }
    expect(detectC2pa(new Uint8Array([0xff, 0xd8, 0xff, 0xeb, 0xff, 0xff]))).toEqual({ present: false });
    expect(detectC2pa(new Uint8Array([1, 2, 3]))).toEqual({ present: false });
  });

  it('finds a caBX chunk in a PNG', () => {
    const png = new Uint8Array([...PNG_SIG, ...chunk('IHDR', new Array(13).fill(0)), ...chunk('caBX', [1, 2, 3]), ...chunk('IEND', [])]);
    expect(detectC2pa(png)).toEqual({ present: true, source: 'png-cabx' });
  });

  it('finds a C2PA chunk in a WebP', () => {
    const c2pa = [...enc('C2PA'), ...u32le(2), 1, 2];
    const body = [...enc('WEBP'), ...c2pa];
    const webp = new Uint8Array([...enc('RIFF'), ...u32le(body.length), ...body]);
    expect(detectC2pa(webp)).toEqual({ present: true, source: 'webp-c2pa' });
  });
});

describe('readPngTextFields', () => {
  it('extracts tEXt parameters and truncates long values', () => {
    const text = [...enc('parameters'), 0, ...enc('a'.repeat(500))];
    const other = [...enc('Comment'), 0, ...enc('hi')];
    const png = new Uint8Array([...PNG_SIG, ...chunk('tEXt', text), ...chunk('tEXt', other), ...chunk('IEND', [])]);
    const out = readPngTextFields(png);
    expect(out['parameters']).toHaveLength(200);
    expect(out['Comment']).toBeUndefined();
  });

  it('extracts uncompressed iTXt chunks', () => {
    const data = [...enc('prompt'), 0, 0, 0, 0, 0, ...enc('a cat')];
    const png = new Uint8Array([...PNG_SIG, ...chunk('iTXt', data), ...chunk('IEND', [])]);
    expect(readPngTextFields(png)).toEqual({ prompt: 'a cat' });
  });

  it('returns {} for non-PNG input', () => {
    expect(readPngTextFields(jpeg(false))).toEqual({});
  });
});
