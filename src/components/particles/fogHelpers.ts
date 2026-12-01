// Pure fog helpers: puff creation, stepping, drawing (R8.2, R8.8)

import {
  FOG_LAYERS,
  FOG_MAX_DELTA_MS,
  FOG_MAX_PUFFS,
  FOG_MOBILE_BREAKPOINT_PX,
  FOG_SPRITE_BLOBS,
  FOG_SPRITE_HEIGHT,
  FOG_SPRITE_VARIANTS,
  FOG_SPRITE_WIDTH,
} from '../../types/constants';

export interface Puff {
  layer: number;
  x: number;
  y: number;
  baseX: number;
  width: number;
  height: number;
  alpha: number;
  speed: number;
  /** Sideways velocity in px per 16.7 ms frame (positive rolls right). */
  drift: number;
  /** Which irregular sprite variant to draw. */
  variant: number;
  sway: number;
  phase: number;
  swaySpeed: number;
  breathPhase: number;
  breathSpeed: number;
  tint: readonly [number, number, number];
}

const FRAME_MS = 16.7;

function rand(min: number, max: number, rng: () => number): number {
  return min + rng() * (max - min);
}

export function layerCounts(viewportWidth: number): number[] {
  const factor = viewportWidth < FOG_MOBILE_BREAKPOINT_PX ? 0.5 : 1;
  const counts = FOG_LAYERS.map((l) => Math.round(l.count * factor));
  let total = counts.reduce((a, b) => a + b, 0);
  for (let i = counts.length - 1; total > FOG_MAX_PUFFS && i >= 0; i--) {
    counts[i] -= 1;
    total -= 1;
  }
  return counts;
}

export function createPuff(
  layer: number,
  w: number,
  h: number,
  rng: () => number = Math.random,
  atBottom = false,
): Puff {
  const cfg = FOG_LAYERS[layer];
  const height = rand(cfg.height[0], cfg.height[1], rng);
  const x = rand(0, w, rng);
  return {
    layer,
    x,
    baseX: x,
    y: atBottom ? h + height : rand(0, h, rng),
    width: rand(cfg.width[0], cfg.width[1], rng),
    height,
    alpha: rand(cfg.alpha[0], cfg.alpha[1], rng),
    speed: rand(cfg.speed[0], cfg.speed[1], rng),
    drift: rand(cfg.drift[0], cfg.drift[1], rng),
    variant: Math.floor(rng() * FOG_SPRITE_VARIANTS) % FOG_SPRITE_VARIANTS,
    sway: cfg.sway,
    phase: rand(0, Math.PI * 2, rng),
    swaySpeed: rand(0.0003, 0.0007, rng),
    breathPhase: rand(0, Math.PI * 2, rng),
    breathSpeed: (Math.PI * 2) / rand(8000, 15000, rng),
    tint: cfg.tints[Math.floor(rng() * cfg.tints.length) % cfg.tints.length],
  };
}

export function createPuffs(w: number, h: number, viewportWidth: number, rng: () => number = Math.random): Puff[] {
  const counts = layerCounts(viewportWidth);
  const puffs: Puff[] = [];
  counts.forEach((n, layer) => {
    for (let i = 0; i < n; i++) puffs.push(createPuff(layer, w, h, rng));
  });
  return puffs;
}

/** Advance puffs by deltaMs (clamped). Puffs leaving the top wrap to the bottom. */
export function stepPuffs(puffs: Puff[], deltaMs: number, w: number, h: number, time: number): void {
  const dt = Math.min(Math.max(deltaMs, 0), FOG_MAX_DELTA_MS) / FRAME_MS;
  for (const p of puffs) {
    p.y -= p.speed * dt;
    // sway: per-frame amplitude applied as a sine-driven horizontal velocity
    p.x += (Math.sin(time * p.swaySpeed + p.phase) * p.sway + p.drift) * dt;
    if (p.y + p.height / 2 < 0) {
      p.y = h + p.height / 2;
      p.x = Math.random() * w;
    }
    // Smoke rolls sideways and re-enters from the opposite edge
    if (p.x - p.width / 2 > w) p.x = -p.width / 2;
    else if (p.x + p.width / 2 < 0) p.x = w + p.width / 2;
  }
}

const spriteCache = new Map<string, HTMLCanvasElement>();

/** Small deterministic generator so each sprite variant keeps the same shape. */
function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Irregular smoke sprite: a few overlapping soft blobs, so a puff reads as a
 * wisp instead of a single round gradient.
 */
function getSprite(tint: readonly [number, number, number], variant: number): HTMLCanvasElement | null {
  const key = `${tint.join(',')}:${variant}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const W = FOG_SPRITE_WIDTH;
  const H = FOG_SPRITE_HEIGHT;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const rng = seeded(variant * 7919 + 13);
  const [r, gr, b] = tint;
  for (let i = 0; i < FOG_SPRITE_BLOBS; i++) {
    const cx = W * (0.3 + rng() * 0.4);
    const cy = H * (0.35 + rng() * 0.3);
    // The blob must fade to nothing before it reaches any canvas edge
    const radius = Math.min(cx, W - cx, cy, H - cy) * (0.85 + rng() * 0.15);
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${r},${gr},${b},0.55)`);
    grad.addColorStop(0.5, `rgba(${r},${gr},${b},0.25)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }
  spriteCache.set(key, c);
  return c;
}
export function drawPuffs(ctx: CanvasRenderingContext2D, puffs: Puff[], w: number, h: number, time: number): void {
  ctx.clearRect(0, 0, w, h);
  for (const p of puffs) {
    const breath = 1 + 0.2 * Math.sin(time * p.breathSpeed + p.breathPhase);
    ctx.globalAlpha = Math.min(1, p.alpha * breath);
    const sprite = getSprite(p.tint, p.variant);
    if (sprite) {
      ctx.drawImage(sprite, p.x - p.width / 2, p.y - p.height / 2, p.width, p.height);
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.width / 2, p.height / 2);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
