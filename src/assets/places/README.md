# Offline place names

`cities.json` holds world cities as `[name, country, lat, lng]` arrays (coordinates rounded to 3 decimals). It is bundled with the app and loaded by `src/modules/placeNames.ts`; no geocoding service is ever contacted.

- Source: [GeoNames](https://www.geonames.org/) (CC BY 4.0), via the `all-the-cities` npm package (dev dependency only, never imported at runtime).
- Filter: population >= 100,000. Country codes are converted to English names with `Intl.DisplayNames`.
- Regenerate: `npm install` then `node scripts/build-places.mjs`.
- Attribution "Place names © GeoNames (CC BY 4.0)" is shown in the landing page footer.
