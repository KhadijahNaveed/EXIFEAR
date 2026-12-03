# Implementation Plan: Exifear

## Overview

Build Exifear as a browser-only single-page application using React 18, Vite, and TypeScript. Processing runs entirely in-browser; no photo data ever leaves the device. The plan follows eight development phases: foundation scaffolding, visual shell, metadata engine, ghost intelligence, map and details, metadata cleaning, prevention guide, optional C2PA features, and QA/build verification. Property-based tests (fast-check) are co-located with the implementation tasks they validate.

---

## Tasks

### Phase 0 — Foundation

- [x] 0. Set up project scaffold and Kiro automation
  - [x] 0.1 Initialise Vite + React + TypeScript project and install dependencies
    - Run `npm create vite@latest . -- --template react-ts` in the workspace root
    - Install runtime dependencies: `exifr`, `@googlemaps/js-api-loader`, `@googlemaps/markerclusterer`, `fast-check` (dev), `vitest` (dev), `@testing-library/react` (dev), `@playwright/test` (dev)
    - Add `"test": "vitest --run"` and `"build": "vite build"` scripts to `package.json`
    - Verify `vite build` exits with code 0 on a clean scaffold before any feature code is added
    - _Requirements: R14.5_

  - [x] 0.2 Create Kiro steering files
    - Create `.kiro/steering/architecture.md` covering module boundaries, no-server-call rule, `useReducer`-based state management, and file/folder structure from the design
    - Create `.kiro/steering/visual-identity.md` covering the dark atmospheric palette, horror typography, fog/flashlight effects, and animation specifications
    - Create `.kiro/steering/privacy-security.md` covering the local-only processing rule, no-transmission invariant, Google Maps disclosure requirement, and Canvas cleaning caveat
    - Create `.kiro/steering/testing-workflow.md` covering Vitest unit test conventions, fast-check property test file naming (`*.property.test.ts`), Playwright integration test conventions, and Git commit/branch rules
    - Each file must contain at least one specific rule statement for its topic
    - _Requirements: R14.2_

  - [x] 0.3 Create Kiro agent hook for TypeScript file saves
    - Create a `.kiro/hooks/` hook configuration that fires when a `.ts` or `.tsx` file is saved
    - The hook must run `tsc --noEmit` (or equivalent) and emit a result to stdout indicating either "✓ no type errors" or the count and location of violations found
    - _Requirements: R14.3_

- [x] 1. Checkpoint — verify scaffold
  - Ensure `npm run build` exits 0 and `npm test` runs without error. Ask the user if any setup questions arise.

---

### Phase 1 — Visual Foundation

- [x] 2. Implement app shell, design tokens, and global styles
  - [x] 2.1 Define CSS design tokens and global stylesheet
    - Create `src/styles/theme.css` with CSS custom properties: deep-black background (`#0a0a0a`), dark-green accent, desaturated-purple secondary, border-radius scale, and typography scale
    - Create `src/styles/global.css` importing `theme.css` and applying base resets
    - Create `src/styles/reduced-motion.css` with a `@media (prefers-reduced-motion: reduce)` block that disables particle animations and all CSS transitions/animations with displacement > 2 px
    - _Requirements: R8.1, R8.8_

  - [x] 2.2 Implement `AppContext` and `SoundContext` providers
    - Create `src/types/index.ts` with all shared TypeScript types from the design (`Photo`, `ExtractedMetadata`, `GpsData`, `GpsCluster`, `StoryTemplate`, `StoryResult`, `AiFingerprintResult`, `AppState`, `Action`)
    - Create `src/context/AppContext.tsx` with `useReducer`-based state, all 13 action types, and a typed `useAppContext` hook
    - Create `src/context/SoundContext.tsx` with lazy `AudioContext` creation, master `GainNode` mute control, and named trigger dispatch (`entry_load`, `gps_hover`, `analysis_done`)
    - Create `src/context/ReducedMotionContext.tsx` reading `prefers-reduced-motion` via `window.matchMedia`
    - _Requirements: R8.6, R8.7_

  - [x] 2.3 Implement responsive navigation shell
    - Create `src/components/layout/BottomNav.tsx` rendered only when viewport width < 768 px; include links to Ghost Speaks, Map, Photo Grid, Blind Ghost, and Prevention Guide screens
    - Create `src/components/layout/SideNav.tsx` for viewport width ≥ 768 px with the same links
    - Create `src/components/layout/MuteToggle.tsx` as a 44 × 44 px minimum button visible on every screen, dispatching `TOGGLE_MUTE`
    - Wire all navigation into `src/App.tsx` with a `<Router>` and all screen routes
    - _Requirements: R8.7, R13.3, R13.4_

  - [x] 2.4 Implement entry screen with privacy banner and fog particle effect
    - Create `src/components/screens/EntryScreen.tsx` containing `<PrivacyBanner />`, `<FileDropZone />`, `<SamplePhotosButton />`, and `<ParticleCanvas />`
    - Create `src/components/ui/PrivacyBanner.tsx` displaying the required privacy assurance statement (photos processed locally; no data uploaded)
    - Create `src/components/particles/ParticleCanvas.tsx` using `requestAnimationFrame` to draw translucent fog ellipses drifting upward; disable the loop entirely when `Reduced_Motion` is active
    - _Requirements: R1.3, R8.1, R8.2, R8.8_

  - [x] 2.5 Implement flashlight cursor overlay
    - Create `src/components/layout/FlashlightOverlay.tsx` as a fixed `<div>` covering the viewport at z-index 999, only mounted when viewport width ≥ 1024 px
    - Update the overlay's `radial-gradient` mask via CSS custom properties `--cursor-x` / `--cursor-y` on `mousemove`, producing a 150 px illuminated radius effect
    - Disable the overlay when `Reduced_Motion` is active (displacement > 2 px)
    - _Requirements: R8.3, R8.8_
    - _Superseded: the flashlight was removed in the landing redesign. Task 19.1 deletes this code._

