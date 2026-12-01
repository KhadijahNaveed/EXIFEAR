// Offline place-name lookup over a bundled city list (pure; no network). R7.2, R5.3
import type { GpsData, PlaceInfo } from '../types';
import { PLACE_MAX_DISTANCE_KM } from '../types/constants';

type CityRow = readonly [name: string, country: string, lat: number, lng: number];

const EARTH_RADIUS_KM = 6371;
const toRad = (d: number): number => (d * Math.PI) / 180;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const cellKey = (latCell: number, lngCell: number): string => `${latCell},${lngCell}`;

let index: Map<string, CityRow[]> | null = null;
let loading: Promise<void> | null = null;

function buildIndex(rows: readonly CityRow[]): Map<string, CityRow[]> {
  const map = new Map<string, CityRow[]>();
  for (const row of rows) {
    const key = cellKey(Math.floor(row[2]), Math.floor(row[3]));
    const bucket = map.get(key);
    if (bucket) bucket.push(row);
    else map.set(key, [row]);
  }
  return map;
}

/** Loads the bundled city list on demand (separate chunk). Never rejects. */
export function loadPlaces(): Promise<void> {
  if (index) return Promise.resolve();
  if (!loading) {
    loading = import('../assets/places/cities.json')
      .then((mod) => {
        index = buildIndex(mod.default as unknown as CityRow[]);
      })
      .catch(() => {
        loading = null; // allow a retry; places simply stay unavailable
      });
  }
  return loading;
}

/** Test helper: install an index from rows without loading the JSON. */
export function setPlacesForTest(rows: readonly CityRow[] | null): void {
  index = rows ? buildIndex(rows) : null;
}

export function placesLoaded(): boolean {
  return index !== null;
}

/** Nearest bundled city within PLACE_MAX_DISTANCE_KM, or undefined (also before loading). */
export function nearestPlace(gps: GpsData): PlaceInfo | undefined {
  if (!index) return undefined;
  const { latitude, longitude } = gps;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;

  const latCell = Math.floor(latitude);
  const lngCell = Math.floor(longitude);
  // 50 km spans < 1 cell in latitude; in longitude it widens toward the poles.
  const cosLat = Math.max(0.05, Math.cos(toRad(latitude)));
  const lngSpan = Math.min(180, Math.ceil(PLACE_MAX_DISTANCE_KM / (111 * cosLat)));

  let best: PlaceInfo | undefined;
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -lngSpan; dLng <= lngSpan; dLng++) {
      const lngKey = ((((lngCell + dLng + 180) % 360) + 360) % 360) - 180;
      const bucket = index.get(cellKey(latCell + dLat, lngKey));
      if (!bucket) continue;
      for (const [name, country, lat, lng] of bucket) {
        const d = haversineKm(latitude, longitude, lat, lng);
        if (d <= PLACE_MAX_DISTANCE_KM && (!best || d < best.distanceKm)) {
          best = { name, country, distanceKm: d };
        }
      }
    }
  }
  return best;
}

/** "near Chicago, United States" */
export function formatPlace(place: PlaceInfo): string {
  return `near ${place.name}, ${place.country}`;
}
