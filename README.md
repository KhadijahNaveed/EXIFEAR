# EXIFEAR

![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Built with Kiro](https://img.shields.io/badge/Built%20with-Kiro-8a2be2)

> *Your photos are talking. Find out what they're saying.*

Every photo you share can carry hidden metadata: GPS position, capture time, camera model, even traces of AI generation. EXIFEAR is a haunted web app that reads that metadata in your browser, lets a ghost tell you the story it reveals, shows where your photos were taken, and then helps you strip the metadata before you share them.

Photos are processed locally. See [Privacy](#privacy) for the two places where data can reach Google, both opt-in.

## Features

- **The Ghost Speaks.** A ghost narrates a story built only from the metadata found in your photos. Story text is generated locally from templates, with no AI service involved.
- **Cautious inference.** When three or more GPS photos cluster, the app offers labelled guesses about places you may spend time. Every one starts with "Inference:" and uses qualified wording.
- **Google Maps.** Photos with GPS data appear as clustered markers on Google Maps, with map, satellite, hybrid and terrain views and a detail panel per marker. Without a key, or if the map fails to load, the Map screen says so and the rest of the app keeps working.
- **Photo grid and details.** A grid of every photo, with a glowing red eye for photos that carry GPS data and a dimmed eye for those that don't. The detail screen shows a metadata table and the inferences for that photo.
- **AI fingerprint scan.** Checks C2PA content credentials, IPTC and XMP fields and PNG text chunks for signs a photo was made or edited with AI tools.
- **Blind the Ghost.** Re-draws selected photos through a canvas to remove standard EXIF metadata, then downloads the cleaned copies. Each download carries a caveat: standard EXIF is removed, but steganographic content and non-standard metadata can't be guaranteed gone.
- **Prevention Guide.** Step-by-step advice for turning off location tagging and removing metadata before sharing, reachable without loading any photos.
- **Sound and atmosphere.** Layered fog on a canvas, a Ghost Eye that follows the pointer on the landing page, ambient audio and a mute toggle. Motion respects `prefers-reduced-motion`.
- **Sample photos.** Ten bundled photos with synthetic data let you try everything without uploading your own.

## Privacy

**Stays in your browser:** photo files, file names, EXIF/XMP/IPTC fields, C2PA data, inferences, stories and cleaned images. None of it is sent to a server, and the app has no analytics or error tracking.

**What can go to Google, and when:**

| What | When | What is sent |
|---|---|---|
| Google Maps script and tiles | Only on the Map screen, after you click "I understand" on the notice: "The map is loaded from Google Maps. This reveals the approximate area you are viewing to Google." | The usual map requests for the area you view |
| Google Geocoding API (reverse lookup) | Only after you choose "Reveal place names", and only when a key that allows it is configured | Rounded latitude and longitude of each GPS photo, plus the key. No file names, timestamps or camera data. |

The landing page makes neither request. Fonts, sounds and images are bundled and served from the app's own origin.

Offline city names ("near Chicago, United States") come from a bundled [GeoNames](https://www.geonames.org) dataset, so they work without any network call.

## Tech stack

| Area | Technology |
|---|---|
| UI | React 19, React Router, CSS modules |
| Language and build | TypeScript (strict), Vite |
| Metadata | [exifr](https://github.com/MikeKovarik/exifr), custom C2PA/JUMBF and PNG chunk parsing |
| Map | Google Maps JavaScript API via `@googlemaps/js-api-loader`, `@googlemaps/markerclusterer` |
| State | `useReducer` and React context |
| Graphics and audio | Canvas 2D (fog, cleaning), Web Audio API |
| Fonts | `@fontsource` Creepster, Inter, JetBrains Mono (bundled) |
| Tests | Vitest, Testing Library, fast-check |
| Hosting | Netlify |

## Getting started

You need Node 20.19 or newer.

```bash
npm install
cp .env.example .env.local     # then set VITE_GOOGLE_MAPS_API_KEY
npm run dev
```

Other commands:

```bash
npm test          # run the Vitest suite once
npm run build     # type-check and build to dist/
```

On Windows PowerShell, run `npm.cmd` and `npx.cmd` instead of `npm` and `npx` if script execution is blocked.

The app runs without a key. The map then shows an explanation, and place names use the offline dataset.

## Google Maps key setup

1. In Google Cloud Console, create or choose a project and enable the **Maps JavaScript API**. Enable the **Geocoding API** too if you want real place names.
2. Create an API key.
3. Restrict it by **HTTP referrer**: `http://localhost:5173/*` for development and `https://<your-site>.netlify.app/*` for production.
4. Restrict it by **API** to the services you enabled.
5. Put the key in `.env.local` as `VITE_GOOGLE_MAPS_API_KEY`. This file is git-ignored.

A `VITE_` variable is embedded in the client bundle, so the key is public. The referrer and API restrictions are what protect it.

## Deploying to Netlify

1. In Netlify choose **Add new site → Import from Git** and connect the repository. `netlify.toml` provides the build command (`npm run build`), the publish directory (`dist`), Node 22, the SPA redirect and the security headers, including a Content Security Policy that allows only the Google hosts the map needs.
2. Under **Site configuration → Environment variables**, set `VITE_GOOGLE_MAPS_API_KEY`, then redeploy. Vite reads the key at build time.
3. Add your Netlify domain to the key's HTTP referrer restrictions in Google Cloud Console.

## Built with Kiro

EXIFEAR was built spec-first with [Kiro](https://kiro.dev). The `.kiro/` folder holds the working material:

```
.kiro/
  specs/exifear/
    requirements.md   EARS-style requirements with acceptance criteria
    design.md         architecture, modules, and 16 correctness properties
    tasks.md          the phased implementation plan
  steering/           architecture, privacy-security, visual-identity, testing-workflow
  hooks/              ts-typecheck and privacy-scanner agent hooks
```

- **Specs.** Requirements are written in EARS form, the design defines correctness properties, and tasks trace back to requirement numbers.
- **Steering files.** Always-on rules keep module boundaries, the privacy invariants (no photo data leaves the browser), the visual identity and the testing workflow consistent across every session.
- **Agent hooks.** A TypeScript check hook and a privacy scanner hook (backed by `scripts/privacy-check.js`) catch type errors and outbound-request mistakes as files change.
- **Property-based tests.** fast-check tests validate the correctness properties from the design, such as inference labelling and story substitution.

## Project structure

```
src/
  assets/       sample photos and synthetic data, offline places, ambience
  components/   landing, screens, map, ghost, particles, photo, layout, ui
  context/      app state, sound and reduced-motion contexts
  hooks/        extraction, cleaning and other side-effect hooks
  modules/      extractor, inferenceEngine, storyEngine, cleaner,
                c2paInspector, geocoder, placeNames, soundSystem, sampleLoader
  styles/       theme, global and reduced-motion CSS
  types/        shared types and constants
scripts/        sample generation, places build, privacy check
```

## Testing

```bash
npm test
```

Tests sit next to the code they cover. Unit tests cover the modules and components, and property-based tests use fast-check. Before committing, `npm run build` must pass with zero TypeScript errors.

## Credits

Created by Khadijah Naveed & Tehreem Noor for Kiroween 2026.

- Place names: [GeoNames](https://www.geonames.org), licensed CC BY 4.0.
- Background ambience: Pixabay, under the Pixabay Content License.
- Fonts: Creepster, Inter and JetBrains Mono through `@fontsource`, licensed under the SIL Open Font License 1.1.

## License

Licensed under the Apache License, Version 2.0. Copyright 2026 Khadijah Naveed. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
