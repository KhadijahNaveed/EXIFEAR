# Privacy and Security Rules

These rules are non-negotiable. Any change that would violate them must be explicitly rejected by code review and the Kiro privacy hook.

## Core Invariant: No Photo Data Leaves the Browser
1. Photo binary data, file names, extracted EXIF fields, and inferred location labels must never be passed to `fetch()`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon()`, or any equivalent outbound channel. The only exception is rule 13: a photo's GPS latitude and longitude (and nothing else) may go to Google Geocoding v4 after the user consents.
2. The only permitted outbound network requests are (a) the Google Maps JavaScript API script and its map tiles, loaded by `src/components/map/` through `@googlemaps/js-api-loader` only after the user has acknowledged the map disclosure notice, and (b) Google Geocoding API v4 reverse lookups of latitude and longitude made by `src/modules/geocoder.ts`, only after the user chose "Reveal place names". The Landing_Page makes neither.
2a. Every other asset (fonts, icons, images, sounds, scripts, stylesheets) must be bundled with the app and served from its own origin. Never reference Google Fonts, a CDN, or any remote URL in HTML, CSS, or code. The single exception is the Google Maps JavaScript API, loaded at runtime by the loader package on the Map screen only (never from `index.html`, never on the Landing_Page). Fonts come from the `@fontsource/*` packages. After `npm run build`, `dist/` must contain no `fonts.googleapis.com` or `fonts.gstatic.com` reference.
3. If `exifr`, Canvas, or FileReader throws an error, the error handler must display a local message via the reducer. It must not make a network call or log sensitive data to an external service.

## Map Disclosure
4. The map notice modal must be shown and dismissed by the user before the Google Maps script or any map tile is requested. `MapView` must not be mounted until the user clicks "I understand."
5. The disclosure text must include: "The map is loaded from Google Maps. This reveals the approximate area you are viewing to Google."

## Sample Data
6. All GPS coordinates in the ten bundled sample photos must be synthetic. Use coordinates that do not correspond to any private residential address. Document the chosen coordinates in `src/assets/samples/README.md`.
7. Sample data must be clearly identified in the UI with a "Demo Data" badge on every field and inference that derives from it. This includes the Leak Demo on the landing page, which must use only the synthetic records in `src/assets/samples/sampleData.ts`.

## Canvas Cleaning Caveat
8. A photo must not be labelled "clean" or offered for download until `canvas.convertToBlob()` (or `toBlob`) resolves successfully.
9. Every cleaned photo's download UI must display: "Standard EXIF metadata has been removed. This process cannot guarantee removal of steganographic content or non-standard metadata."

## Inference Labelling
10. The inference engine must never produce output containing the phrases "your home", "you live at", "your workplace", or "your school" as bare declarative statements. Every inference must be prefixed with "Inference:" and use qualified language (e.g., "you may spend…").

## console.error Rule
11. `console.error` must not be called in any module. Use the `dispatch({ type: 'SET_ERROR', … })` reducer action instead. Errors that surface to `console.error` during the full export pipeline constitute a failing test.

## Dependency Rule
12. Never add a dependency that sends data to an external server (analytics, error tracking, AI APIs), or that loads assets from a remote host at runtime. Check new `npm install` additions against this rule before committing. The `@fontsource/*` packages are allowed because they ship font files locally.

## Reverse Geocoding
13. Offline place names come from the bundled dataset in `src/assets/places/` via `placeNames`. Real place names may come from Google Geocoding API v4 (`https://geocode.googleapis.com/v4/geocode/location/{lat},{lng}`) only through `geocoder.ts`, only after `geocodeConsent === 'granted'`, sending only the rounded latitude and longitude plus key, field mask and language (no body, file name, timestamp or camera data). Never send coordinates to any other geocoding service or host. The API key comes only from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` (`.env.local`, git-ignored); never put a key in source, docs, tests or logs. A `VITE_` key is public in the bundle, so it must be restricted in Google Cloud Console. Dev-only data packages (e.g. `all-the-cities`) must not be imported at runtime.