- [x] 3. Checkpoint — visual shell
  - Confirm entry screen renders with fog, flashlight activates at ≥ 1024 px, bottom nav appears at < 768 px, mute toggle is visible, and reduced-motion disables animations. Ask the user if any design questions arise.

---

### Phase 2 — Metadata Engine

- [x] 4. Implement file upload, validation, and EXIF extraction
  - [x] 4.1 Implement file validation logic (pure module)
    - Create `src/modules/fileValidator.ts` exporting a `validateFiles(files: File[]): { accepted: File[]; warnings: string[] }` function
    - Reject files with unsupported format (not JPEG, PNG, or WebP by MIME type and extension); include the file name in the warning
    - Reject files exceeding 20 MB; include the file name in the warning
    - Cap accepted count at 50; emit a warning when the input exceeds 50 files; return only the first 50
    - Return accepted count in [0, 50] and warnings for all rejected files
    - _Requirements: R2.1, R2.3, R2.4, R2.5_

  - [ ]* 4.2 Write property tests for file validation
    - **Property 1: File validation rejects out-of-range selection counts**
    - **Validates: Requirements R2.1, R2.5**
    - **Property 2: Invalid file formats are rejected with a per-file warning**
    - **Validates: Requirements R2.3**
    - **Property 3: Oversized files are rejected with a per-file warning**
    - **Validates: Requirements R2.4**
    - Co-locate in `src/modules/fileValidator.property.test.ts`

  - [x] 4.3 Implement `FileDropZone` component
    - Replace the existing stub `src/components/ui/FileDropZone.tsx` (do not create a second copy under `photo/`) with drag-and-drop and click-to-browse file input
    - Put the picking, validation and navigation logic in `src/hooks/usePhotoUpload.ts`; support `variant: 'full' | 'compact'` (compact is the single "Pick Photos" button used by the landing Final CTA); both variants use the same hook
    - Correct the hint text to the accepted formats and limits (JPEG, PNG or WebP, up to 20 MB each, 50 max)
    - Pass selected files through `validateFiles`; dispatch per-file warning toasts for rejected files
    - On successful validation, dispatch `PHOTOS_LOADED` and navigate to `GhostSpeaksScreen`
    - _Requirements: R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R15.11_

  - [x] 4.4 Implement EXIF extractor module
    - Create `src/modules/extractor.ts` calling `exifr.parse` with the `PARSE_OPTIONS` allowlist from the design (`gps: true`, `tiff: true`, `xmp: true`, `icc: false`, `iptc: false`, `jfif: false`, `translateKeys: true`, `translateValues: true`, `reviveValues: true`, `sanitize: true`, `mergeOutput: false`)
    - Normalise raw output to `ExtractedMetadata`: map `latitude`/`longitude` to `GpsData`, map `DateTimeOriginal` to a JS `Date`, map `GPSImgDirection` to `gpsBearing`
    - Set any absent field to `undefined` — never fabricate a value
    - On `exifr.parse` throw, log a non-fatal console warning and set `extractionError`; do not throw
    - Extraction must complete within 2 000 ms for a single ≤ 10 MB photo
    - _Requirements: R4.1, R4.2, R4.6, R4.7_

  - [ ]* 4.5 Write property tests for extractor normalisation
    - **Property 5: Extractor normalisation preserves absent fields**
    - **Validates: Requirements R4.1, R4.2**
    - Co-locate in `src/modules/extractor.property.test.ts`

  - [x] 4.6 Implement `useExtraction` custom hook
    - Create `src/hooks/useExtraction.ts` that fires `exifr.parse` for each photo in `AppState.photos` with `extractionError` not yet set and `metadata === null`
    - Dispatch `EXTRACTION_DONE` on success or `EXTRACTION_ERROR` on failure for each photo
    - _Requirements: R4.1, R4.7_

  - [x] 4.7 Implement HEIC format checker
    - Create `src/modules/heicChecker.ts` checking file extension (case-insensitive `.heic` / `.heif`)
    - If the extension matches, run `Promise.race([createImageBitmap(file), timeout(5000)])` to probe codec support
    - Return `HeicSupport`: `'supported'`, `'unsupported'`, or `'timeout'` (treat timeout as unsupported)
    - _Requirements: R11.1, R11.2, R11.3, R11.4_

  - [x] 4.8 Integrate HEIC checker into upload pipeline
    - In `FileDropZone` (or `useExtraction`), call `heicChecker` before passing a HEIC file to the extractor
    - Display per-file error message per R11.3 when HEIC is unsupported or timed out
    - When HEIC is supported, process via the same extraction pipeline as JPEG
    - _Requirements: R11.2, R11.3, R11.4_

  - [x] 4.9 Implement sample photos loader
    - Add ten synthetic JPEG files to `src/assets/samples/` (sample_01.jpg … sample_10.jpg), each containing valid synthetic EXIF: GPS lat in [−90, 90], GPS lng in [−180, 180], ISO 8601 timestamp in [2000-01-01, today], non-empty camera make, non-empty camera model, bearing in [0, 359]
    - Create `src/assets/samples/sampleData.ts` exporting `SAMPLE_METADATA` (ten synthetic records matching the EXIF embedded in each JPEG) and `DEMO_INFERENCE`; add the `SampleRecord` type to `src/types/index.ts`; document the coordinates in `src/assets/samples/README.md`. The landing Leak Demo (19.7) reads this file
    - Create `src/modules/sampleLoader.ts` that `fetch`es each bundled asset, constructs a `File` and `Photo` object for each, and sets `source: 'sample'`
    - On load failure, throw an error so `EntryScreen` can display the "sample data unavailable" message
    - _Requirements: R3.1, R3.2, R3.3, R3.5, R15.6_

  - [ ]* 4.10 Write property tests for sample photo EXIF validity
    - **Property 4: Sample photos contain valid synthetic EXIF data**
    - **Validates: Requirements R3.5**
    - Co-locate in `src/modules/sampleLoader.property.test.ts`

  - [x] 4.11 Implement `SamplePhotosButton` and "Demo Data" indicator
    - Wire the existing stub `src/components/ui/SamplePhotosButton.tsx` (used in both the landing Hero and Final CTA) to the sample flow; do not recreate `EntryScreen.tsx`
    - On click, call `sampleLoader`; dispatch `PHOTOS_LOADED` with `isSampleSession: true`; on failure, display error message
    - In `MetadataTable` and inference display, render the shared `DemoDataBadge` (task 19.5) alongside every value when `isSampleSession` is true
    - _Requirements: R3.1, R3.2, R3.3, R3.4, R3.6_

  - [x] 4.12 Implement `MetadataTable` component with absent-field indicators
    - Create `src/components/photo/MetadataTable.tsx` rendering a row for each field (GPS, timestamp, camera make, camera model, bearing, AI fingerprint)
    - When a field value is `undefined`, render a "not found" indicator text; never render `undefined` or leave the cell empty
    - _Requirements: R4.3, R4.4, R4.5_

  - [ ]* 4.13 Write property tests for MetadataTable absent-field rendering
    - **Property 6: MetadataTable renders "not found" for every absent field**
    - **Validates: Requirements R4.3**
    - Co-locate in `src/components/photo/MetadataTable.property.test.ts`

