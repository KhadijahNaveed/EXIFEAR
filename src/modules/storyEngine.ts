// Pure story template definitions and selection (no I/O, no React)
import type {
  ExtractedMetadata,
  GpsCluster,
  GpsData,
  Photo,
  PlaceInfo,
  StoryResult,
  StoryTemplate,
  TemplateCondition,
} from '../types';

export const TEMPLATES: StoryTemplate[] = [
  {
    id: 'camera_basic',
    conditions: ['camera_model_present'],
    template:
      'I cannot see where you were, but I know your device. It was {{camera}}. ' +
      'Every photo it takes carries a signature, and I can read it.',
    requiredFields: ['camera'],
  },
  {
    id: 'gps_basic',
    conditions: ['gps_present'],
    template:
      'I have been watching from the shadows of your photos. ' +
      'You may have stood near {{location}}, and the coordinates were left behind for me. ' +
      '{{inference}} I am already piecing it together.',
    requiredFields: ['location', 'inference'],
  },
  {
    id: 'gps_camera',
    conditions: ['gps_present', 'camera_model_present'],
    template:
      'Your {{camera}} whispered a secret to me. It tells me you may have been near {{location}}. ' +
      'The device and the place now belong to the same story. {{inference}}',
    requiredFields: ['camera', 'location', 'inference'],
  },
  {
    id: 'gps_time',
    conditions: ['gps_present', 'timestamps_present'],
    template:
      'On {{date}}, you may have been near {{location}}. ' +
      'The place and the hour were written into your photo for anyone to read. ' +
      '{{inference}}',
    requiredFields: ['date', 'location', 'inference'],
  },
  {
    id: 'gps_time_camera',
    conditions: ['gps_present', 'timestamps_present', 'camera_model_present'],
    template:
      'On {{date}}, your {{camera}} showed me where you may have been: near {{location}}. ' +
      'Place, time and device, all in one file. ' +
      '{{inference}} I did not even have to try.',
    requiredFields: ['date', 'camera', 'location', 'inference'],
  },
  {
    id: 'gps_time_camera_multi',
    conditions: [
      'gps_present',
      'timestamps_present',
      'camera_model_present',
      'multiple_locations',
    ],
    template:
      'I have followed your {{camera}} from place to place. ' +
      'It began on {{date}}, near {{location}}, and it did not stay there. ' +
      'Your photos draw a trail, and I can read the pattern. {{inference}}',
    requiredFields: ['date', 'camera', 'location', 'inference'],
  },
  {
    id: 'multi_gps',
    conditions: ['gps_present', 'multiple_locations'],
    template:
      'You do not stay in one place, and I noticed. ' +
      'Your photos place you in more than one location, starting near {{location}}. ' +
      '{{inference}}',
    requiredFields: ['location', 'inference'],
  },
  {
    id: 'no_gps',
    conditions: ['gps_absent'],
    template:
      'These photos did not tell me where you were, and I am still listening. ' +
      'Other hidden details may be waiting inside them for me to find.',
    requiredFields: [],
  },
  {
    id: 'no_metadata',
    conditions: ['no_metadata', 'gps_absent'],
    template:
      'I looked and found nothing. These photos carry no trackable information: ' +
      'no place, no time, no device. ' +
      'For now, I cannot follow you through them.',
    requiredFields: [],
  },
  {
    id: 'time_basic',
    conditions: ['timestamps_present'],
    template:
      'Your photo remembers the moment, {{date}}. ' +
      'Time stamps like this let me learn when you tend to be out and about.',
    requiredFields: ['date'],
  },
  {
    id: 'time_camera',
    conditions: ['timestamps_present', 'camera_model_present'],
    template:
      'On {{date}}, your {{camera}} marked the exact moment. ' +
      'I do not know where you were, but I know when and with what.',
    requiredFields: ['date', 'camera'],
  },
];

const hasAnyMetadata = (m: ExtractedMetadata | null): boolean =>
  m !== null &&
  (m.gps !== undefined ||
    m.timestamp !== undefined ||
    m.cameraMake !== undefined ||
    m.cameraModel !== undefined ||
    m.gpsBearing !== undefined ||
    m.xmpCreatorTool !== undefined ||
    m.xmpDcDescription !== undefined ||
    m.photoshopHistory !== undefined);

/** True when GPS points fall in 2+ distinct areas (rounded to 2 decimals, ~1 km). */
const hasDistinctGpsAreas = (photos: Photo[]): boolean => {
  const cells = new Set<string>();
  for (const p of photos) {
    const g = p.metadata?.gps;
    if (g) cells.add(`${g.latitude.toFixed(2)},${g.longitude.toFixed(2)}`);
  }
  return cells.size >= 2;
};

export function buildConditionSet(
  photos: Photo[],
  clusters: GpsCluster[],
): Set<TemplateCondition> {
  const set = new Set<TemplateCondition>();
  if (photos.some((p) => p.metadata?.gps !== undefined)) set.add('gps_present');
  if (photos.some((p) => p.metadata?.gps === undefined)) set.add('gps_absent');
  if (photos.some((p) => p.metadata?.timestamp !== undefined)) set.add('timestamps_present');
  if (photos.some((p) => Boolean(p.metadata?.cameraModel))) set.add('camera_model_present');
  if (clusters.length >= 2 || hasDistinctGpsAreas(photos)) set.add('multiple_locations');
  if (!photos.some((p) => hasAnyMetadata(p.metadata))) set.add('no_metadata');
  return set;
}

