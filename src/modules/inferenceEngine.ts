// Covers R6: Home/Work/School Inference — pure GPS clustering and labelling
import type { GpsCluster, GpsData, Photo } from '../types';
import { CLUSTER_RADIUS_M, MIN_CLUSTER_PHOTOS } from '../types/constants';

const EARTH_RADIUS_M = 6371000;

export const EVENING_LABEL = 'Inference: you may spend a large part of your evenings here.';
export const WEEKDAY_LABEL = 'Inference: you may spend a large part of your weekday hours here.';
export const NEUTRAL_LABEL = 'Inference: you may visit this place often.';

const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance in metres between two GPS points. */
export function haversineMetres(a: GpsData, b: GpsData): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

interface Working {
  sumLat: number;
  sumLon: number;
  centroid: GpsData;
  photos: Photo[];
}

function isEvening(d: Date): boolean {
  const h = d.getHours();
  return h >= 20 || h <= 7;
}

function isWeekdayDaytime(d: Date): boolean {
  const h = d.getHours();
  const day = d.getDay();
  return day >= 1 && day <= 5 && h >= 8 && h <= 17;
}

function labelFor(photos: Photo[]): string {
  const stamps: Date[] = [];
  for (const p of photos) {
    const t = p.metadata?.timestamp;
    if (t) stamps.push(t);
  }
  const half = stamps.length / 2;
  if (stamps.filter(isEvening).length > half) return EVENING_LABEL;
  if (stamps.filter(isWeekdayDaytime).length > half) return WEEKDAY_LABEL;
  return NEUTRAL_LABEL;
}

/** Greedy single-pass centroid clustering of photos with GPS. */
export function cluster(photos: Photo[]): GpsCluster[] {
  const withGps = photos.filter((p) => p.metadata?.gps);
  if (withGps.length < MIN_CLUSTER_PHOTOS) return [];

  const groups: Working[] = [];
  for (const photo of withGps) {
    const gps = photo.metadata?.gps;
    if (!gps) continue;
    let target = groups.find((g) => haversineMetres(g.centroid, gps) <= CLUSTER_RADIUS_M);
    if (!target) {
      target = { sumLat: 0, sumLon: 0, centroid: gps, photos: [] };
      groups.push(target);
    }
    target.photos.push(photo);
    target.sumLat += gps.latitude;
    target.sumLon += gps.longitude;
    target.centroid = {
      latitude: target.sumLat / target.photos.length,
      longitude: target.sumLon / target.photos.length,
    };
  }

  return groups
    .filter((g) => g.photos.length >= MIN_CLUSTER_PHOTOS)
    .map((g) => ({
      centroid: g.centroid,
      photoIds: g.photos.map((p) => p.id),
      inferenceLabel: labelFor(g.photos),
    }));
}
