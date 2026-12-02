// Covers R8.6, R8.7 — shared types for entire application

export type PhotoSource = 'user' | 'sample';
export type CleanStatus = 'idle' | 'pending' | 'done' | 'error';
export type HeicSupport = 'unknown' | 'supported' | 'unsupported' | 'timeout';

export interface GpsData {
  latitude: number;         // decimal degrees, −90..90
  longitude: number;        // decimal degrees, −180..180
  altitude?: number;        // metres above sea level
}

export interface ExtractedMetadata {
  gps?: GpsData;
  timestamp?: Date;         // DateTimeOriginal, normalised to JS Date
  cameraMake?: string;
  cameraModel?: string;
  gpsBearing?: number;      // 0..359 degrees
  xmpCreatorTool?: string;
  xmpDcDescription?: string;
  photoshopHistory?: string;
  digitalSourceType?: string; // Iptc4xmpExt:DigitalSourceType
  c2paClaimPresent: boolean;
  rawXmpFields: Record<string, unknown>;  // flattened `prefix:Name` XMP fields
  pngTextFields?: Record<string, string>; // PNG tEXt/iTXt generator keys, ≤200 chars each
}

/** Synthetic metadata record matching the EXIF embedded in a bundled sample JPEG. */
export interface SampleRecord {
  fileName: string;
  latitude: number;
  longitude: number;
  timestamp: string;        // ISO 8601, local time without zone
  make: string;
  model: string;
  bearing: number;          // 0..359 degrees
}

export type GeocodeStatus = 'success' | 'no_results' | 'error' | 'timeout' | 'unconfigured';
export type GeocodeConsent = 'unknown' | 'granted' | 'denied';

/** Address parts that Google returned; absent when Google did not return them. */
export interface GeocodeComponents {
  landmark?: string;
  street?: string;
  neighborhood?: string;
  city?: string;
  region?: string;
  country?: string;
}

/** Outcome of a Google Geocoding v4 reverse lookup. R16 */
export interface GeocodeResult {
  status: GeocodeStatus;
  label?: string;
  formattedAddress?: string;
  components?: GeocodeComponents;
  granularity?: string;
  error?: string;
}

export interface GeocodeLoading {
  status: 'loading';
}

export interface Photo {
  id: string;               // crypto.randomUUID()
  file: File;               // original File object (never leaves browser)
  objectUrl: string;        // URL.createObjectURL result
  source: PhotoSource;
  metadata: ExtractedMetadata | null;
  extractionError?: string; // non-fatal warning message
  cleanStatus: CleanStatus;
  cleanObjectUrl?: string;  // URL after successful canvas clean
  cleanFileName?: string;   // download name for the cleaned file
  cleanError?: string;
  heicSupport?: HeicSupport;
  geocode?: GeocodeResult | GeocodeLoading;  // Google reverse geocode, only after consent
}

export interface GpsCluster {
  centroid: GpsData;
  photoIds: string[];
  inferenceLabel?: string;  // always prefixed with "Inference: "
}

export type TemplateCondition =
  | 'gps_present'
  | 'gps_absent'
  | 'timestamps_present'
  | 'camera_model_present'
  | 'multiple_locations'
  | 'no_metadata';

export interface StoryTemplate {
  id: string;
  conditions: TemplateCondition[];  // all must match; more = higher priority
  template: string;                 // e.g. "The ghost saw you at {{location}}…"
  requiredFields: string[];         // placeholder keys that must have real values
}

export interface StoryResult {
  text: string;
  templateId: string;
}

export type AiFingerprintStatus = 'detected' | 'not_detected' | 'error';

export interface AiFingerprintResult {
  status: AiFingerprintStatus;
  detectedFields?: Array<{ field: string; value: string }>;
  errorMessage?: string;
}

export interface AppState {
  photos: Photo[];
  clusters: GpsCluster[];
  story: StoryResult | null;
  aiFingerprintResults: Record<string, AiFingerprintResult>; // keyed by photo.id
  isSampleSession: boolean;
  osmNoticeAcknowledged: boolean;
  geocodeConsent: GeocodeConsent;
  isMuted: boolean;
  warnings: string[];       // upload validation warnings shown in the drop zone
}

export type Action =
  | { type: 'PHOTOS_LOADED'; photos: Photo[] }
  | { type: 'EXTRACTION_DONE'; photoId: string; metadata: ExtractedMetadata }
  | { type: 'EXTRACTION_ERROR'; photoId: string; error: string }
  | { type: 'CLUSTERS_COMPUTED'; clusters: GpsCluster[] }
  | { type: 'STORY_GENERATED'; story: StoryResult }
  | { type: 'AI_FINGERPRINT_DONE'; photoId: string; result: AiFingerprintResult }
  | { type: 'CLEAN_START'; photoId: string }
  | { type: 'CLEAN_DONE'; photoId: string; objectUrl: string; fileName?: string }
  | { type: 'CLEAN_ERROR'; photoId: string; error: string }
  | { type: 'OSM_NOTICE_ACK' }
  | { type: 'GEOCODE_CONSENT'; consent: 'granted' | 'denied' }
  | { type: 'GEOCODE_START'; photoId: string }
  | { type: 'GEOCODE_DONE'; photoId: string; result: GeocodeResult }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'ADD_WARNINGS'; warnings: string[] }
  | { type: 'CLEAR_WARNINGS' }
  | { type: 'RESET' }
  | { type: 'SET_ERROR'; error: string };

/** Nearest bundled city for a GPS point (offline lookup). R7.2 */
export interface PlaceInfo {
  name: string;
  country: string;
  distanceKm: number;
}

export type CleanResult =
  | { ok: true; blob: Blob; fileName: string }
  | { ok: false; error: string };
