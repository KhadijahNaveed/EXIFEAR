# Design Document

## Overview

Exifear is a single-page application that runs entirely in the browser. Users upload personal photographs (or load ten bundled sample photos), and the app extracts EXIF metadata, narrates privacy findings through an animated ghost character, plots photo locations on an interactive Google map, infers location roles (home/work) from GPS clusters, and lets users strip metadata with the Canvas API. Photos and metadata stay on the device. The only outbound requests are the Google Maps script and tiles (after an explicit acknowledgement) and optional Google reverse-geocode lookups that send only latitude and longitude (after explicit consent).

The app is built with React 18, Vite, and TypeScript. It uses `exifr` for EXIF extraction, the Google Maps JavaScript API for maps, the Canvas API for metadata removal, the Web Audio API for horror sound effects, and CSS animations plus a Canvas 2D particle system for visual atmosphere.

---

## Architecture

### High-Level Data Flow

```
User selects files                       Sample Photos button
      │                                         │
      ▼                                         ▼
 FileReader API                        fetch() bundled assets
      │                                         │
      └──────────────┬──────────────────────────┘
                     ▼
              Extractor module
              (exifr.parse)
                     │
          ┌──────────┴──────────┐
          ▼                     ▼
   InferenceEngine         C2PA_Inspector
   (GPS clustering)        (XMP / c2pa fields)
          │
          ▼
    StoryEngine
    (template selection
     + substitution)
          │
          ▼
    AppState (React context)
          │
    ┌─────┴──────────────────┐
    ▼                        ▼
  MapView              GhostSpeaksView
  (Google Maps)          PhotoGridView
                        PhotoDetailView
                        BlindGhostView
                        PreventionGuideView
```

### Screen Flow

```
EntryScreen
  │  upload files / load samples
  ▼
GhostSpeaksScreen   ◄──────────────┐
  │  navigate                      │
  ├─► MapScreen                    │
  ├─► PhotoGridScreen              │
  │     └─► PhotoDetailScreen      │
  ├─► BlindGhostScreen             │
  └─► PreventionGuideScreen ───────┘
```

While at least one Photo is loaded, navigation persists across screens via a bottom navigation bar (mobile, < 768 px) and a side navigation bar (desktop, ≥ 768 px). While no Photos are loaded, both navigation bars are hidden: the Landing_Page is the only entry point, and it links directly to the Prevention Guide. Opening a photo screen URL with no Photos loaded redirects to `/`.

### Module Boundaries

| Module | Responsibility | Key Dependency |
|---|---|---|
| `extractor` | Calls `exifr.parse`, normalises output to `ExtractedMetadata` | `exifr` |
| `inferenceEngine` | Clusters GPS coordinates, assigns time-window labels | none |
| `storyEngine` | Selects template, substitutes values | none (receives an optional place lookup function) |
| `placeNames` | Offline nearest-city lookup within 50 km | bundled `cities.json` (lazy `import()`) |
| `geocoder` | Consent-gated Google Geocoding v4 reverse lookup; session cache. The only module that calls Google | `fetch` (no React, no exifr) |
| `cleaner` | Canvas decode → redraw → `toBlob` pipeline | Canvas API |
| `c2paInspector` | Reads XMP / C2PA fields from exifr output | `exifr` (XMP segment) |
| `soundSystem` | AudioContext graph, named triggers, mute state | Web Audio API |
| `sampleLoader` | `fetch` bundled JPEG assets, construct `Photo` objects | Vite asset imports |
| `heicChecker` | Extension detection + `createImageBitmap` codec probe | Browser API |
| `mapLayer` | Google Maps JavaScript API (map, satellite, hybrid and terrain views), marker clustering | `@googlemaps/js-api-loader`, `@googlemaps/markerclusterer` | |
| `particleSystem` | Layered Canvas 2D fog behind the Landing_Page | Canvas API |

---

## Components and Interfaces

### Component Tree

```
<App>
  <AppProvider>              // React context — holds AppState
    <SoundProvider>          // manages AudioContext lifecycle
      <ReducedMotionProvider>// reads prefers-reduced-motion
        <Router>
          <EntryScreen>              // Landing_Page at "/"
            <ParticleCanvas />       // layered fog, fixed behind all sections
            <HeroSection>
              <GhostEye />           // decorative, aria-hidden
              <FileDropZone />
              <SamplePhotosButton />
            </HeroSection>
            <LeakDemo>
              <DemoDataBadge /> ×6   // one per value + the example inference
            </LeakDemo>
            <HowItWorks />
            <TrustSection>
              <PrivacyBanner />
            </TrustSection>
            <FinalCta>
              <FileDropZone variant="compact" />
              <SamplePhotosButton />
            </FinalCta>
          </EntryScreen>
          // Ghost Speaks, Map, Photo Grid, Photo Detail and Blind Ghost
          // routes are each wrapped in <RequirePhotos> (redirects to "/").
          <GhostSpeaksScreen>
            <GhostCharacter />       // animated SVG ghost
            <StoryReveal />          // typewriter text reveal
          </GhostSpeaksScreen>
          <MapScreen>
            <MapNoticeModal />       // shown once before the map loads
            <MapView>
              <TileLayer />
              <MarkerClusterGroup>
                <PhotoMarker /> ×N
              </MarkerClusterGroup>
              <MarkerDetailPanel />
            </MapView>
          </MapScreen>
          <PhotoGridScreen>
            <PhotoThumbnail /> ×N    // glowing-eye / dim-eye indicator
          </PhotoGridScreen>
          <PhotoDetailScreen>
            <MetadataTable />
            <AiFingerprintBadge />
            <InferenceList />
          </PhotoDetailScreen>
          <BlindGhostScreen>
            <CleanPhotoCard /> ×N
            <BulkCleanButton />
          </BlindGhostScreen>
          <PreventionGuideScreen>
            <PlatformTabs>
              <AndroidSteps />
              <IphoneSteps />
            </PlatformTabs>
          </PreventionGuideScreen>
          <MuteToggle />             // visible on every screen
          <BottomNav />              // < 768 px, only while Photos are loaded
          <SideNav />                // ≥ 768 px, only while Photos are loaded
        </Router>
      </ReducedMotionProvider>
    </SoundProvider>
  </AppProvider>
</App>
```

