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

describe('extractMetadata', () => {
  beforeEach(() => {
    parse.mockReset();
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
