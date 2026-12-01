// Covers R7.1, R7.3, R7.4, R7.6: story template selection
import { describe, it, expect } from 'vitest';
import {
  TEMPLATES,
  selectTemplate,
  substitute,
  generateStory,
  formatCoordinates,
  FALLBACK_LOCATION,
  FALLBACK_DATE,
  FALLBACK_CAMERA,
  FALLBACK_INFERENCE,
  FALLBACK_UNKNOWN,
} from './storyEngine';
import { SAMPLE_METADATA } from '../assets/samples/sampleData';
import type { ExtractedMetadata, GpsCluster, Photo } from '../types';

const meta = (o: Partial<ExtractedMetadata>): ExtractedMetadata => ({
  c2paClaimPresent: false,
  rawXmpFields: {},
  ...o,
});

const photo = (id: string, m: ExtractedMetadata | null): Photo => ({
  id,
  file: new File([], `${id}.jpg`),
  objectUrl: '',
  source: 'user',
  metadata: m,
  cleanStatus: 'idle',
});

const cluster = (lat: number, lon: number): GpsCluster => ({
  centroid: { latitude: lat, longitude: lon },
  photoIds: [],
});

const gps = { latitude: 10, longitude: 20 };
const ts = new Date('2024-01-01T10:00:00');

describe('storyEngine templates', () => {
  it('has at least 8 templates with unique ids', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it('covers every required condition', () => {
    for (const c of [
      'gps_present',
      'gps_absent',
      'timestamps_present',
      'camera_model_present',
      'multiple_locations',
      'no_metadata',
    ] as const) {
      expect(TEMPLATES.some((t) => t.conditions.includes(c))).toBe(true);
    }
  });

  it('contains no banned phrases and uses 2-4 sentences', () => {
    const banned = ['your home', 'you live at', 'your workplace', 'your school'];
    for (const t of TEMPLATES) {
      const lower = t.template.toLowerCase();
      for (const b of banned) expect(lower).not.toContain(b);
      const sentences = t.template.split(/(?<=[.!?])\s+/).length;
      expect(sentences).toBeGreaterThanOrEqual(2);
      expect(sentences).toBeLessThanOrEqual(4);
    }
  });
});

describe('selectTemplate', () => {
  it('selects no_metadata for photos without metadata', () => {
    const t = selectTemplate([photo('a', null), photo('b', meta({}))], []);
    expect(t.id).toBe('no_metadata');
    expect(t.template).toContain('no trackable information');
  });

  it('falls back to no_metadata for an empty collection', () => {
    expect(selectTemplate([], []).id).toBe('no_metadata');
  });

  it('selects gps_absent template when only a camera is missing GPS but no other data', () => {
    expect(selectTemplate([photo('a', meta({ xmpCreatorTool: 'x' }))], []).id).toBe('no_gps');
  });

  it('picks the most specific template', () => {
    const full = meta({ gps, timestamp: ts, cameraModel: 'Pixel' });
    expect(selectTemplate([photo('a', full)], []).id).toBe('gps_time_camera');
    expect(
      selectTemplate([photo('a', full)], [cluster(1, 1), cluster(2, 2)]).id,
    ).toBe('gps_time_camera_multi');
  });

  it('detects multiple locations from distinct GPS points', () => {
    const photos = [
      photo('a', meta({ gps: { latitude: 10, longitude: 20 } })),
      photo('b', meta({ gps: { latitude: 11, longitude: 21 } })),
    ];
    expect(selectTemplate(photos, []).id).toBe('multi_gps');
  });

  it('breaks ties by lexicographic id', () => {
    // gps + camera only: gps_camera (2) vs. none tied; gps+time+camera absent
    const photos = [photo('a', meta({ gps, cameraModel: 'X' }))];
    expect(selectTemplate(photos, []).id).toBe('gps_camera');
    // timestamp only plus missing gps: time_basic(1) vs no_gps(1) tie -> "no_gps" < "time_basic"
    const t = selectTemplate([photo('a', meta({ timestamp: ts }))], []);
    expect(t.id).toBe('no_gps');
  });
});

// Covers R7.2: placeholder substitution
describe('substitute', () => {
  const full = meta({
    gps: { latitude: 41.8826, longitude: -87.6226 },
    timestamp: new Date(2024, 2, 4, 9, 12),
    cameraMake: 'Apple',
    cameraModel: 'Apple iPhone 13',
  });
  const label: GpsCluster = {
    centroid: { latitude: 41.88, longitude: -87.62 },
    photoIds: [],
    inferenceLabel: 'Inference: you may spend a large part of your evenings here.',
  };
  const placeholder = /\{\{[^}]+\}\}/;

  it('leaves no placeholders for any template with full metadata', () => {
    for (const t of TEMPLATES) {
      const r = substitute(t, [photo('a', full)], [label]);
      expect(r.text).not.toMatch(placeholder);
      expect(r.templateId).toBe(t.id);
    }
  });

  it('uses fallbacks with empty metadata', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: '{{location}}|{{date}}|{{camera}}|{{inference}}' };
    const r = substitute(t, [photo('a', null)], []);
    expect(r.text).toBe(
      [FALLBACK_LOCATION, FALLBACK_DATE, FALLBACK_CAMERA, FALLBACK_INFERENCE].join('|'),
    );
    for (const tpl of TEMPLATES) {
      expect(substitute(tpl, [], []).text).not.toMatch(placeholder);
    }
  });

  it('formats full values, dedupes camera make and keeps the inference label', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: '{{location}}|{{date}}|{{camera}}|{{inference}}' };
    const r = substitute(t, [photo('a', full)], [label]);
    expect(r.text).toBe(
      `41.88°N, 87.62°W|Monday, March 4, 2024 at 9:12 AM|Apple iPhone 13|${label.inferenceLabel}`,
    );
  });

  it('uses the injected place name for {{location}} and falls back to coordinates', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: 'near {{location}}' };
    const found = () => ({ name: 'Chicago', country: 'United States', distanceKm: 1 });
    expect(substitute(t, [photo('a', full)], [], found).text).toBe('near Chicago, United States');
    expect(substitute(t, [photo('a', full)], [], () => undefined).text).toBe('near 41.88°N, 87.62°W');
  });

  it('prefixes make when model lacks it and picks the most frequent camera', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: '{{camera}}' };
    const a = photo('a', meta({ cameraMake: 'Canon', cameraModel: 'EOS R6' }));
    const b = photo('b', meta({ cameraMake: 'Sony', cameraModel: 'A7' }));
    const c = photo('c', meta({ cameraMake: 'Sony', cameraModel: 'A7' }));
    expect(substitute(t, [a, b, c], []).text).toBe('Sony A7');
    expect(substitute(t, [a], []).text).toBe('Canon EOS R6');
  });

  it('formats coordinates with hemispheres', () => {
    expect(formatCoordinates(41.8826, -87.6226)).toBe('41.88°N, 87.62°W');
    expect(formatCoordinates(-33.8651, 151.2099)).toBe('33.87°S, 151.21°E');
  });

  it('uses the earliest timestamp and PM formatting', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: '{{date}}' };
    const late = photo('a', meta({ timestamp: new Date(2024, 2, 5, 15, 5) }));
    const early = photo('b', meta({ timestamp: new Date(2024, 2, 4, 0, 30) }));
    expect(substitute(t, [late, early], []).text).toBe('Monday, March 4, 2024 at 12:30 AM');
  });

  it('replaces unknown placeholders with the generic fallback', () => {
    const t = { id: 'x', conditions: [], requiredFields: [], template: 'See {{mystery}} and {{broken' };
    const r = substitute(t, [], []);
    expect(r.text).not.toMatch(placeholder);
    expect(r.text).toContain(FALLBACK_UNKNOWN);
  });

  it('produces no banned phrases for sample-based photos', () => {
    const photos = SAMPLE_METADATA.map((s, i) =>
      photo(`s${i}`, meta({
        gps: { latitude: s.latitude, longitude: s.longitude },
        timestamp: new Date(s.timestamp),
        cameraMake: s.make,
        cameraModel: s.model,
      })),
    );
    const clusters = [{ ...label }, cluster(1, 1)];
    const banned = ['your home', 'you live at', 'your workplace', 'your school'];
    for (const t of TEMPLATES) {
      const text = substitute(t, photos, clusters).text.toLowerCase();
      for (const b of banned) expect(text).not.toContain(b);
    }
    const story = generateStory(photos, clusters);
    expect(story.text).not.toMatch(placeholder);
    expect(story.text).toContain('Inference:');
  });
});

describe('storyEngine geocoded location (R16)', () => {
  const tpl = TEMPLATES.find((t) => t.id === 'gps_basic');
  const withGeocode = (g: Photo['geocode']): Photo => ({
    ...photo('g', meta({ gps })),
    geocode: g,
  });
  const offline = () => ({ name: 'Chicago', country: 'United States', distanceKm: 3 });

  it('prefers a successful geocode label over the offline place', () => {
    if (!tpl) throw new Error('template missing');
    const s = substitute(tpl, [withGeocode({ status: 'success', label: 'Millennium Park' })], [], offline);
    expect(s.text).toContain('Millennium Park');
    expect(s.text).not.toContain('Chicago');
  });

  it('falls back to the offline place when the geocode failed or is loading', () => {
    if (!tpl) throw new Error('template missing');
    for (const g of [{ status: 'error' as const }, { status: 'loading' as const }]) {
      expect(substitute(tpl, [withGeocode(g)], [], offline).text).toContain('Chicago, United States');
    }
  });
});
