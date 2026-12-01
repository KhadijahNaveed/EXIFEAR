/**
 * One-off generator for the ten synthetic sample JPEGs in src/assets/samples/.
 *
 * Run: node scripts/generate-samples.mjs
 *
 * Dependency-free: it contains a tiny baseline grayscale JPEG encoder
 * (DC-only 8x8 blocks, which gives a soft, blocky, dark atmospheric look)
 * and a hand-written little-endian EXIF writer. Nothing here is imported by
 * app code. All coordinates are synthetic public-place locations
 * (see src/assets/samples/README.md). Keep SAMPLES in sync with sampleData.ts.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = path.join(__dirname, '..', 'src', 'assets', 'samples');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const WIDTH = 640;
const HEIGHT = 480;

// ts is EXIF format "YYYY:MM:DD HH:MM:SS" (local, no timezone).
const SAMPLES = [
  // Work-like cluster: Chicago plaza, weekday daytime
  { make: 'Canon', model: 'EOS R6', lat: 41.8826, lng: -87.6226, bearing: 45, ts: '2024:03:04 09:12:00' },
  { make: 'Canon', model: 'EOS R6', lat: 41.8832, lng: -87.6219, bearing: 90, ts: '2024:03:05 12:40:00' },
  { make: 'Canon', model: 'EOS R6', lat: 41.8821, lng: -87.6231, bearing: 180, ts: '2024:03:06 15:05:00' },
  { make: 'Canon', model: 'EOS R6', lat: 41.8829, lng: -87.6224, bearing: 270, ts: '2024:03:07 08:30:00' },
  // Home-like cluster: Brooklyn waterfront park, evenings / early morning
  { make: 'Apple', model: 'iPhone 14 Pro', lat: 40.7003, lng: -73.9967, bearing: 10, ts: '2024:03:04 21:15:00' },
  { make: 'Apple', model: 'iPhone 14 Pro', lat: 40.701, lng: -73.9959, bearing: 120, ts: '2024:03:05 22:02:00' },
  { make: 'Apple', model: 'iPhone 14 Pro', lat: 40.6998, lng: -73.9972, bearing: 215, ts: '2024:03:09 20:45:00' },
  { make: 'Apple', model: 'iPhone 14 Pro', lat: 40.7007, lng: -73.9964, bearing: 300, ts: '2024:03:10 06:50:00' },
  // Travel photos
  { make: 'Sony', model: 'ILCE-7M4', lat: 37.7694, lng: -122.4862, bearing: 75, ts: '2024:03:16 13:20:00' },
  { make: 'Fujifilm', model: 'X-T5', lat: 35.6717, lng: 139.6949, bearing: 330, ts: '2024:04:02 16:10:00' },
];

// ── EXIF writer ──────────────────────────────────────────────────────────────

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const ascii = (s) => Buffer.from(s + '\0', 'latin1');
const rationals = (pairs) => Buffer.concat(pairs.map(([n, d]) => Buffer.concat([u32(n), u32(d)])));

function dmsRationals(dd) {
  const abs = Math.abs(dd);
  const deg = Math.floor(abs);
  const minFull = (abs - deg) * 60;
  const min = Math.floor(minFull);
  const sec = Math.round((minFull - min) * 60 * 10000);
  return rationals([[deg, 1], [min, 1], [sec, 10000]]);
}

// type ids: 2 ASCII, 4 LONG, 5 RATIONAL
function buildExif(s) {
  const ifd0 = [
    { tag: 0x010f, type: 2, count: s.make.length + 1, data: ascii(s.make) },
    { tag: 0x0110, type: 2, count: s.model.length + 1, data: ascii(s.model) },
    { tag: 0x8769, type: 4, count: 1, ptr: 'exif' },
    { tag: 0x8825, type: 4, count: 1, ptr: 'gps' },
  ];
  const exif = [{ tag: 0x9003, type: 2, count: 20, data: ascii(s.ts) }];
  const gps = [
    { tag: 0x0001, type: 2, count: 2, data: ascii(s.lat >= 0 ? 'N' : 'S') },
    { tag: 0x0002, type: 5, count: 3, data: dmsRationals(s.lat) },
    { tag: 0x0003, type: 2, count: 2, data: ascii(s.lng >= 0 ? 'E' : 'W') },
    { tag: 0x0004, type: 5, count: 3, data: dmsRationals(s.lng) },
    { tag: 0x0011, type: 5, count: 1, data: rationals([[s.bearing, 1]]) },
    { tag: 0x0012, type: 2, count: 2, data: ascii('T') },
  ];
  const size = (list) => 2 + list.length * 12 + 4;
  const off = { ifd0: 8 };
  off.exif = off.ifd0 + size(ifd0);
  off.gps = off.exif + size(exif);
  let cursor = off.gps + size(gps);
  const dataParts = [];

  const writeIfd = (list) => {
    const parts = [u16(list.length)];
    for (const e of list) {
      let valueField;
      if (e.ptr) {
        valueField = u32(off[e.ptr]);
      } else if (e.data.length <= 4) {
        valueField = Buffer.concat([e.data, Buffer.alloc(4 - e.data.length)]);
      } else {
        valueField = u32(cursor);
        dataParts.push(e.data);
        cursor += e.data.length;
        if (e.data.length % 2) { dataParts.push(Buffer.alloc(1)); cursor += 1; }
      }
      parts.push(u16(e.tag), u16(e.type), u32(e.count), valueField);
    }
    parts.push(u32(0));
    return Buffer.concat(parts);
  };

  const header = Buffer.concat([Buffer.from('II'), u16(0x2a), u32(8)]);
  const body = Buffer.concat([writeIfd(ifd0), writeIfd(exif), writeIfd(gps), ...dataParts]);
  return Buffer.concat([header, body]);
}

// ── Tiny baseline grayscale JPEG encoder (DC-only blocks) ────────────────────

const DC_COUNTS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_COUNTS = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // only EOB (0x00), code "0"
const AC_VALUES = [0x00];

function canonicalCodes(counts, values) {
  const codes = new Map();
  let code = 0;
  let k = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < counts[len - 1]; i++) codes.set(values[k++], { code: code++, len });
    code <<= 1;
  }
  return codes;
}

class BitWriter {
  constructor() { this.bytes = []; this.acc = 0; this.n = 0; }
  write(value, len) {
    for (let i = len - 1; i >= 0; i--) {
      this.acc = (this.acc << 1) | ((value >> i) & 1);
      if (++this.n === 8) this.flushByte();
    }
  }
  flushByte() {
    this.bytes.push(this.acc);
    if (this.acc === 0xff) this.bytes.push(0);
    this.acc = 0; this.n = 0;
  }
  finish() {
    while (this.n !== 0) { this.acc = (this.acc << 1) | 1; if (++this.n === 8) this.flushByte(); }
    return Buffer.from(this.bytes);
  }
}

// Deterministic PRNG so output is reproducible.
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mean grey level (0..255) for block (bx, by): dark vignette with a soft glow and mist noise. */
function blockLevel(bx, by, cols, rows, rand, glow) {
  const x = bx / cols - glow.x;
  const y = by / rows - glow.y;
  const d = Math.sqrt(x * x + y * y);
  const base = 14 + 40 * Math.exp(-(d * d) / 0.06) * glow.strength;
  const vignette = 1 - 0.5 * Math.pow(Math.hypot(bx / cols - 0.5, by / rows - 0.5), 2) * 2;
  return Math.max(4, Math.min(120, base * vignette + (rand() - 0.5) * 6));
}