### Key Component Contracts

**`<FileDropZone>`** — accepts drag-and-drop or click-to-browse. Validates MIME type and file size before dispatching to the extractor. Emits per-file warnings for unsupported formats and oversized files. Caps selection at 50 files.

**`<GhostCharacter>`** — an SVG/CSS animated ghost that plays its walk cycle while story text is being revealed and idles (paused) afterwards. Closes eyes on successful clean operations.

**`<MapView>`** — renders GoogleMapView (roadmap, satellite, hybrid, terrain) and uses `@googlemaps/markerclusterer` to cluster overlapping markers. Mounted only after the map notice has been acknowledged. When VITE_GOOGLE_MAPS_API_KEY is empty it shows "Map unavailable: a Google Maps API key is required. Your photo data is still shown in the photo grid." and never calls the loader; when the loader rejects or `gm_authFailure` fires it shows "The map could not load: <reason>. Your photo data is still shown in the photo grid." Both messages link to `/photos`.

**`<RequirePhotos>`** — a route wrapper in `components/layout/`. Renders its child screen when `state.photos.length > 0`; otherwise renders `<Navigate to="/" replace />`. The Prevention Guide is not wrapped, so it stays reachable with no Photos loaded.

**`<ParticleCanvas>`** — a `position: fixed` full-viewport `<canvas>` behind the Landing_Page (z-index 0, `pointer-events: none`, `aria-hidden`). It draws three fog layers (far, mid, near) as soft radial-gradient puffs that drift continuously at different speeds and opacities (see Landing Page Design). Movement is scaled by frame delta so speed does not depend on refresh rate. The loop pauses while `document.hidden` is true. When `Reduced_Motion` is active it draws one static frame and never starts the loop.

**`<GhostEye>`** — a decorative SVG eye in `components/ghost/`. Props: `size`, `glow: 'red' | 'dim'`, `tracking: boolean`. Always `aria-hidden="true"` and `focusable="false"`. With `tracking` on, a fine pointer (`matchMedia('(pointer: fine)')`) and no Reduced_Motion, the pupil follows `pointermove`, clamped to `EYE_PUPIL_MAX_OFFSET_PX` (8 px) and applied through `requestAnimationFrame`. It never covers or changes the visibility of other content. The `dim` variant can be reused for the photo-grid eye indicators (task 7.7).

**`<DemoDataBadge>`** — a small inline label in `components/ui/` with the visible text "Demo Data". Used by `LeakDemo`, `MetadataTable` and inference displays whenever a value comes from sample data.

**`<FileDropZone variant>`** — `'full'` (default) renders the drag-and-drop area with its hint; `'compact'` renders a single "Pick Photos" button. Both variants call the same `usePhotoUpload` hook, so picking, validation and navigation behave identically.

---

## Landing Page Design

The Landing_Page is `EntryScreen` at `/`. It is one scrolling page with five `<section>` elements. The Hero holds the page's only `<h1>`; every other section has an `<h2>`. Section components live in `src/components/landing/`.

| Section | Component | Content |
|---|---|---|
| Hero | `HeroSection` | `GhostEye` (tracking); title "EXIFEAR"; headline "Your photos are talking."; description "Exifear reads the hidden location, time and camera data in your photos, then helps you remove it."; `FileDropZone`; `SamplePhotosButton`; trust line "Your photos never leave your browser."; scroll cue linking to `#leak-demo` |
| Leak Demo | `LeakDemo` | `SAMPLE_METADATA[0]` with its bundled image `sample_01.jpg`; rows for GPS coordinates, capture time, camera make, camera model and camera direction; the `DEMO_INFERENCE` line; a `DemoDataBadge` beside each of the six values |
| How It Works | `HowItWorks` | Ordered list: 1. The Ghost Speaks (it tells you what your photos reveal); 2. The Map (it shows where your photos were taken); 3. Blind the Ghost (it removes the metadata and gives you clean copies) |
| Trust | `TrustSection` | `PrivacyBanner`; the Google Maps disclosure sentence from privacy rule 5; the cleaning caveat sentence from privacy rule 9 |
| Final CTA | `FinalCta` | `FileDropZone variant="compact"`; `SamplePhotosButton`; link to `/prevention`; footer line |