- [ ] 5. Checkpoint — metadata engine
  - Confirm multi-file upload works, per-file warnings fire correctly, extraction runs and stores metadata, sample photos load with Demo Data badges, and MetadataTable shows "not found" for missing fields. Ask the user if any questions arise.

### Phase 2b — Landing Page Redesign

- [x] 19. Build the five-section landing page
  - [x] 19.1 Remove FlashlightOverlay completely
    - Delete `src/components/layout/FlashlightOverlay.tsx` and any test or CSS module for it
    - Remove the commented-out `TEMP (UI review)` import and element from `src/App.tsx`
    - Remove `SPOTLIGHT_RADIUS_PX` from `src/types/constants.ts` and the flashlight mention in `src/styles/reduced-motion.css`
    - Confirm a case-insensitive search for "flashlight" in `src/` returns no matches
    - _Requirements: R8.3_

  - [x] 19.2 Bundle fonts locally
    - Install `@fontsource/creepster`, `@fontsource/inter` and `@fontsource/jetbrains-mono`; import Creepster 400, Inter 400/500/600 and JetBrains Mono 400/500 in `src/main.tsx`
    - Remove the Google Fonts `@import url(...)` from `src/styles/theme.css`; keep the existing `--font-*` stacks
    - Add `src/styles/assetAudit.test.ts` asserting that `index.html` and every file in `src/styles/` contain no `http://` or `https://` URL
    - After `npm run build`, confirm `dist/` contains no `fonts.googleapis.com` or `fonts.gstatic.com` reference
    - _Requirements: R1.6_

  - [x] 19.3 Hide navigation until photos are loaded
    - In `AppShell` (`src/App.tsx`), render `SideNav` and `BottomNav` only when `state.photos.length > 0`, and add the 56 px bottom padding only when `BottomNav` is shown; keep `MuteToggle` on every screen
    - Create `src/components/layout/RequirePhotos.tsx` and wrap the Ghost Speaks, Map, Photo Grid, Photo Detail and Blind Ghost routes; redirect to `/` when no photos are loaded
    - Add a "Back to start" link to `PreventionGuideScreen` that shows while no photos are loaded
    - Unit tests: nav hidden with 0 photos and shown with 1 or more; redirect works; Prevention Guide reachable with 0 photos
    - _Requirements: R10.1, R13.4, R13.5, R13.6, R13.7_

  - [x] 19.4 Rework `ParticleCanvas` into layered cinematic fog
    - Keep the existing `src/components/particles/ParticleCanvas.tsx`; replace its drawing logic with the three-layer fog in design.md (Landing Page Design, Fog layers)
    - Fixed behind the whole landing page, `pointer-events: none`, `aria-hidden`; delta-timed movement; pause while `document.hidden`; device pixel ratio capped at 2; halve counts below 768 px
    - Reduced motion: draw one static frame and do not start the loop
    - Put new numeric values in `src/types/constants.ts`
    - _Requirements: R8.2, R8.8_

  - [x] 19.5 Create `DemoDataBadge` and the `--color-text-secondary` token
    - Create `src/components/ui/DemoDataBadge.tsx` with the visible text "Demo Data"
    - Add `--color-text-secondary: #9a9a9a` to `src/styles/theme.css` and move readable secondary text (entry subtitle, drop-zone hint) from `--color-text-dim` to it
    - _Requirements: R3.4, R15.7, R15.13_

  - [x] 19.6 Create the decorative `GhostEye` component
    - Create `src/components/ghost/GhostEye.tsx` with props `size`, `glow: 'red' | 'dim'` and `tracking`; always `aria-hidden="true"` and `focusable="false"`
    - With `tracking`, a fine pointer and no reduced motion, move the pupil toward the pointer through `requestAnimationFrame`, clamped to `EYE_PUPIL_MAX_OFFSET_PX = 8` in `src/types/constants.ts`; otherwise render it static
    - Unit tests: pupil offset never exceeds 8 px; no pointer listener is attached under reduced motion
    - _Requirements: R15.4, R15.5, R8.8_

  - [x] 19.7 Implement `HeroSection` and `LeakDemo`
    - Create `src/components/landing/HeroSection.tsx` per design.md: `GhostEye`, the `<h1>` title with red glow and reduced-motion-safe flicker, headline, description, `FileDropZone`, `SamplePhotosButton`, trust line, scroll cue to `#leak-demo`
    - Create `src/components/landing/LeakDemo.tsx` showing `SAMPLE_METADATA[0]` from `src/assets/samples/sampleData.ts`, its image, the five metadata rows and `DEMO_INFERENCE`, each with a `DemoDataBadge`
    - Create `src/hooks/useReveal.ts` (content stays visible unless `data-reveal="pending"` is set) and use it for the Leak Demo rows
    - Unit tests: six Demo Data badges; inference starts with "Inference:"; content visible when `IntersectionObserver` is undefined
    - _Requirements: R15.2, R15.3, R15.4, R15.6, R15.7, R15.12, R15.14_

  - [x] 19.8 Implement `HowItWorks`, `TrustSection` and `FinalCta`
    - `src/components/landing/HowItWorks.tsx`: ordered list of the three steps with one-sentence descriptions
    - `src/components/landing/TrustSection.tsx`: reuse `PrivacyBanner`; add the exact Google Maps disclosure sentence (privacy rule 5) and the Canvas caveat sentence (privacy rule 9)
    - `src/components/landing/FinalCta.tsx`: `FileDropZone variant="compact"`, `SamplePhotosButton`, link to `/prevention`, footer
    - _Requirements: R15.8, R15.9, R15.10, R15.11_

  - [x] 19.9 Compose `EntryScreen` as the five-section landing page
    - Update the existing `src/components/screens/EntryScreen.tsx` and `EntryScreen.module.css`: fog background, then Hero, Leak Demo, How It Works, Trust, Final CTA; max width 960 px; no horizontal scroll at 375 px
    - Unit tests: section order, exactly one `<h1>`, every section visible without pointer events, all controls reachable by keyboard
    - _Requirements: R15.1, R15.3, R15.13, R13.1_

  - [ ]* 19.10 Write Playwright tests for the landing page
    - Hero buttons visible without scrolling at 375 × 667 and 1280 × 720
    - No network request leaves the app's origin while on the landing page
    - With reduced motion emulated: fog static, eye static, all content visible
    - Co-locate in `e2e/landing.spec.ts`
    - _Requirements: R1.6, R8.8, R15.3_

  - [x] 19.11 Replace template branding with an Exifear logo
    - Design `public/favicon.svg` as a small red glowing ghost eye on near-black that stays legible at 16 px; add an `apple-touch-icon` PNG-free fallback via the same SVG where supported
    - Set the page title to "EXIFEAR — What your photos reveal", add a meta description and a dark `theme-color`
    - Delete the unused Vite/React template assets (`public/icons.svg`, `src/assets/vite.svg`, `src/assets/react.svg`) after confirming nothing references them
    - _Requirements: R8.1_

  - [x] 19.12 Credit the team in the landing footer
    - Add "Created by Khadijah Naveed & Tehreem Noor" to the `FinalCta` footer, styled to match the theme and readable (4.5:1)
    - _Requirements: R15.10_

