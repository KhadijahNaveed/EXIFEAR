// Covers R7.2, R5.3: offline place names
import { beforeAll, describe, expect, it } from 'vitest';

import { SAMPLE_METADATA } from '../assets/samples/sampleData';
import { PLACE_MAX_DISTANCE_KM } from '../types/constants';
import { formatPlace, loadPlaces, nearestPlace, placesLoaded, setPlacesForTest } from './placeNames';

const at = (i: number) => ({
  latitude: SAMPLE_METADATA[i].latitude,
  longitude: SAMPLE_METADATA[i].longitude,
});

describe('placeNames', () => {
  it('returns undefined before the dataset has loaded', () => {
    setPlacesForTest(null);
    expect(placesLoaded()).toBe(false);
    expect(nearestPlace(at(0))).toBeUndefined();
  });

  describe('with the bundled dataset', () => {
    beforeAll(async () => {
      await loadPlaces();
    });

    it('resolves the sample coordinates', () => {
      expect(nearestPlace(at(0))?.name).toMatch(/Chicago/);
      expect(nearestPlace(at(4))?.name).toMatch(/New York|Brooklyn/);
      expect(nearestPlace(at(8))?.name).toMatch(/San Francisco/);
      expect(nearestPlace(at(9))?.name).toMatch(/Tokyo|Shibuya|Setagaya|Nakano|Suginami/);
      expect(nearestPlace(at(0))?.country).toBe('United States');
      expect(formatPlace({ name: 'Chicago', country: 'United States', distanceKm: 1 })).toBe(
        'near Chicago, United States',
      );
    });

    it('returns undefined in the middle of the ocean', () => {
      expect(nearestPlace({ latitude: 0, longitude: -140 })).toBeUndefined();
    });
  });

  it('respects the distance limit and wraps across the antimeridian', () => {
    setPlacesForTest([['Testville', 'Nowhere', 10, 179.9]]);
    expect(nearestPlace({ latitude: 10, longitude: 179.9 })?.distanceKm).toBeCloseTo(0, 3);
    // ~33 km east across the antimeridian: inside the limit.
    expect(nearestPlace({ latitude: 10, longitude: -179.8 })?.name).toBe('Testville');
    // ~0.6 degrees of latitude is ~67 km: outside the limit.
    expect(PLACE_MAX_DISTANCE_KM).toBe(50);
    expect(nearestPlace({ latitude: 10.6, longitude: 179.9 })).toBeUndefined();
  });
});