**Layout.** Content max width 960 px, centred. The Hero has `min-height: 100svh` and places both buttons within the first viewport at 375 × 667 and 1280 × 720. The Leak Demo uses two columns (image, metadata) at ≥ 768 px and stacks below that. There is no horizontal scroll at 375 px.

**Sample data.** `src/assets/samples/sampleData.ts` exports `SAMPLE_METADATA` (ten synthetic records: file name, latitude, longitude, ISO 8601 timestamp, make, model, bearing) and `DEMO_INFERENCE` ("Inference: you may spend a large part of your weekday hours near this location."). It is plain data with no I/O, so `sampleLoader` and `LeakDemo` can both import it without crossing module boundaries. The `SampleRecord` type lives in `src/types/index.ts`.

**Scroll reveal.** `src/hooks/useReveal.ts` uses `IntersectionObserver`. Content is visible by default. The hook sets `data-reveal="pending"` only when `IntersectionObserver` exists and Reduced_Motion is off, then sets `data-reveal="shown"` when the element enters the viewport. CSS hides only `[data-reveal="pending"]`. If the observer is unavailable or the script fails, nothing is hidden. Leak Demo rows reveal one after another, 150 ms apart.

**Title.** "EXIFEAR" uses Creepster with a red `text-shadow` glow. An opacity-only flicker runs on an irregular 6 s cycle with no more than two dips per second. It is turned off under Reduced_Motion.

**Fog layers.** Counts are halved below 768 px. Total puffs never exceed 60.

| Layer | Puffs | Size (w × h px) | Opacity | Upward speed (px per 16.7 ms) | Sway |
|---|---|---|---|---|---|
| Far | 20 | 220–360 × 90–150 | 0.025–0.04, faint purple or green tint | 0.05–0.12 | ±0.10 px sine |
| Mid | 16 | 140–260 × 60–110 | 0.04–0.06, white | 0.12–0.25 | ±0.15 px sine |
| Near | 10 | 90–180 × 40–80 | 0.05–0.08, white | 0.25–0.40 | ±0.20 px sine |

Puffs wrap to the bottom when they leave the top. The canvas is sized to `window.innerWidth × innerHeight × min(devicePixelRatio, 2)` and resized on `resize`.

**Navigation gating.** `AppShell` renders `SideNav` and `BottomNav` only when `state.photos.length > 0`, and adds the 56 px bottom padding only when `BottomNav` is shown. `MuteToggle` stays on every screen. While no Photos are loaded, `PreventionGuideScreen` shows a "Back to start" link to `/`.

**Fonts.** Fonts come from the `@fontsource/creepster`, `@fontsource/inter` (400, 500, 600) and `@fontsource/jetbrains-mono` (400, 500) npm packages, imported in `src/main.tsx`. Vite copies the `.woff2` files into `dist/assets`, so they load from the App's own origin. The fonts are licensed under SIL OFL 1.1. `theme.css` contains no `@import url(...)` to any remote host.

---

## Data Models

```typescript
// ── Core photo record ────────────────────────────────────────────────────────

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
  c2paClaimPresent: boolean;
  rawXmpFields: Record<string, unknown>;  // full XMP block for C2PA scan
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
  cleanError?: string;
  heicSupport?: HeicSupport;
}

// ── Inference engine ─────────────────────────────────────────────────────────

export interface GpsCluster {
  centroid: GpsData;
  photoIds: string[];
  inferenceLabel?: string;  // always prefixed with "Inference: "
}

// ── Story engine ─────────────────────────────────────────────────────────────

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

// ── C2PA inspection ──────────────────────────────────────────────────────────

export type AiFingerprintStatus = 'detected' | 'not_detected' | 'error';

export interface AiFingerprintResult {
  status: AiFingerprintStatus;
  detectedFields?: Array<{ field: string; value: string }>;
  errorMessage?: string;
}

// ── App state ────────────────────────────────────────────────────────────────

export interface AppState {
  photos: Photo[];
  clusters: GpsCluster[];
  story: StoryResult | null;
  aiFingerprintResults: Record<string, AiFingerprintResult>; // keyed by photo.id
  isSampleSession: boolean;
  mapNoticeAcknowledged: boolean;
  isMuted: boolean;
}
```

---

## File/Folder Structure