- [ ] 20. Checkpoint — landing page
  - Confirm the flashlight code is gone, fonts load from the app's origin, navigation is hidden until photos load, the fog is layered and text stays legible, and all five sections render with Demo Data labels. Ensure `npm run build` and `npm test` pass. Ask the user if any questions arise.

---

### Phase 3 — Ghost Intelligence

- [x] 6. Implement inference engine
  - [x] 6.1 Implement Haversine distance utility and GPS clustering
    - Create `src/modules/inferenceEngine.ts` exporting `haversineMetres(a: GpsData, b: GpsData): number` and `cluster(photos: Photo[]): GpsCluster[]`
    - Implement the single-pass greedy centroid clustering algorithm from the design: iterate photos with GPS, assign to first cluster whose centroid is within 500 m (Haversine), recompute centroid on each addition, create new cluster otherwise
    - Discard clusters with fewer than 3 photos
    - Assign time-window labels: evening (local hour in {20–23, 0–7}) if > 50 % qualify; weekday (local hour 8–17, Mon–Fri) if > 50 % qualify; prefix every label with "Inference: "
    - Never use unqualified declarative phrases ("this is your home", "you live here", etc.)
    - Return empty array when fewer than 3 photos have GPS data
    - _Requirements: R6.1, R6.2, R6.3, R6.4, R6.5, R6.6_

  - [ ]* 6.2 Write property tests for GPS clustering
    - **Property 7: GPS clustering enforces the 3-photo minimum and 500 m radius**
    - **Validates: Requirements R6.1, R6.6**
    - Co-locate in `src/modules/inferenceEngine.property.test.ts`

  - [ ]* 6.3 Write property tests for time-window labelling
    - **Property 8: Evening time-window labelling is applied iff majority timestamps qualify**
    - **Property 9: Weekday time-window labelling is applied iff majority timestamps qualify**
    - **Validates: Requirements R6.2, R6.3**
    - Co-locate in `src/modules/inferenceEngine.property.test.ts`

  - [ ]* 6.4 Write property tests for inference label language
    - **Property 10: All inference labels use qualified language and bear the required prefix**
    - **Validates: Requirements R6.4, R6.5**
    - Co-locate in `src/modules/inferenceEngine.property.test.ts`

  - [x] 6.5 Implement `useInference` hook
    - Create `src/hooks/useInference.ts` that fires after all extractions complete, calls `inferenceEngine.cluster`, and dispatches `CLUSTERS_COMPUTED`
    - _Requirements: R6.1, R6.6_

