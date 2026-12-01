// Covers R6: Home/Work/School Inference
import { describe, it, expect } from 'vitest';
import { cluster, haversineMetres, EVENING_LABEL, WEEKDAY_LABEL, NEUTRAL_LABEL } from './inferenceEngine';
import { SAMPLE_METADATA } from '../assets/samples/sampleData';
import type { Photo } from '../types';

function mk(id: string, lat: number | null, lon: number, ts?: string): Photo {
  return {
    id,
    file: new File([], `${id}.jpg`),
    objectUrl: '',
    source: 'sample',
    metadata: {
      gps: lat === null ? undefined : { latitude: lat, longitude: lon },
      timestamp: ts ? new Date(ts) : undefined,
      c2paClaimPresent: false,
      rawXmpFields: {},
    },
    cleanStatus: 'idle',
  };
}

const BANNED = ['your home', 'you live at', 'your workplace', 'your school', 'this is your home', 'you live here'];

describe('haversineMetres', () => {
  it('is 0 for the same point', () => {
    const p = { latitude: 10, longitude: 20 };
    expect(haversineMetres(p, p)).toBe(0);
  });
  it('is ~111 km per degree of latitude', () => {
    const d = haversineMetres({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 });
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });
});

describe('cluster', () => {
  it('returns [] for fewer than 3 GPS photos', () => {
    expect(cluster([mk('a', 1, 1), mk('b', 1, 1)])).toEqual([]);
  });
  it('ignores photos without GPS and null metadata', () => {
    const none: Photo = { ...mk('n', null, 0), metadata: null };
    expect(cluster([mk('a', 1, 1), mk('b', 1, 1), mk('c', null, 0), none])).toEqual([]);
    expect(cluster([mk('a', 1, 1), mk('b', 1, 1), mk('c', 1, 1), mk('d', null, 0), none])[0].photoIds).toEqual(['a', 'b', 'c']);
  });
  it('groups 3 photos within 500 m', () => {
    const r = cluster([mk('a', 1, 1), mk('b', 1.001, 1), mk('c', 1, 1.001)]);
    expect(r).toHaveLength(1);
    expect(r[0].photoIds).toEqual(['a', 'b', 'c']);
    expect(r[0].centroid.latitude).toBeCloseTo(1.000333, 5);
  });
  it('separates points more than 500 m apart', () => {
    const r = cluster([
      mk('a', 1, 1), mk('b', 1, 1), mk('c', 1, 1),
      mk('d', 2, 2), mk('e', 2, 2), mk('f', 2, 2), mk('g', 3, 3),
    ]);
    expect(r).toHaveLength(2);
    expect(r[0].photoIds).toEqual(['a', 'b', 'c']);
    expect(r[1].photoIds).toEqual(['d', 'e', 'f']);
  });
  it('labels evening majority', () => {
    const r = cluster([
      mk('a', 1, 1, '2024-03-04T21:00:00'),
      mk('b', 1, 1, '2024-03-05T22:00:00'),
      mk('c', 1, 1, '2024-03-06T12:00:00'),
    ]);
    expect(r[0].inferenceLabel).toBe(EVENING_LABEL);
  });
  it('labels weekday majority', () => {
    const r = cluster([
      mk('a', 1, 1, '2024-03-04T09:00:00'),
      mk('b', 1, 1, '2024-03-05T12:00:00'),
      mk('c', 1, 1, '2024-03-06T21:00:00'),
    ]);
    expect(r[0].inferenceLabel).toBe(WEEKDAY_LABEL);
  });
  it('gives no evening/weekday label at exactly 50%', () => {
    const r = cluster([
      mk('a', 1, 1, '2024-03-04T21:00:00'),
      mk('b', 1, 1, '2024-03-05T22:00:00'),
      mk('c', 1, 1, '2024-03-06T12:00:00'),
      mk('d', 1, 1, '2024-03-09T12:00:00'),
    ]);
    expect(r[0].inferenceLabel).toBe(NEUTRAL_LABEL);
  });
  it('uses neutral label without timestamps and ignores weekend daytime', () => {
    expect(cluster([mk('a', 1, 1), mk('b', 1, 1), mk('c', 1, 1)])[0].inferenceLabel).toBe(NEUTRAL_LABEL);
    const w = cluster([
      mk('a', 1, 1, '2024-03-09T12:00:00'),
      mk('b', 1, 1, '2024-03-09T13:00:00'),
      mk('c', 1, 1, '2024-03-10T14:00:00'),
    ]);
    expect(w[0].inferenceLabel).toBe(NEUTRAL_LABEL);
  });
  it('all labels start with "Inference: " and avoid banned phrases', () => {
    for (const l of [EVENING_LABEL, WEEKDAY_LABEL, NEUTRAL_LABEL]) {
      expect(l.startsWith('Inference: ')).toBe(true);
      for (const b of BANNED) expect(l.toLowerCase()).not.toContain(b);
    }
  });
  it('sample data yields an evening and a weekday cluster', () => {
    const photos = SAMPLE_METADATA.map((s) => mk(s.fileName, s.latitude, s.longitude, s.timestamp));
    const labels = cluster(photos).map((c) => c.inferenceLabel);
    expect(labels).toContain(EVENING_LABEL);
    expect(labels).toContain(WEEKDAY_LABEL);
  });
});