```
src/
├── main.tsx
├── App.tsx
├── context/
│   ├── AppContext.tsx          // AppState + dispatch
│   └── SoundContext.tsx
│   └── ReducedMotionContext.tsx
├── modules/
│   ├── extractor.ts            // exifr wrapper → ExtractedMetadata
│   ├── inferenceEngine.ts      // GPS clustering + time-window labelling
│   ├── storyEngine.ts          // template selection + substitution
│   ├── placeNames.ts           // offline nearest-city lookup (bundled GeoNames data)
│   ├── cleaner.ts              // Canvas clean pipeline
│   ├── c2paInspector.ts        // XMP / C2PA field scan
│   ├── soundSystem.ts          // Web Audio API graph
│   ├── sampleLoader.ts         // fetch + synthesise Photo objects
│   └── heicChecker.ts          // extension + codec probe
├── components/
│   ├── layout/
│   │   ├── BottomNav.tsx
│   │   ├── SideNav.tsx
│   │   ├── MuteToggle.tsx
│   │   ├── RequirePhotos.tsx   // route guard: redirect to "/" when no photos
│   │   └── navLinks.ts
│   ├── landing/
│   │   ├── HeroSection.tsx
│   │   ├── LeakDemo.tsx
│   │   ├── HowItWorks.tsx
│   │   ├── TrustSection.tsx
│   │   └── FinalCta.tsx
│   ├── screens/
│   │   ├── EntryScreen.tsx
│   │   ├── GhostSpeaksScreen.tsx
│   │   ├── MapScreen.tsx
│   │   ├── PhotoGridScreen.tsx
│   │   ├── PhotoDetailScreen.tsx
│   │   ├── BlindGhostScreen.tsx
│   │   └── PreventionGuideScreen.tsx
│   ├── ghost/
│   │   ├── GhostCharacter.tsx
│   │   └── GhostEye.tsx        // decorative eye (landing + photo grid)
│   ├── map/
│   │   ├── MapView.tsx
│   │   ├── PhotoMarker.tsx
│   │   └── MarkerDetailPanel.tsx
│   ├── photo/
│   │   ├── PhotoThumbnail.tsx
│   │   ├── MetadataTable.tsx
│   │   ├── AiFingerprintBadge.tsx
│   │   └── CleanPhotoCard.tsx
│   ├── particles/
│   │   └── ParticleCanvas.tsx
│   └── ui/
│       ├── MapNoticeModal.tsx
│       ├── PrivacyBanner.tsx
│       ├── FileDropZone.tsx    // 'full' and 'compact' variants
│       ├── SamplePhotosButton.tsx
│       ├── DemoDataBadge.tsx
│       └── PlatformTabs.tsx
├── hooks/
│   ├── useExtraction.ts
│   ├── useInference.ts
│   ├── useStory.ts
│   ├── useCleaner.ts
│   ├── usePhotoUpload.ts      // shared by both FileDropZone variants
│   └── useReveal.ts           // progressive scroll reveal
├── assets/
│   └── samples/               // 10 × synthetic JPEG files
│       ├── sampleData.ts      // SAMPLE_METADATA + DEMO_INFERENCE
│       └── README.md          // documents the synthetic coordinates
├── styles/
│   ├── global.css
│   ├── theme.css              // CSS custom properties: colours, radii (no remote @import)
│   └── reduced-motion.css
└── types/
    └── index.ts               // all shared TypeScript types
```

---

## State Management Approach

Application state lives in a single `AppContext` driven by `useReducer`. This keeps state transitions explicit and testable without introducing a third-party state library.

```typescript
type Action =
  | { type: 'PHOTOS_LOADED';    photos: Photo[] }
  | { type: 'EXTRACTION_DONE';  photoId: string; metadata: ExtractedMetadata }
  | { type: 'EXTRACTION_ERROR'; photoId: string; error: string }
  | { type: 'CLUSTERS_COMPUTED'; clusters: GpsCluster[] }
  | { type: 'STORY_GENERATED';  story: StoryResult }
  | { type: 'AI_FINGERPRINT_DONE'; photoId: string; result: AiFingerprintResult }
  | { type: 'CLEAN_START';      photoId: string }
  | { type: 'CLEAN_DONE';       photoId: string; objectUrl: string }
  | { type: 'CLEAN_ERROR';      photoId: string; error: string }
  | { type: 'MAP_NOTICE_ACK' }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'RESET' };
```

Side effects (extraction, cleaning, inference) are triggered in `useEffect` hooks within custom hooks (`useExtraction`, `useInference`, etc.) and dispatch actions back into the reducer on completion.

---

## Key Algorithms

### 1. EXIF Extraction (extractor.ts)

`exifr.parse` is called with an explicit tag allowlist to avoid reading unnecessary data:

```typescript
const PARSE_OPTIONS = {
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
```

The raw output is normalised into `ExtractedMetadata`:
- `latitude` / `longitude` are already in decimal degrees when `gps: true` and `reviveValues: true` are set — `exifr` performs DMS→DD conversion automatically.
- `DateTimeOriginal` is parsed into a JS `Date` with `reviveValues: true`.
- `GPSImgDirection` maps to `gpsBearing`.
- If `exifr.parse` throws, the error is caught; a non-fatal warning is logged to the browser console and the photo's `extractionError` field is set.

### 2. HEIC Detection (heicChecker.ts)

```
1. Check file.name extension (case-insensitive) for .heic / .heif
2. If extension matches, attempt createImageBitmap(file) with a 5-second timeout via Promise.race
3. If createImageBitmap resolves → HeicSupport = 'supported'
4. If createImageBitmap rejects  → HeicSupport = 'unsupported'
5. If the race times out          → HeicSupport = 'timeout' → treated as unsupported
```

### 3. GPS Clustering — Inference Engine (inferenceEngine.ts)

The algorithm is a single-pass greedy centroid clustering with a 500 m radius threshold, chosen for simplicity and low computational cost on ≤ 50 photos.