export function selectTemplate(photos: Photo[], clusters: GpsCluster[]): StoryTemplate {
  const conditions = buildConditionSet(photos, clusters);
  let best: StoryTemplate | null = null;
  let bestScore = -Infinity;
  for (const t of TEMPLATES) {
    if (!t.conditions.every((c) => conditions.has(c))) continue;
    const score = t.conditions.length;
    if (score > bestScore || (score === bestScore && best !== null && t.id < best.id)) {
      best = t;
      bestScore = score;
    }
  }
  if (best) return best;
  const fallback = TEMPLATES.find((t) => t.id === 'no_metadata');
  return fallback ?? TEMPLATES[0];
}

// ---------------------------------------------------------------------------
// Placeholder substitution (R7.2)
// ---------------------------------------------------------------------------

export const FALLBACK_LOCATION = 'an unknown place';
export const FALLBACK_DATE = 'an unrecorded time';
export const FALLBACK_CAMERA = 'an unknown device';
// Templates place {{inference}} at the start of a sentence, so the label is kept
// intact (with its "Inference: " prefix) and the fallback carries the same prefix.
export const FALLBACK_INFERENCE = 'Inference: patterns in your movement may emerge.';
export const FALLBACK_UNKNOWN = "something you didn't mean to share";

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatCoordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(2)}°${latitude >= 0 ? 'N' : 'S'}`;
  const lon = `${Math.abs(longitude).toFixed(2)}°${longitude >= 0 ? 'E' : 'W'}`;
  return `${lat}, ${lon}`;
}

/** Formats like "Monday, March 4, 2024 at 9:12 AM" (en-US, local time). */
export function formatStoryDate(d: Date): string {
  const hours = d.getHours();
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours < 12 ? 'AM' : 'PM';
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${h12}:${mm} ${ampm}`;
}

const cameraName = (make: string | undefined, model: string | undefined): string | null => {
  const mk = make?.trim() ?? '';
  const md = model?.trim() ?? '';
  if (!md) return null;
  if (mk && !md.toLowerCase().startsWith(mk.toLowerCase())) return `${mk} ${md}`;
  return md;
};

/** Injected offline lookup (storyEngine must not import placeNames). */
export type PlaceLookup = (gps: GpsData) => PlaceInfo | undefined;

function pickLocation(photos: Photo[], places?: PlaceLookup): string {
  for (const p of photos) {
    const g = p.metadata?.gps;
    if (g) {
      // A successful Google lookup wins; otherwise offline city, then coordinates.
      if (p.geocode?.status === 'success' && p.geocode.label) return p.geocode.label;
      const place = places?.(g);
      // Templates already supply "near", so only the name is substituted.
      if (place) return `${place.name}, ${place.country}`;
      return formatCoordinates(g.latitude, g.longitude);
    }
  }
  return FALLBACK_LOCATION;
}

function pickDate(photos: Photo[]): string {
  let earliest: Date | null = null;
  for (const p of photos) {
    const t = p.metadata?.timestamp;
    if (t && !Number.isNaN(t.getTime()) && (earliest === null || t < earliest)) earliest = t;
  }
  return earliest ? formatStoryDate(earliest) : FALLBACK_DATE;
}

function pickCamera(photos: Photo[]): string {
  const counts = new Map<string, number>();
  for (const p of photos) {
    const name = cameraName(p.metadata?.cameraMake, p.metadata?.cameraModel);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let best = FALLBACK_CAMERA;
  let bestCount = 0;
  for (const [name, n] of counts) {
    if (n > bestCount) {
      best = name;
      bestCount = n;
    }
  }
  return best;
}

function pickInference(clusters: GpsCluster[]): string {
  const label = clusters.find((c) => c.inferenceLabel?.trim())?.inferenceLabel?.trim();
  if (!label) return FALLBACK_INFERENCE;
  return /[.!?]$/.test(label) ? label : `${label}.`;
}

export function substitute(
  template: StoryTemplate,
  photos: Photo[],
  clusters: GpsCluster[],
  places?: PlaceLookup,
): StoryResult {
  const values: Record<string, string> = {
    location: pickLocation(photos, places),
    date: pickDate(photos),
    camera: pickCamera(photos),
    inference: pickInference(clusters),
  };
  const text = template.template
    .replace(/\{\{\s*([^}]*?)\s*\}\}/g, (_m, key: string) => Object.prototype.hasOwnProperty.call(values, key) ? values[key] : FALLBACK_UNKNOWN)
    // Defensive sweep for malformed leftovers such as unbalanced braces.
    .replace(/\{\{[^}]*\}?\}?/g, FALLBACK_UNKNOWN);
  return { text, templateId: template.id };
}

export function generateStory(
  photos: Photo[],
  clusters: GpsCluster[],
  places?: PlaceLookup,
): StoryResult {
  return substitute(selectTemplate(photos, clusters), photos, clusters, places);
}
