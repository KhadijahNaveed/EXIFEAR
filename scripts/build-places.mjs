// Build-time only: derives src/assets/places/cities.json from all-the-cities (GeoNames, CC BY 4.0).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const cities = require('all-the-cities');
const MIN_POPULATION = 100000;
const regions = new Intl.DisplayNames(['en'], { type: 'region' });

const round3 = (n) => Math.round(n * 1000) / 1000;
const rows = cities
  .filter((c) => c.population >= MIN_POPULATION)
  .map((c) => {
    let country = c.country;
    try {
      country = regions.of(c.country) ?? c.country;
    } catch {
      /* keep the code */
    }
    return [c.name, country, round3(c.loc.coordinates[1]), round3(c.loc.coordinates[0])];
  });

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/assets/places/cities.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(rows));
console.log(`Wrote ${rows.length} cities to ${out}`);