```
INPUT: photos[] with gps fields

1. Extract all photos that have gps data.
2. clusters = []
3. For each photo P in GPS-tagged photos:
   a. Find the first existing cluster C whose centroid is within 500 m of P.gps
      (distance computed by the Haversine formula).
   b. If found: add P to C.photoIds; recompute C.centroid as the mean of all
      member latitudes and longitudes.
   c. If not found: create a new cluster { centroid: P.gps, photoIds: [P.id] }.
4. Discard clusters with fewer than 3 photos.
5. For each remaining cluster, analyse timestamps of member photos:
   a. Count photos with local hour in [20, 23] ∪ [0, 7] → "evening" count.
   b. Count photos with local hour in [8, 17] on Mon–Fri → "weekday" count.
   c. If evening count / total > 0.5 → label = "Inference: you may spend a large part of your evenings here."
   d. Else if weekday count / total > 0.5 → label = "Inference: you may spend a large part of your weekday hours here."
   e. Else → no label assigned.
6. Return clusters with ≥ 3 members.
```

**Haversine distance** (metres) between two decimal-degree GPS points:

```
R = 6_371_000
φ₁, φ₂ = lat₁, lat₂ in radians
Δφ = φ₂ − φ₁
Δλ = (lon₂ − lon₁) in radians
a = sin²(Δφ/2) + cos(φ₁)·cos(φ₂)·sin²(Δλ/2)
d = 2R·arcsin(√a)
```

### Offline place names (placeNames.ts)

`src/assets/places/cities.json` (GeoNames, CC BY 4.0, population >= 100k, about 170 KB) is loaded lazily with `import()` through `loadPlaces()`; `nearestPlace(gps)` returns `undefined` until it is loaded. Cities are indexed in a 1-degree lat/lng grid; a lookup checks neighbouring cells with a local Haversine and returns the nearest city within `PLACE_MAX_DISTANCE_KM` (50). `storyEngine` never imports it: callers pass `nearestPlace` as an optional `places` argument. This lookup is local. It is the fallback when the Google lookup below is declined, unconfigured or fails.

### Reverse geocoding (geocoder.ts, R16)

- **Endpoint.** `GET https://geocode.googleapis.com/v4/geocode/location/{lat},{lng}` (Geocoding API v4, not the legacy v3 URL). The key (`key=`), field mask (`fields=results.formattedAddress,results.addressComponents,results.types,results.granularity`) and `languageCode=en` are query parameters, so the browser sends a simple GET with no custom headers and no CORS preflight. No body. Only the coordinates, rounded to 5 decimals, identify the photo; no file name, time or camera data is sent.
- **Consent.** `AppState.geocodeConsent` is `'unknown' | 'granted' | 'denied'`. `GeocodeConsentNotice` (rendered by `AppShell`) appears when it is `'unknown'`, photos are loaded and at least one has GPS. "Reveal place names" dispatches `GEOCODE_CONSENT granted`; "Keep it offline" dispatches `denied`. `useGeocoding` (mounted in `ExtractionRunner`) makes no request until `'granted'`. The Landing_Page and Leak Demo never call Google.
- **Cache.** `Map<roundedLatLng, Promise<GeocodeResult>>` per session: identical coordinates share one in-flight request and are never requested twice. `success` and `no_results` stay cached; `error` and `timeout` are evicted so a retry works. `clearGeocodeCache()` empties it. Concurrency is `GEOCODE_CONCURRENCY` (2).
- **States.** `GeocodeResult.status` is `success | no_results | error | timeout | unconfigured`; `Photo.geocode` also holds `{ status: 'loading' }` while pending. `label` is built only from returned fields: landmark/POI component, else "route, neighbourhood", else "city, region", else country, else `formattedAddress`. `timeout` follows `GEOCODE_TIMEOUT_MS` (8000). `error` carries Google's `status` and `message` from the error JSON when present.
- **Display.** `MetadataTable` always shows the coordinates. Success shows the label, address and "via Google Maps". Error, timeout, unconfigured, denied or not-requested fall back to the offline city line. `storyEngine` uses a successful `geocode.label` first, then the offline place, then coordinates.
- **Key handling.** `VITE_GOOGLE_MAPS_API_KEY` comes from `.env.local` (git-ignored; `.env.example` is committed empty). A `VITE_` variable is embedded in the client bundle by design, so restrict the key in Google Cloud Console (HTTP referrer and API restriction). Without a key the status is `unconfigured` and nothing is fetched.
- **Demo key limitation.** Google's Maps Demo Key page lists Geocoding v4 only for forward and place geocoding. Whether reverse lookups work with it is unverified. If Google refuses, the real status and message are shown (for example "Google refused the lookup: PERMISSION_DENIED – ..."); the app never fakes a result and never falls back to another API.

### 4. Story Template Selection (storyEngine.ts)