- [x] 7. Implement story engine and ghost narration
  - [x] 7.1 Define story templates (≥ 8) and implement template selection
    - Create `src/modules/storyEngine.ts` with an exported `TEMPLATES: StoryTemplate[]` array of at least 8 templates
    - Include at least one template for each required condition: `gps_present`, `gps_absent`, `timestamps_present`, `camera_model_present`, `multiple_locations`, `no_metadata` (the remaining two templates may target any condition combination)
    - Implement `selectTemplate(photos: Photo[], clusters: GpsCluster[]): StoryTemplate`: build `ConditionSet`, score each template (count of matching conditions; disqualify templates with any unmet condition), select highest score, break ties by lexicographic `id` order
    - _Requirements: R7.1, R7.3, R7.4_

  - [ ]* 7.2 Write property tests for story template selection
    - **Property 11: Story template selection always picks the highest-scoring match**
    - **Validates: Requirements R7.1**
    - Co-locate in `src/modules/storyEngine.property.test.ts`

  - [x] 7.3 Implement placeholder substitution
    - Implement `substitute(template: StoryTemplate, photos: Photo[], clusters: GpsCluster[]): StoryResult` in `storyEngine.ts`
    - Replace `{{location}}`, `{{date}}`, `{{camera}}`, `{{inference}}` with real extracted values or designated fallback phrases ("an unknown place", "an unrecorded time", "an unknown device", "patterns in your movement")
    - After substitution, assert that no substring matching `\{\{[^}]+\}\}` remains
    - _Requirements: R7.2_

  - [ ]* 7.4 Write property tests for placeholder substitution
    - **Property 12: Story substitution leaves no visible placeholders and fills absences with fallbacks**
    - **Validates: Requirements R7.2**
    - Co-locate in `src/modules/storyEngine.property.test.ts`

  - [x] 7.5 Implement `useStory` hook
    - Create `src/hooks/useStory.ts` that fires after `CLUSTERS_COMPUTED`, calls `selectTemplate` then `substitute`, and dispatches `STORY_GENERATED`
    - _Requirements: R7.1, R7.2_

  - [x] 7.6 Implement `GhostCharacter` SVG component and `GhostSpeaksScreen`
    - Create `src/components/ghost/GhostCharacter.tsx` as an animated SVG ghost with a walk cycle; the cycle plays while story text is being revealed and idles (paused) within 1 second of the reveal completing; closes eyes on `cleanStatus === 'done'`
    - Create `src/components/screens/GhostSpeaksScreen.tsx` with `<GhostCharacter />` and `<StoryReveal />` (typewriter text reveal at ~40 chars/s)
    - Respect `Reduced_Motion`: disable displacement animations > 2 px
    - Reuse the eye artwork from `GhostEye` (task 19.6) for the ghost's eyes where practical
    - _Requirements: R7.5, R8.8, R9.4_

  - [x] 7.7 Implement photo grid with glowing-eye indicators
    - Create `src/components/photo/PhotoThumbnail.tsx`: render a red glowing-eye indicator when the photo has GPS data; render an eye indicator at 30 % opacity when it lacks GPS data
    - Create `src/components/screens/PhotoGridScreen.tsx` listing all loaded photo thumbnails
    - Render both indicators with `GhostEye` (task 19.6) using `glow="red"` or `glow="dim"` and `tracking={false}`
    - Trigger the `gps_hover` sound effect on GPS indicator hover
    - _Requirements: R8.4, R8.5, R8.6_

  - [x] 7.8 Add offline place-name lookup
    - Bundle a compact city list (GeoNames-derived, population >= 100k, CC BY 4.0, attribution shown in the app) under `src/assets/places/`; never call an online geocoder
    - Create `src/modules/placeNames.ts` (pure): `nearestPlace(gps)` returns `{ name, country, distanceKm }` for the nearest city within 50 km, otherwise `undefined`
    - Use it for `{{location}}` in the story ("near Chicago, United States"), falling back to coordinates and then to "an unknown place"; show the place name in the Leak Demo and `MetadataTable` GPS rows
    - Update requirements.md, design.md and privacy-security.md to cover local place-name lookup
    - _Requirements: R1.2, R5.3, R7.2_

  - [x] 7.9 Add Google Geocoding API v4 reverse geocoding
    - Create `src/modules/geocoder.ts`: GET `https://geocode.googleapis.com/v4/geocode/location/{lat},{lng}` with the key from `VITE_GOOGLE_MAPS_API_KEY` and a field mask; send only latitude and longitude
    - Ask the user before the first request; cache results and share in-flight requests per rounded coordinate; handle loading, success, no results, error, timeout, missing key and declined consent
    - Show the best returned location (landmark, street, neighbourhood, city) in `MetadataTable` and the story; keep coordinates and the offline city name as fallbacks; never invent a location
    - Keep the key out of Git (`.env.local`, `.env.example`, `.gitignore`); update requirements.md, design.md, privacy-security.md and architecture.md
    - _Requirements: R1.2, R4.4, R5.3, R7.2, R16_

  - [x] 7.10 Generate horror sounds with Web Audio and wire the mute toggle
    - Synthesise the sounds in code with the Web Audio API (no audio files, no network): an ambient drone on the landing page, a whisper for GPS hover, a low rumble when analysis finishes
    - Connect `isMuted` to the master gain; start the AudioContext on the first user gesture (the unmute click); sounds stay muted by default
    - Play `entry_load` once on unmute while on the landing page, `gps_hover` on GPS indicator hover, `analysis_done` once after extraction finishes
    - Respect reduced motion for any visual sound cues; never call console.error
    - _Requirements: R8.6, R8.7_

  - [x] 7.11 Make the synthesised sounds genuinely horrifying
    - Move the drone into the range small speakers can play (110-440 Hz) with dissonant intervals, add a generated reverb, a slow heartbeat, distant metallic scrapes and a detuned music-box motif
    - Redesign the entry, whisper and rumble cues; keep everything synthesised, local, muted by default and stopped on mute
    - _Requirements: R8.6, R8.7_

  - [x] 7.12 Replace the synthesised drone with the bundled recorded ambience
    - Play `src/assets/sounds/ambience.mp3` (Pixabay Content License, bundled, same origin) as a seamless loop through the master gain after the first unmute; fade in and out; muted by default
    - Remove the synthesised pad, wind, sub and heartbeat layers that sound like a fan; keep the short cues (entry, whisper, rumble) quieter on top
    - _Requirements: R8.6, R8.7_

