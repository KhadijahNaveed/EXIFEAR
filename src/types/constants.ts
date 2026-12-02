// Application-wide magic number constants

/** Maximum number of photos accepted in a single session. R2.1, R2.5 */
export const MAX_PHOTOS = 50;

/** Maximum file size in bytes (20 MB). R2.4 */
export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

/** GPS cluster radius in metres. R6.1 */
export const CLUSTER_RADIUS_M = 500;

/** Timeout in ms for the HEIC codec probe. R11.2 */
export const HEIC_PROBE_TIMEOUT_MS = 5000;

/**
 * Fog layer configuration. R8.2
 * Speeds are px per 16.7 ms frame: `speed` is upward, `drift` is sideways (rolling smoke),
 * `sway` is the sine-wave amplitude.
 */
export interface FogLayerConfig {
  name: 'far' | 'mid' | 'near';
  count: number;
  width: [number, number];
  height: [number, number];
  alpha: [number, number];
  speed: [number, number];
  drift: [number, number];
  sway: number;
  /** RGB tint choices for the puff colour */
  tints: ReadonlyArray<readonly [number, number, number]>;
}

export const FOG_LAYERS: ReadonlyArray<FogLayerConfig> = [
  { name: 'far', count: 20, width: [320, 560], height: [160, 280], alpha: [0.05, 0.08], speed: [0.05, 0.12], drift: [0.12, 0.24], sway: 0.1, tints: [[140, 90, 180], [170, 30, 40], [70, 130, 80]] },
  { name: 'mid', count: 16, width: [220, 420], height: [110, 200], alpha: [0.07, 0.11], speed: [0.12, 0.25], drift: [0.25, 0.45], sway: 0.15, tints: [[235, 230, 220]] },
  { name: 'near', count: 10, width: [160, 320], height: [80, 150], alpha: [0.09, 0.14], speed: [0.25, 0.4], drift: [0.45, 0.7], sway: 0.2, tints: [[235, 230, 220]] },
];

/** Maximum fog puffs on screen. R8.2 */
export const FOG_MAX_PUFFS = 60;

/** Viewport width below which fog puff counts are halved. R8.2 */
export const FOG_MOBILE_BREAKPOINT_PX = 768;

/** Maximum frame delta in ms used for fog movement. */
export const FOG_MAX_DELTA_MS = 50;

/** Maximum pupil/iris offset in px for the tracking Ghost Eye. R15.4 */
export const EYE_PUPIL_MAX_OFFSET_PX = 8;

/** Maximum number of photos whose metadata is extracted concurrently. R4.1 */
export const EXTRACTION_CONCURRENCY = 4;

/** Pre-rendered smoke sprite size in px and number of irregular variants per tint. */
export const FOG_SPRITE_WIDTH = 256;
export const FOG_SPRITE_HEIGHT = 160;
export const FOG_SPRITE_VARIANTS = 3;
/** Number of overlapping soft blobs combined into one smoke sprite. */
export const FOG_SPRITE_BLOBS = 3;

/** Leak Demo connector lines: origin height on the photo edge and target heights of the five metadata rows (SVG % units). */
export const LEAK_CONNECTOR_ORIGIN_Y = 38;
export const LEAK_CONNECTOR_ROW_Y: ReadonlyArray<number> = [16, 31, 46, 62, 77];

/** Minimum photos for a GPS cluster to be kept. R6.1 */
export const MIN_CLUSTER_PHOTOS = 3;
/** Maximum distance (km) from a bundled city for a place name to be shown. R7.2 */
export const PLACE_MAX_DISTANCE_KM = 50;

/** Timeout in ms for one Google reverse-geocode request. R16 */
export const GEOCODE_TIMEOUT_MS = 8000;
/** Maximum number of reverse-geocode requests in flight at once. R16 */
export const GEOCODE_CONCURRENCY = 2;
/** Decimal places used to round coordinates for the request and the cache key. R16 */
export const GEOCODE_COORD_DECIMALS = 5;

// ── Sound system (R8.6, R8.7) ────────────────────────────────────────────────
/** Master output gain when unmuted. */
export const SOUND_MASTER_GAIN = 0.6;
/** Master gain ramp time (s) on mute/unmute. */
export const SOUND_RAMP_S = 0.3;
/** Peak ambience gain; times SOUND_MASTER_GAIN gives about -10.5 dBFS. */
export const AMBIENCE_GAIN = 0.5;
/** Ambience fade-in time (s). */
export const AMBIENCE_FADE_IN_S = 3;
/** Random distant event interval range (ms). */
export const AMBIENCE_EVENT_MIN_MS = 7000;
export const AMBIENCE_EVENT_MAX_MS = 16000;
/** Heartbeat tempo (BPM) and phase timings (s): silent, fade in, hold, fade out. */
export const HEARTBEAT_BPM = 55;
export const HEARTBEAT_SILENT_S = 10;
export const HEARTBEAT_FADE_IN_S = 25;
export const HEARTBEAT_HOLD_S = 20;
export const HEARTBEAT_FADE_OUT_S = 20;
/** Peak heartbeat level inside the ambience mix. */
export const HEARTBEAT_LEVEL = 0.55;
/** Length (s) of the generated reverb impulse response. */
export const REVERB_IMPULSE_S = 3;
/** Wet level of the shared reverb. */
export const REVERB_WET_GAIN = 0.8;
/** Duration (s) of the looping noise buffer. */
export const NOISE_BUFFER_S = 2;
/** Effect durations (s). */
export const ENTRY_SOUND_S = 2.5;
export const WHISPER_SOUND_S = 0.7;
export const RUMBLE_SOUND_S = 3;
// ── Ghost character and story reveal (R7.5, R8.8, R9.4) ──────────────────────
/** Typewriter speed for the story reveal, ms per character. */
export const STORY_CHAR_MS = 30;
/** Ghost eyelids finish closing within this many ms (blind state). */
export const GHOST_EYE_CLOSE_MS = 1000;
/** Default rendered width (px) of the ghost character. */
export const GHOST_DEFAULT_SIZE_PX = 200;

// ── Photo grid (R8.4, R8.5, R8.6) ──
/** Minimum gap between GPS hover whispers on one card, ms. */
export const GPS_HOVER_THROTTLE_MS = 800;
/** Rendered width (px) of the eye badge on a photo card. */
export const GRID_EYE_SIZE_PX = 40;
/** Most facts shown in a photo card caption. */
export const GRID_MAX_FACTS = 3;

/** Rendered width (px) of the eye in the photo detail leak chip. */
export const DETAIL_EYE_SIZE_PX = 36;

/** JPEG quality used when re-encoding a cleaned photo. */
export const CLEAN_JPEG_QUALITY = 0.92;

/** Maximum number of photos cleaned at the same time. */
export const CLEAN_CONCURRENCY = 2;

// ── Blind the Ghost (R9.2, R9.5–R9.9) ──
/** Rendered width (px) of the eye badge on a clean card. */
export const CLEAN_CARD_EYE_SIZE_PX = 36;
/** Delay (ms) between successive downloads in "Download all clean copies". */
export const DOWNLOAD_ALL_DELAY_MS = 400;
/** Fewest cleaned photos before "Download all clean copies" appears. */
export const DOWNLOAD_ALL_MIN_PHOTOS = 2;

// ── AI fingerprint scan action (R12.2, R12.3, R12.5) ──
/** Minimum time (ms) the "Scanning…" state stays visible, so the user sees it. */
export const AI_SCAN_MIN_MS = 600;