```
1. Build a ConditionSet from the current photo collection:
   - 'gps_present'          if any photo has gps data
   - 'gps_absent'           if any photo lacks gps data
   - 'timestamps_present'   if any photo has a timestamp
   - 'camera_model_present' if any photo has a camera model
   - 'multiple_locations'   if clusters.length ≥ 2
   - 'no_metadata'          if no photo has any metadata field

2. Score each template: score = count of template.conditions that are
   present in ConditionSet.  Templates whose conditions are NOT all present
   receive score −∞ (disqualified).

3. Select the template with the highest score. Break ties by template.id
   lexicographic order for determinism.

4. Substitute placeholders:
   - {{location}}   → first cluster place name or "an unknown place"
   - {{date}}       → earliest photo timestamp (formatted) or "an unrecorded time"
   - {{camera}}     → camera make + model or "an unknown device"
   - {{inference}}  → first inference label or "patterns in your movement"
   No visible placeholder may remain after substitution.
```

### 5. Metadata Cleaning Pipeline (cleaner.ts)

```
INPUT: photo.file (File object)

1. createImageBitmap(photo.file) → ImageBitmap
   (async; no server call; native browser decoding)
2. Create OffscreenCanvas(bitmap.width, bitmap.height)
3. ctx.drawImage(bitmap, 0, 0)
   — Canvas discards all metadata segments; only pixel data survives.
4. canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 })
   — For PNG source files use 'image/png' (lossless).
5. blob → URL.createObjectURL(blob) → stored as photo.cleanObjectUrl
6. Dispatch CLEAN_DONE action.
   — If any step throws, dispatch CLEAN_ERROR with the error message.

NOTE: Canvas re-encode removes standard EXIF, IPTC, XMP, and C2PA/JUMBF
segments. Steganographic or non-standard data embedded in pixel values is
not removed. The UI displays this caveat to the user (Requirement 9.7).
```

### 6. C2PA / XMP Inspection (c2paInspector.ts)

Two stages, both local with no network.

1. **Byte scan (`c2paScan.ts`, called by the extractor).** `detectC2pa` walks the file's markers or chunks: JPEG APP11 (0xFFEB) segments holding a JUMBF `jumb` box whose label contains `c2pa` (stops at SOS; first 2 MB), PNG `caBX` chunks, and WebP `C2PA` RIFF chunks. Malformed or truncated input gives `{ present: false }`. `readPngTextFields` reads PNG tEXt/iTXt `parameters`, `prompt` and `workflow` (values cut to 200 chars). Results land in `c2paClaimPresent` and `pngTextFields`.
2. **Inspector (`c2paInspector.ts`).** exifr (`mergeOutput: false`) groups XMP by namespace (`xmp`, `dc`, `photoshop`, `Iptc4xmpExt`); the extractor flattens it to `prefix:Name` keys in `rawXmpFields`. `inspectAiFingerprint` reports: `c2pa:manifest`; any XMP value or PNG text matching `AI_TOOL_PATTERNS` (DALL-E, Midjourney, Stable Diffusion, Firefly, Generative Fill/Expand, Imagen, Gemini, ChatGPT/OpenAI, Ideogram, Leonardo, Flux, ComfyUI, AUTOMATIC1111, whole-word); `Iptc4xmpExt:DigitalSourceType` ending in `trainedAlgorithmicMedia` ("IPTC: AI-generated") or `compositeWithTrainedAlgorithmicMedia` ("IPTC: AI-edited composite"); and PNG generation keys ("Stable Diffusion generation parameters"). `null` metadata or an exception gives `status: 'error'`.

`SCANNED_FIELDS` stays `xmp:CreatorTool`, `dc:description`, `photoshop:History`; all other XMP values are scanned with the same patterns.
### 7. Sound System (soundSystem.ts)

```
Ambience is the bundled recording src/assets/sounds/ambience.mp3 (Pixabay Content License).
Cues are synthesised with the Web Audio API. The only fetch is the app's own bundled mp3 URL.

AudioContext is created lazily in initAudio(), called from the MuteToggle click
(a user gesture), so the autoplay policy is satisfied. Default: isMuted = true,
so no AudioContext exists and nothing is fetched until the first unmute.

SoundContext follows isMuted. Unmute: resume, ramp the master GainNode to
SOUND_MASTER_GAIN over ~0.3 s, start startAmbience() and play 'entry_load'
once per session. Mute: ramp to 0, then stop the ambience and suspend the context.

Bus: a per-AudioContext ConvolverNode (generated 3 s stereo decaying-noise impulse)
with wet/dry sends, then a DynamicsCompressorNode limiter, then the master gain.
Ambience: on first unmute SoundContext calls loadAmbienceBuffer(ctx, url) (fetch, then
decodeAudioData), caches the buffer for the session and plays it through startAmbience(ctx,
dest, buffer): a looping AudioBufferSourceNode, own gain AMBIENCE_GAIN (about -12 dBFS),
3 s fade-in, dry through the limiter. A failed fetch or decode means no ambience and no
error output; cues still work. stop() stops and disconnects the source.
Cues: 'entry_load' = stick-slip door creak then reverberant boom (~2.5 s),
'gps_hover' = two-formant breathy whisper, random pan (~0.7 s), 'analysis_done' =
deep hit plus rising dissonant saw swell (~3 s), scaled by CUE_GAIN_SCALE (0.6) to sit under the recording. Tunables live in constants.ts.
```

---

## Error Handling