function encodeJpegScan(seed) {
  const rand = mulberry32(seed * 7919 + 13);
  const glow = { x: 0.25 + rand() * 0.5, y: 0.3 + rand() * 0.4, strength: 0.8 + rand() * 0.8 };
  const dcCodes = canonicalCodes(DC_COUNTS, DC_VALUES);
  const acCodes = canonicalCodes(AC_COUNTS, AC_VALUES);
  const cols = WIDTH / 8;
  const rows = HEIGHT / 8;
  const bw = new BitWriter();
  let prevDc = 0;
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      // quant step 8 → DC coefficient equals (mean − 128) after the 8x scaling of the DCT
      const dc = Math.round(blockLevel(bx, by, cols, rows, rand, glow)) - 128;
      const diff = dc - prevDc;
      prevDc = dc;
      const mag = Math.abs(diff);
      const cat = mag === 0 ? 0 : Math.floor(Math.log2(mag)) + 1;
      const c = dcCodes.get(cat);
      bw.write(c.code, c.len);
      if (cat > 0) bw.write(diff >= 0 ? diff : diff + (1 << cat) - 1, cat);
      const eob = acCodes.get(0x00);
      bw.write(eob.code, eob.len);
    }
  }
  return bw.finish();
}

const seg = (marker, payload) => {
  const len = Buffer.alloc(2);
  len.writeUInt16BE(payload.length + 2);
  return Buffer.concat([Buffer.from([0xff, marker]), len, payload]);
};

function buildJpeg(sample, index) {
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), buildExif(sample)]);
  const dqt = seg(0xdb, Buffer.concat([Buffer.from([0x00]), Buffer.alloc(64, 8)]));
  const sof = Buffer.alloc(9);
  sof[0] = 8;
  sof.writeUInt16BE(HEIGHT, 1);
  sof.writeUInt16BE(WIDTH, 3);
  sof[5] = 1; sof[6] = 1; sof[7] = 0x11; sof[8] = 0;
  const dhtDc = seg(0xc4, Buffer.concat([Buffer.from([0x00]), Buffer.from(DC_COUNTS), Buffer.from(DC_VALUES)]));
  const dhtAc = seg(0xc4, Buffer.concat([Buffer.from([0x10]), Buffer.from(AC_COUNTS), Buffer.from(AC_VALUES)]));
  const sos = seg(0xda, Buffer.from([1, 1, 0x00, 0, 63, 0]));
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe1, exif),
    dqt,
    seg(0xc0, sof),
    dhtDc,
    dhtAc,
    sos,
    encodeJpegScan(index + 1),
    Buffer.from([0xff, 0xd9]),
  ]);
}

SAMPLES.forEach((sample, i) => {
  const filename = `sample_${String(i + 1).padStart(2, '0')}.jpg`;
  const buf = buildJpeg(sample, i);
  fs.writeFileSync(path.join(OUTPUT_DIR, filename), buf);
  console.log(`${filename} ${buf.length} bytes lat=${sample.lat} lng=${sample.lng}`);
});
console.log(`All ${SAMPLES.length} sample JPEGs written to ${OUTPUT_DIR}`);
