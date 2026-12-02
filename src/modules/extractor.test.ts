// Covers R4.1, R4.2, R4.6, R4.7: extractor normalisation and error handling
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('exifr', () => ({ default: { parse: vi.fn() } }));

import exifr from 'exifr';
import { extractMetadata, normalizeMetadata, PARSE_OPTIONS } from './extractor';

const parse = vi.mocked(exifr.parse);

describe('normalizeMetadata', () => {
  it('maps segmented output to ExtractedMetadata', () => {
    const date = new Date('2024-05-01T10:00:00Z');
    const m = normalizeMetadata({
      gps: { latitude: 10.5, longitude: -20.25, GPSImgDirection: 90.7 },
      exif: { DateTimeOriginal: date },
      ifd0: { Make: 'Acme', Model: 'Cam 1' },
    });
    expect(m.gps).toEqual({ latitude: 10.5, longitude: -20.25 });
    expect(m.timestamp).toEqual(date);
    expect(m.cameraMake).toBe('Acme');
    expect(m.cameraModel).toBe('Cam 1');
    expect(m.gpsBearing).toBe(90);
  });

  it('leaves absent fields undefined', () => {
    const m = normalizeMetadata(undefined);
    expect(m.gps).toBeUndefined();
    expect(m.timestamp).toBeUndefined();
    expect(m.cameraMake).toBeUndefined();
    expect(m.cameraModel).toBeUndefined();
    expect(m.gpsBearing).toBeUndefined();
    expect(m.rawXmpFields).toEqual({});
  });

  it('rejects out-of-range or partial GPS', () => {
    expect(normalizeMetadata({ gps: { latitude: 91, longitude: 0 } }).gps).toBeUndefined();
    expect(normalizeMetadata({ gps: { latitude: 5 } }).gps).toBeUndefined();
  });
});

describe('normalizeMetadata XMP (exifr groups XMP by namespace)', () => {
  it('flattens namespaces to prefix:Name and fills typed fields', () => {
    const m = normalizeMetadata({
      xmp: { CreatorTool: 'Midjourney' },
      photoshop: { History: 'Generative Fill' },
      Iptc4xmpExt: { DigitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' },
      dc: { description: { lang: 'x-default', value: 'Made with DALL-E' } },
    });
    expect(m.xmpCreatorTool).toBe('Midjourney');
    expect(m.photoshopHistory).toBe('Generative Fill');
    expect(m.xmpDcDescription).toBe('Made with DALL-E');
    expect(m.digitalSourceType).toContain('trainedAlgorithmicMedia');
    expect(Object.keys(m.rawXmpFields).sort()).toEqual([
      'Iptc4xmpExt:DigitalSourceType', 'dc:description', 'photoshop:History', 'xmp:CreatorTool',
    ]);
  });
});

describe('extractMetadata', () => {
  beforeEach(() => {
    parse.mockReset();
  });

  it('sets c2paClaimPresent from the file bytes', async () => {
    parse.mockResolvedValue({});
    const enc = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));
    const payload = [...enc('JP'), 0, 1, 0, 0, 0, 1, 0, 0, 0, 30, ...enc('jumb'), 0, 0, 0, 22, ...enc('jumd'), ...enc('c2pa'), 0];
    const len = payload.length + 2;
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xeb, len >> 8, len & 255, ...payload, 0xff, 0xd9]);
    const res = await extractMetadata(new File([bytes], 'a.jpg'));
    expect(res.metadata?.c2paClaimPresent).toBe(true);
    const plain = await extractMetadata(new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'b.jpg'));
    expect(plain.metadata?.c2paClaimPresent).toBe(false);
  });

  it('passes the allowlist options to exifr.parse', async () => {
    parse.mockResolvedValue({});
    const file = new File(['x'], 'a.jpg');
    await extractMetadata(file);
    expect(parse).toHaveBeenCalledWith(file, PARSE_OPTIONS);
  });

  it('returns extractionError and warns (not errors) when exifr throws', async () => {
    parse.mockRejectedValue(new Error('corrupt'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await extractMetadata(new File(['x'], 'a.jpg'));
    expect(res.metadata).toBeNull();
    expect(res.extractionError).toContain('corrupt');
    expect(warn).toHaveBeenCalled();
    expect(err).not.toHaveBeenCalled();
    warn.mockRestore();
    err.mockRestore();
  });
});