| Scenario | Behaviour |
|---|---|
| Unsupported file format | Per-file warning; file skipped; session continues |
| File > 20 MB | Per-file warning; file skipped; session continues |
| > 50 files selected | Warning shown; only first 50 accepted |
| `exifr.parse` throws | `extractionError` set; console warning; photo still displayed without metadata |
| HEIC codec unsupported | Per-file error message per Requirement 11.3 |
| HEIC codec check times out | Treated as unsupported; same error message |
| Sample assets unavailable | Error message on entry screen; app remains on entry screen |
| Canvas clean fails | Per-photo error indicator; download not offered |
| Bulk clean partial failure | Per-photo error indicators; successful photos still downloadable |
| C2PA parse failure | "AI fingerprint inspection could not be completed" notice on photo detail |
| `AudioContext` creation blocked | Sound silently unavailable; mute toggle remains visible but inert |
| Google Maps fails to load (no key, loader rejects or `gm_authFailure`) | `MapView` shows an explanatory message ("Map unavailable: a Google Maps API key is required..." or "The map could not load: <reason>...") with a link to `/photos`; the rest of the app keeps working |
| Bundled font fails to load | Browser uses the fallback stack (`serif`, `system-ui`, `monospace`); no external request is made |
| Leak Demo sample image fails to load | Metadata rows and badges still render; the image area shows its alt text "Sample photo (synthetic)" |
| Photo screen URL opened with no Photos loaded | `RequirePhotos` redirects to `/` |
| Google key missing | Status `unconfigured`; no request; offline city line shown |
| Google returns no result | Status `no_results`; "Google found no address for this spot."; coordinates still shown |
| Google returns an error (403, 400, 429 ...) | Status `error` with Google's `status` and `message`; "Place name unavailable" plus reason; offline city line shown; not cached |
| Google request times out (8 s) or network fails | Status `timeout` or `error`; same fallback; not cached |
| Geocode consent declined | No request is made; offline city line only |

---

## Testing Strategy

### Unit Tests (Vitest)

Unit tests target the pure logic modules: `inferenceEngine`, `storyEngine`, `extractor` normalisation, `c2paInspector`, and `heicChecker`. They cover specific examples, edge cases, and error conditions.

Focus areas for unit tests:
- `inferenceEngine`: clusters of exactly 2 photos (below threshold), exactly 3, mixed time-window counts at exactly 50 % (boundary).
- `storyEngine`: tie-breaking is deterministic, all 8 required templates are present, every placeholder is substituted.
- `extractor`: absent fields → `undefined` in `ExtractedMetadata`; corrupt EXIF → non-fatal warning only.
- `c2paInspector`: each AI tool name pattern matches; `c2pa:claim` present triggers detection regardless of other fields.

Landing and shell tests (Vitest + Testing Library):
- `AppShell`: `SideNav` and `BottomNav` are absent with no Photos and present with one or more; `RequirePhotos` redirects to `/`.
- `EntryScreen`: the five sections render in order, there is exactly one `<h1>`, and all sections are in the document and visible without any pointer event.
- `LeakDemo`: a "Demo Data" badge sits beside each of the six values, and the inference text starts with "Inference:".
- `useReveal`: content stays visible when `IntersectionObserver` is undefined and when Reduced_Motion is on.
- Asset audit: `index.html` and every file in `src/styles/` contain no `http://` or `https://` URL; after `npm run build`, `dist/` contains no `fonts.googleapis.com` or `fonts.gstatic.com` reference.

### Property Tests (fast-check)

