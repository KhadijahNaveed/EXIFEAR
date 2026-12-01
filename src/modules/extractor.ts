// Covers R4.1, R4.2, R4.6, R4.7 — EXIF/XMP extraction and normalisation

import exifr from 'exifr';
import type { ExtractedMetadata, GpsData } from '../types/index';

/** Explicit allowlist passed to exifr.parse (design.md §Key Algorithms 1). */
export const PARSE_OPTIONS = {
  gps: true,
  tiff: true,
  xmp: true,
  icc: false,
  iptc: false,
  jfif: false,
  translateKeys: true,
  translateValues: true,
  reviveValues: true,
  sanitize: true,
  mergeOutput: false,
};

export interface ExtractionResult {
  metadata: ExtractedMetadata | null;
  extractionError?: string;
}

type RawRecord = Record<string, unknown>;

function isRecord(v: unknown): v is RawRecord {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date);
}

function finiteNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function nonEmptyString(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t.length > 0 ? t : undefined;
}

/** Looks up `key` in each given block (in order), returning the first defined value. */
function pick(blocks: RawRecord[], key: string): unknown {
  for (const b of blocks) {
    if (b[key] !== undefined && b[key] !== null) return b[key];
  }
  return undefined;
}

function toDate(v: unknown): Date | undefined {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? undefined : v;
  if (typeof v === 'string') {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}

function toGps(blocks: RawRecord[]): GpsData | undefined {
  const latitude = finiteNumber(pick(blocks, 'latitude'));
  const longitude = finiteNumber(pick(blocks, 'longitude'));
  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return undefined;
  }
  const altitude = finiteNumber(pick(blocks, 'GPSAltitude'));
  return altitude === undefined ? { latitude, longitude } : { latitude, longitude, altitude };
}

function toBearing(v: unknown): number | undefined {
  const n = finiteNumber(v);
  if (n === undefined) return undefined;
  const normalised = ((n % 360) + 360) % 360;
  return Math.floor(normalised);
}

function xmpText(v: unknown): string | undefined {
  const s = nonEmptyString(v);
  if (s !== undefined) return s;
  if (Array.isArray(v)) {
    const parts = v.map(nonEmptyString).filter((x): x is string => x !== undefined);
    return parts.length > 0 ? parts.join(', ') : undefined;
  }
  if (isRecord(v)) {
    // Language alternatives, e.g. { lang: 'x-default', value: '...' }
    return nonEmptyString(v['value']);
  }
  return undefined;
}

/**
 * Normalises raw exifr output (segmented or flat) to ExtractedMetadata.
 * Absent fields are left undefined; nothing is fabricated.
 */
export function normalizeMetadata(raw: unknown): ExtractedMetadata {
  const root: RawRecord = isRecord(raw) ? raw : {};
  const segmentNames = ['gps', 'exif', 'ifd0', 'tiff', 'image'];
  const segments = segmentNames.map((n) => root[n]).filter(isRecord);
  const blocks: RawRecord[] = [...segments, root];
  const xmp: RawRecord = isRecord(root['xmp']) ? root['xmp'] : {};

  const metadata: ExtractedMetadata = {
    c2paClaimPresent: false,
    rawXmpFields: { ...xmp },
  };

  const gps = toGps(blocks);
  if (gps) metadata.gps = gps;

  const timestamp = toDate(pick(blocks, 'DateTimeOriginal'));
  if (timestamp) metadata.timestamp = timestamp;

  const make = nonEmptyString(pick(blocks, 'Make'));
  if (make !== undefined) metadata.cameraMake = make;
  const model = nonEmptyString(pick(blocks, 'Model'));
  if (model !== undefined) metadata.cameraModel = model;

  const bearing = toBearing(pick(blocks, 'GPSImgDirection'));
  if (bearing !== undefined) metadata.gpsBearing = bearing;

  const creatorTool = xmpText(xmp['CreatorTool']);
  if (creatorTool !== undefined) metadata.xmpCreatorTool = creatorTool;
  const description = xmpText(xmp['description']);
  if (description !== undefined) metadata.xmpDcDescription = description;
  const history = xmpText(xmp['History']);
  if (history !== undefined) metadata.photoshopHistory = history;

  return metadata;
}

/**
 * Extracts metadata from a file. Never throws: on failure it logs a
 * console.warn (no sensitive data) and returns an extractionError message.
 */
export async function extractMetadata(file: File | Blob): Promise<ExtractionResult> {
  try {
    const raw: unknown = await exifr.parse(file, PARSE_OPTIONS);
    return { metadata: normalizeMetadata(raw) };
  } catch (err: unknown) {
    console.warn('Metadata extraction failed; continuing without metadata.');
    const reason = err instanceof Error && err.message ? err.message : 'unknown error';
    return {
      metadata: null,
      extractionError: `Could not read metadata: ${reason}`,
    };
  }
}
