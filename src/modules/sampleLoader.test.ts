// Covers R3: Sample Photos Mode
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadSamplePhotos } from './sampleLoader';
import { SAMPLE_METADATA, DEMO_INFERENCE } from '../assets/samples/sampleData';

function okResponse(): Response {
  return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { status: 200 });
}

describe('loadSamplePhotos', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:sample') }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns ten sample-source photos built from fetched assets', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    const photos = await loadSamplePhotos();
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(photos).toHaveLength(10);
    expect(photos.every((p) => p.source === 'sample' && p.metadata === null)).toBe(true);
    expect(photos[0].file.name).toBe('sample_01.jpg');
    expect(photos[9].file.name).toBe('sample_10.jpg');
    expect(new Set(photos.map((p) => p.id)).size).toBe(10);
  });

  it('throws when a fetch responds with an error status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })));
    await expect(loadSamplePhotos()).rejects.toThrow(/sample_/);
  });

  it('throws when a fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await expect(loadSamplePhotos()).rejects.toThrow('offline');
  });
});

describe('SAMPLE_METADATA', () => {
  it('has ten records within valid ranges', () => {
    expect(SAMPLE_METADATA).toHaveLength(10);
    const now = Date.now();
    for (const r of SAMPLE_METADATA) {
      expect(r.latitude).toBeGreaterThanOrEqual(-90);
      expect(r.latitude).toBeLessThanOrEqual(90);
      expect(r.longitude).toBeGreaterThanOrEqual(-180);
      expect(r.longitude).toBeLessThanOrEqual(180);
      const t = new Date(r.timestamp).getTime();
      expect(t).toBeGreaterThanOrEqual(new Date('2000-01-01T00:00:00').getTime());
      expect(t).toBeLessThanOrEqual(now);
      expect(r.make.length).toBeGreaterThan(0);
      expect(r.model.length).toBeGreaterThan(0);
      expect(r.bearing).toBeGreaterThanOrEqual(0);
      expect(r.bearing).toBeLessThanOrEqual(359);
    }
  });

  it('labels the demo inference as an inference', () => {
    expect(DEMO_INFERENCE.startsWith('Inference: ')).toBe(true);
  });
});