Property-based tests use [fast-check](https://fast-check.io/) and are co-located with unit tests in `*.property.test.ts` files. Each test runs at minimum 100 iterations.

Tag format for each test:
```
// Feature: exifear, Property N: <property text>
```

### Integration Tests (Playwright)

Integration tests cover:
- Full upload → extract → map → clean pipeline with one real JPEG.
- Google Maps notice appears before the map loads; the map loads after dismissal.
- Mute toggle persists across screen transitions.
- Sample photos load and show "Demo Data" indicator on every metadata field.
- The Landing_Page makes no network request to any host other than the App's own origin.

PBT is applicable here because the core modules (`inferenceEngine`, `storyEngine`, `extractor` normalisation, `c2paInspector`, `cleaner`) are pure functions or near-pure with well-defined input/output shapes, and their input spaces are large enough that property testing will find edge cases example tests would miss.


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: File validation rejects out-of-range selection counts

*For any* array of files of arbitrary size and type, the file validation logic SHALL accept between 1 and 50 files and reject the rest, returning an accepted count in [1, 50] and a warning when the original count exceeds 50 or is 0.

**Validates: Requirements 2.1, 2.5**

---

### Property 2: Invalid file formats are rejected with a per-file warning

*For any* file whose extension or MIME type is not JPEG, PNG, or WebP, the validator SHALL mark that file as rejected and include a warning entry referencing the file's name; the file SHALL NOT appear in the set of photos passed to the extractor.

**Validates: Requirements 2.3**

---

### Property 3: Oversized files are rejected with a per-file warning

*For any* file whose size exceeds 20 MB (20 × 1024 × 1024 bytes), the validator SHALL mark that file as rejected and include a warning entry referencing the file's name; the file SHALL NOT appear in the set of photos passed to the extractor.

**Validates: Requirements 2.4**

---

### Property 4: Sample photos contain valid synthetic EXIF data

*For every* Sample_Photo in the bundled set of ten, the extracted `ExtractedMetadata` SHALL contain: GPS latitude in [−90, 90], GPS longitude in [−180, 180], a timestamp representing a date in [2000-01-01, today], a non-empty camera make string, a non-empty camera model string, and a bearing value in [0, 359].

**Validates: Requirements 3.5**

---

### Property 5: Extractor normalisation preserves absent fields

*For any* photo whose raw EXIF is missing a subset of fields (GPS, timestamp, cameraMake, cameraModel, gpsBearing), the `ExtractedMetadata` returned by the extractor SHALL have those fields set to `undefined` and SHALL NOT fabricate any value for a missing field.

**Validates: Requirements 4.1, 4.2**

---

### Property 6: MetadataTable renders "not found" for every absent field

*For any* `ExtractedMetadata` object in which an arbitrary subset of fields is `undefined`, the `MetadataTable` component SHALL render a "not found" indicator for each absent field and SHALL NOT leave that field's row empty or display a raw `undefined` value.

**Validates: Requirements 4.3**

---

### Property 7: GPS clustering enforces the 3-photo minimum and 500 m radius

*For any* array of `GpsData` points, `inferenceEngine.cluster` SHALL produce clusters in which every cluster contains at least 3 member points and every member point lies within 500 m (Haversine) of the cluster centroid; any set of fewer than 3 mutually within-500 m points SHALL NOT form a cluster.

**Validates: Requirements 6.1, 6.6**

---

### Property 8: Evening time-window labelling is applied iff majority timestamps qualify

*For any* cluster whose member photos have timestamps, if strictly more than 50 % of those timestamps have a local hour in {20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7}, the cluster's inference label SHALL contain the substring "evenings"; if 50 % or fewer timestamps fall in that window, the label SHALL NOT contain "evenings".

**Validates: Requirements 6.2**

---

### Property 9: Weekday time-window labelling is applied iff majority timestamps qualify

*For any* cluster whose member photos have timestamps, if strictly more than 50 % of those timestamps have a local hour in [8, 17] on a Monday through Friday, the cluster's inference label SHALL contain the substring "weekday"; if 50 % or fewer qualify, the label SHALL NOT contain "weekday".

**Validates: Requirements 6.3**

---

### Property 10: All inference labels use qualified language and bear the required prefix

*For any* cluster that receives a label, the label string SHALL start with "Inference: " and SHALL NOT contain any of the banned declarative phrases: "this is your home", "you live here", "this is your work", "this is your school".

**Validates: Requirements 6.4, 6.5**

---

### Property 11: Story template selection always picks the highest-scoring match

*For any* set of extracted metadata representing a photo session, `storyEngine.selectTemplate` SHALL return the template whose conditions are all present in the derived `ConditionSet` and whose condition count is the maximum among all qualifying templates; if two templates tie, the result SHALL be deterministic (lexicographic template ID order).

**Validates: Requirements 7.1**

---

### Property 12: Story substitution leaves no visible placeholders and fills absences with fallbacks

*For any* `StoryTemplate` and any `ExtractedMetadata`, `storyEngine.substitute` SHALL return a string containing no substring matching the pattern `\{\{[^}]+\}\}` (a raw placeholder); any placeholder whose required metadata field is `undefined` SHALL be replaced by its designated fallback phrase (e.g., "an unknown place", "an unrecorded time").

**Validates: Requirements 7.2**

---

### Property 13: Canvas clean pipeline strips metadata (round-trip property)

*For any* JPEG or PNG `File` object that the extractor can read with at least one metadata field present, running the file through the cleaner pipeline and then passing the resulting `Blob` back through the extractor SHALL yield an `ExtractedMetadata` object in which all GPS, timestamp, cameraMake, cameraModel, and gpsBearing fields are `undefined`.

**Validates: Requirements 9.1**

---

### Property 14: Clean filename follows the [original-filename]-clean.[ext] convention

*For any* original filename string, the cleaner's filename generator SHALL return a string equal to `<basename>-clean.<ext>` where `<basename>` is the original filename without extension and `<ext>` is the original extension (lowercase); filenames without an extension SHALL produce `<name>-clean` with no trailing dot.

**Validates: Requirements 9.3**

---

### Property 15: C2PA / XMP inspector detects AI tool patterns across all scanned fields

*For any* `ExtractedMetadata` where at least one of the fields `xmp:CreatorTool`, `dc:description`, or `photoshop:History` contains a known AI tool name (as matched by the defined patterns), or where `c2paClaimPresent` is `true`, the inspector SHALL return `status: 'detected'`; for metadata where none of these conditions hold, the inspector SHALL return `status: 'not_detected'`.

**Validates: Requirements 12.1, 12.2, 12.3**

---

### Property 16: AI fingerprint disclosure is rendered for every inspection result

*For any* `AiFingerprintResult` with status `'detected'`, `'not_detected'`, or `'error'`, the `AiFingerprintBadge` component SHALL render the disclosure text stating that absence of markers does not guarantee a photo is not AI-generated and presence does not guarantee it is AI-generated.

**Validates: Requirements 12.4**