- [ ] 8. Checkpoint — ghost intelligence
  - Confirm story engine selects the correct template, all placeholders are substituted, ghost animates during reveal and idles after, inference labels appear on the detail view, eye indicators display correctly on the grid, and all property tests pass. Ask the user if any questions arise.

---

### Phase 4 — Map and Details

- [x] 9. Implement interactive map and photo detail view
  - [x] 9.1 Implement map notice modal
    - Create `src/components/ui/MapNoticeModal.tsx` informing the user that the map is loaded from Google Maps and that the approximate area being viewed is revealed to Google
    - Show the modal once, the first time the user navigates to the Map screen, before any tile request is issued
    - Dispatch `MAP_NOTICE_ACK` on dismissal; defer `MapView` mounting until acknowledged
    - _Requirements: R1.4_

  - [x] 9.2 Implement `MapView` with clustering
    - Mount `MapView` inside the `data-testid="map-mount"` region of `MapScreen` (rendered only after map notice acknowledgement)
    - Create `src/components/map/MapView.tsx` using Google Maps via `@googlemaps/js-api-loader` (`setOptions` + `importLibrary`), loaded only after acknowledgement; show an error with a link to `/photos` if loading or the key fails
    - Cluster markers with `MarkerClusterer` from `@googlemaps/markerclusterer`; a clustered marker displays the count of overlapping photos when two or more share identical GPS coordinates
    - Support pan and zoom levels 0–21
    - If all photos lack GPS data, render no map and display the "no location data found" informational message instead
    - _Requirements: R5.1, R5.2, R5.4, R5.5, R5.6_

  - [x] 9.3 Implement `PhotoMarker` and `MarkerDetailPanel`
    - No separate `PhotoMarker` component: markers (one per GPS-tagged photo) are created inside `src/components/map/MapView.tsx`
    - Create `src/components/map/MarkerDetailPanel.tsx` opening on marker click, showing: photo preview, GPS coordinates, timestamp, camera make and model, the Google place name (`photo.geocode.label` and `formattedAddress` when `status === 'success'`, "Looking up the place…" while loading, "Place name unavailable" on error or timeout, "Google found no address for this spot." for no results) with the offline city line as fallback for error, timeout, unconfigured, declined or absent lookups, plus any inference; replace existing open panel content with newly selected photo's data
    - _Requirements: R5.3_

  - [x] 9.4 Implement `PhotoDetailScreen`
    - Create `src/components/screens/PhotoDetailScreen.tsx` displaying `<MetadataTable />`, `<AiFingerprintBadge />` (placeholder for Phase 7), and `<InferenceList />` (shows "Inference: …" labels for the photo's cluster, or nothing when fewer than 3 GPS photos exist)
    - _Requirements: R4.4, R4.5, R6.6_

  - [x] 9.5 Wire map trigger sound
    - In `PhotoGridScreen` or via `AppContext`, trigger the `analysis_done` sound once after all extractions complete
    - _Requirements: R8.6_

  - [x] 9.8 Google Maps with map, satellite, hybrid and terrain views
    - Use `GoogleMapView` (Maps JavaScript API) when `VITE_GOOGLE_MAPS_API_KEY` is set; add map / satellite / hybrid / terrain switching; keep markers, clustering and the marker panel
    - Without a key, or if Google fails to load, the Map screen explains it and links to the photo grid
    - Update requirements, design, privacy rules, architecture and the Netlify CSP for Google Maps
    - _Requirements: R1.4, R1.7, R5.1-R5.6_

  - [x] 9.9 Make Google Maps the only map provider, add the Apache 2.0 licence and a full README
    - Remove the alternative map provider, its packages, notice text, CSP entries and every reference in code, tests and docs; without a key the Map screen explains that a Google Maps key is required
    - Add `LICENSE` (Apache 2.0) and `NOTICE` (Copyright 2026 Khadijah Naveed); set `license` in package.json; rewrite README.md
    - _Requirements: R1.4, R1.7, R5.4_

- [ ] 10. Checkpoint — map and details
  - Confirm the Google Maps notice fires before first tile load, map renders all GPS-tagged photos with correct clustering, detail panel opens on marker click, non-GPS photos show "No location data", and inference labels appear only when ≥ 3 GPS photos cluster. Ask the user if any questions arise.

---

### Phase 5 — Blind the Ghost

- [x] 11. Implement Canvas metadata cleaning pipeline
  - [x] 11.1 Implement `cleaner` module
    - Create `src/modules/cleaner.ts` implementing the five-step pipeline from the design: `createImageBitmap` → `OffscreenCanvas` → `drawImage` → `convertToBlob` (JPEG 0.92 for JPEG sources, PNG for PNG sources); returns `CleanResult` and never throws
    - Generate download filename as `<basename>-clean.<ext>` (lowercase extension); filenames without extension use the output extension, never a trailing dot
    - The module does not dispatch; the `useCleaner` hook (11.4) dispatches `CLEAN_DONE` / `CLEAN_ERROR` and creates the object URL
    - _Requirements: R9.1, R9.3_

  - [ ]* 11.2 Write property tests for Canvas clean pipeline
    - **Property 13: Canvas clean pipeline strips metadata (round-trip property)**
    - **Validates: Requirements R9.1**
    - Co-locate in `src/modules/cleaner.property.test.ts`

  - [ ]* 11.3 Write property tests for clean filename generation
    - **Property 14: Clean filename follows the [original-filename]-clean.[ext] convention**
    - **Validates: Requirements R9.3**
    - Co-locate in `src/modules/cleaner.property.test.ts`

  - [x] 11.4 Implement `useCleaner` hook
    - Create `src/hooks/useCleaner.ts` with `cleanPhoto(id: string)` and `cleanAll()` functions
    - Dispatch `CLEAN_START` before each clean operation and `CLEAN_DONE` / `CLEAN_ERROR` on completion
    - _Requirements: R9.2, R9.6_

  - [x] 11.5 Implement `BlindGhostScreen` with individual and bulk clean UI
    - Create `src/components/photo/CleanPhotoCard.tsx` per-photo card showing: in-progress indicator while `cleanStatus === 'pending'`, download link when `cleanStatus === 'done'`, error message when `cleanStatus === 'error'`; never label a photo clean until the encode-and-download step completes
    - Create `src/components/screens/BlindGhostScreen.tsx` with `<BulkCleanButton />` triggering `cleanAll()`, listing all `<CleanPhotoCard />`s, and displaying per-photo error indicators when bulk clean partially fails
    - Display the Canvas-cleaning caveat warning (non-standard / steganographic data may remain)
    - _Requirements: R9.2, R9.5, R9.6, R9.7, R9.8, R9.9_

  - [x] 11.6 Wire ghost eye-closing animation on successful clean
    - In `GhostCharacter`, watch for any `photo.cleanStatus === 'done'` transition in `AppState` and play the eye-closing animation
    - _Requirements: R9.4_

- [ ] 12. Checkpoint — Blind the Ghost
  - Confirm individual clean downloads a metadata-free JPEG/PNG with correct filename, bulk clean handles partial failure correctly, in-progress indicators show during processing, ghost closes eyes on clean, and Canvas caveat warning is visible. Ask the user if any questions arise.

---

### Phase 6 — Prevention Guide

- [x] 13. Implement Prevention Guide screen
  - [x] 13.1 Implement `PlatformTabs` with Android and iPhone steps
    - Create `src/components/ui/PlatformTabs.tsx` with an Android tab (default) and an iPhone tab
    - Create `src/components/screens/PreventionGuideScreen.tsx` using `PlatformTabs`
    - Each tab must contain: numbered plain-language steps (≤ 100 chars each) for disabling GPS location tagging in the platform's default camera app; numbered steps for navigating to app permission settings and revoking the camera app's location permission
    - Android tab must be shown by default when the screen is opened
    - _Requirements: R10.1, R10.2, R10.3, R10.4_

  - [x] 13.2 Verify no device permission requests are made
    - Audit all code paths to confirm the app never calls `navigator.geolocation`, `navigator.mediaDevices`, or any permission API during app use
    - _Requirements: R10.5_

  - [x] 13.3 Ensure Prevention Guide is reachable within 2 taps from any screen
    - Confirm `BottomNav` and `SideNav` both include a direct link to `PreventionGuideScreen`
    - Confirm the landing Final CTA links to the Prevention Guide, and the guide shows a "Back to start" link while no photos are loaded
    - _Requirements: R10.1_

- [ ] 14. Checkpoint — Prevention Guide
  - Confirm Android tab is default, all steps are present and within character limit, no location/camera permissions are requested, and the guide is reachable in ≤ 2 taps. Ask the user if any questions arise.

---

### Phase 7 — Optional Features

- [x] 15. Implement C2PA / XMP AI fingerprint inspection
  - [x] 15.1 Implement `c2paInspector` module
    - Create `src/modules/c2paInspector.ts` with the `AI_TOOL_PATTERNS` array and `SCANNED_FIELDS` list from the design
    - Implement `inspectAiFingerprint(metadata: ExtractedMetadata): AiFingerprintResult`:
      - If `c2paClaimPresent` is `true`, return `status: 'detected'` with `detectedFields: [{ field: 'c2pa:claim', value: 'present' }]`
      - Otherwise scan `xmp:CreatorTool`, `dc:description`, `photoshop:History` against each pattern; collect hits
      - Return `status: 'detected'` with all hit fields, or `status: 'not_detected'`; on parse failure return `status: 'error'`
    - _Requirements: R12.1, R12.2, R12.3, R12.5_

  - [ ]* 15.2 Write property tests for C2PA inspector
    - **Property 15: C2PA / XMP inspector detects AI tool patterns across all scanned fields**
    - **Validates: Requirements R12.1, R12.2, R12.3**
    - Co-locate in `src/modules/c2paInspector.property.test.ts`

  - [x] 15.3 Implement `AiFingerprintBadge` component and wire inspection into pipeline
    - Create `src/components/photo/AiFingerprintBadge.tsx` rendering:
      - "AI Fingerprint Detected" with field names and values when `status === 'detected'`
      - "No AI fingerprint detected" when `status === 'not_detected'`
      - "AI fingerprint inspection could not be completed" when `status === 'error'`
      - For every status, also render the disclosure text (absence ≠ not AI-generated; presence ≠ AI-generated)
    - Add `c2paInspector` call in `useExtraction` after extraction completes; dispatch `AI_FINGERPRINT_DONE` (already done in 15.1; only the badge remains)
    - _Requirements: R12.2, R12.3, R12.4, R12.5_

  - [ ]* 15.4 Write property tests for AI fingerprint disclosure rendering
    - **Property 16: AI fingerprint disclosure is rendered for every inspection result**
    - **Validates: Requirements R12.4**
    - Co-locate in `src/components/photo/AiFingerprintBadge.property.test.ts`

  - [x] 15.5 Make photo details and the AI fingerprint check visible
    - Add a "View details" button to every photo grid card; make Ghost Speaks thumbnails link to `/photos/:id`; show the Ghost Speaks next-step buttons immediately, not only after the story finishes
    - Add a "Scan for AI fingerprints" button on the Photo Grid (all photos) and on the photo detail screen (one photo) that re-runs the inspection with a visible scanning state
    - Show an AI scan summary on the grid and the AI status on every card (none found, marker found, check failed)
    - _Requirements: R4.4, R12.2, R12.3, R12.5_

- [ ] 16. Checkpoint — C2PA inspection
  - Confirm all five AI tool name patterns trigger detection, C2PA claim presence alone triggers detection, `status: 'error'` renders the error notice without either positive/negative badge, and disclosure text is present for all three statuses. Ask the user if any questions arise.

---

### Phase 8 — QA and Deployment

- [ ] 17. Final build verification and no-error audit
  - [ ] 17.1 Verify zero TypeScript type errors on `vite build`
    - Run `vite build` and confirm exit code 0 with zero TypeScript errors reported
    - Fix any remaining type errors; re-run until clean
    - _Requirements: R14.5_

  - [ ] 17.2 Audit for unhandled promise rejections and `console.error` output
    - Run the full upload → extract → map → clean pipeline in the browser developer console
    - Confirm zero unhandled promise rejections and zero `console.error` calls during the pipeline
    - _Requirements: R14.4_

  - [x] 17.3 Add Netlify / Vercel deployment config
    - Create `netlify.toml` (or `vercel.json`) with build command `npm run build`, publish directory `dist`, and a redirect rule routing all paths to `index.html` for SPA routing
    - Confirm the build artefact in `dist/` loads correctly when served from the config's publish directory

  - [ ] 17.4 Run all property tests and confirm all pass
    - Execute `npm test` (Vitest) and confirm every `*.property.test.ts` file passes all 16 properties
    - _Requirements: R14.1_

  - [ ]* 17.5 Write Playwright integration tests
    - Full upload → extract → map → clean pipeline with one real JPEG
    - Google Maps notice appears before first tile load; tiles load after dismissal
    - Mute toggle state persists across screen transitions
    - Sample photos load and show "Demo Data" indicator on every metadata field value
    - SideNav and BottomNav are hidden before photos load; photo screen URLs redirect to `/`
    - Co-locate in `tests/integration/` directory

- [ ] 18. Final checkpoint — ship
  - Ensure `npm run build` exits 0, `npm test` passes all suites, no console errors during full pipeline, deployment config is present. Ask the user if any final questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; all 16 correctness properties have an associated `*` task.
- Each task references specific requirements (R1–R14) for traceability.
- Property tests (fast-check) are co-located with the modules they test in `*.property.test.ts` files and tagged `// Feature: exifear, Property N: <text>`.
- Checkpoints enforce incremental validation and prevent silently broken phases from propagating.
- The `cleaner` round-trip property (Property 13) requires a real JPEG with EXIF present; use one of the synthetic sample files from `src/assets/samples/`.
- All processing remains browser-local; never introduce a server call, API proxy, or cloud function.
- Phase 2b (tasks 19 and 20) was added for the landing redesign. Its numbers are out of sequence so that existing task IDs stay stable.

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["0.1", "0.2", "0.3"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "2.4", "2.5"] },
    { "id": 3, "tasks": ["4.1", "4.4", "4.7", "4.9", "19.1", "19.2", "19.3", "19.4", "19.5", "19.6"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.5", "4.8", "4.10", "4.12", "19.7"] },
    { "id": 5, "tasks": ["4.6", "4.11", "4.13", "19.8"] },
    { "id": 6, "tasks": ["6.1", "7.1", "19.9"] },
    { "id": 7, "tasks": ["6.2", "6.3", "6.4", "6.5", "7.2", "7.3", "19.10"] },
    { "id": 8, "tasks": ["7.4", "7.5", "7.6", "7.7"] },
    { "id": 9, "tasks": ["9.1", "9.4", "13.1", "13.2", "13.3"] },
    { "id": 10, "tasks": ["9.2", "9.3", "9.5"] },
    { "id": 11, "tasks": ["11.1", "11.4"] },
    { "id": 12, "tasks": ["11.2", "11.3", "11.5", "15.1"] },
    { "id": 13, "tasks": ["11.6", "15.2", "15.3"] },
    { "id": 14, "tasks": ["15.4", "17.1", "17.2", "17.3"] },
    { "id": 15, "tasks": ["17.4", "17.5"] }
  ]
}
```
