// Covers R8.6, R8.7: synthesised horror sounds (Web Audio only, no files, no network)

import {
  AMBIENCE_EVENT_MAX_MS,
  AMBIENCE_EVENT_MIN_MS,
  AMBIENCE_FADE_IN_S,
  AMBIENCE_GAIN,
  ENTRY_SOUND_S,
  HEARTBEAT_BPM,
  HEARTBEAT_FADE_IN_S,
  HEARTBEAT_FADE_OUT_S,
  HEARTBEAT_HOLD_S,
  HEARTBEAT_LEVEL,
  HEARTBEAT_SILENT_S,
  NOISE_BUFFER_S,
  REVERB_IMPULSE_S,
  REVERB_WET_GAIN,
  RUMBLE_SOUND_S,
  WHISPER_SOUND_S,
} from '../types/constants';

type Stop = () => void;

// ── Shared helpers ───────────────────────────────────────────────────────────

/** Shared effects bus: dry input and reverb send, both through a gentle limiter. */
interface Bus {
  dry: GainNode;
  send: ConvolverNode;
  nodes: AudioNode[];
}

const buses = new WeakMap<AudioContext, Bus>();
const noiseBuffers = new WeakMap<AudioContext, AudioBuffer>();

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function safeDisconnect(...nodes: AudioNode[]): void {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      // already disconnected
    }
  }
}

function safeStop(s: AudioScheduledSourceNode): void {
  try {
    s.stop();
  } catch {
    // already stopped
  }
}

/** Stereo impulse: exponentially decaying noise. */
function createImpulse(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * REVERB_IMPULSE_S));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-6.5 * i) / length);
    }
  }
  return buffer;
}

/** Reverb + limiter, created once per AudioContext. */
function getBus(ctx: AudioContext, destination: AudioNode): Bus {
  const cached = buses.get(ctx);
  if (cached !== undefined) return cached;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  comp.connect(destination);
  const dry = ctx.createGain();
  dry.gain.value = 1;
  dry.connect(comp);
  const send = ctx.createConvolver();
  send.buffer = createImpulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = REVERB_WET_GAIN;
  send.connect(wet);
  wet.connect(comp);
  const bus: Bus = { dry, send, nodes: [comp, dry, send, wet] };
  buses.set(ctx, bus);
  return bus;
}

/** Connects a node to the bus with the given reverb send level. Returns the send gain. */
function toBus(ctx: AudioContext, bus: Bus, node: AudioNode, wet: number): GainNode {
  const sendGain = ctx.createGain();
  sendGain.gain.value = wet;
  node.connect(bus.dry);
  node.connect(sendGain);
  sendGain.connect(bus.send);
  return sendGain;
}

/** White noise, cached per context, used for breath, wind, scrapes and clicks. */
function noiseSource(ctx: AudioContext, loop: boolean): AudioBufferSourceNode {
  let buffer = noiseBuffers.get(ctx);
  if (buffer === undefined) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_BUFFER_S));
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = loop;
  return src;
}

/** Tracks everything an ambience run creates so stop can release it all. */
interface Tracker {
  sources: Set<AudioScheduledSourceNode>;
  nodes: Set<AudioNode>;
  timers: Set<ReturnType<typeof setTimeout>>;
}

/**
 * Registers a one-shot voice. Its nodes are disconnected once every source has ended.
 * Sources must already have been started and given a stop time.
 */
function finishVoice(
  sources: AudioScheduledSourceNode[],
  nodes: AudioNode[],
  tracker?: Tracker,
): void {
  let remaining = sources.length;
  if (tracker !== undefined) {
    for (const s of sources) tracker.sources.add(s);
    for (const n of nodes) tracker.nodes.add(n);
  }
  for (const s of sources) {
    s.onended = () => {
      remaining -= 1;
      if (remaining > 0) return;
      safeDisconnect(...nodes);
      if (tracker !== undefined) {
        for (const x of sources) tracker.sources.delete(x);
        for (const n of nodes) tracker.nodes.delete(n);
      }
    };
  }
}

function osc(
  ctx: AudioContext,
  type: OscillatorType,
  freq: number,
  detuneCents = 0,
): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detuneCents;
  return o;
}

function filter(
  ctx: AudioContext,
  type: BiquadFilterType,
  freq: number,
  q = 1,
): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

// ── Ambience ─────────────────────────────────────────────────────────────────

/** Dissonant pad voices: frequency, wave, detune (cents), level. */
const PAD_VOICES: ReadonlyArray<readonly [number, OscillatorType, number, number]> = [
  [110, 'sawtooth', 0, 0.16],
  [110, 'sawtooth', 9, 0.12],
  [116.54, 'triangle', -5, 0.2], // minor second above
  [155.56, 'sawtooth', 4, 0.1], // tritone
  [220, 'sine', 7, 0.12],
  [329.63, 'sine', -8, 0.05],
  [440, 'sine', 12, 0.03],
];

type AmbientEvent = 'scrape' | 'whisper' | 'musicbox';
const EVENTS: readonly AmbientEvent[] = ['scrape', 'whisper', 'musicbox'];

/** Pad + sub + heartbeat + wind + random distant events. Returns a stop function. */
export function startAmbience(ctx: AudioContext, destination: AudioNode): Stop {
  const bus = getBus(ctx, destination);
  const tracker: Tracker = { sources: new Set(), nodes: new Set(), timers: new Set() };
  const t0 = ctx.currentTime;
  let stopped = false;

  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(AMBIENCE_GAIN, t0 + AMBIENCE_FADE_IN_S);
  tracker.nodes.add(out);
  tracker.nodes.add(toBus(ctx, bus, out, 0.35));

  // Pad: dissonant stack through a breathing lowpass.
  const padGain = ctx.createGain();
  padGain.gain.value = 0.55;
  const padFilter = filter(ctx, 'lowpass', 1100, 0.9);
  padGain.connect(padFilter);
  padFilter.connect(out);
  const padOscs: OscillatorNode[] = [];
  for (const [f, type, cents, level] of PAD_VOICES) {
    const o = osc(ctx, type, f, cents);
    const g = ctx.createGain();
    g.gain.value = level;
    o.connect(g);
    g.connect(padGain);
    o.start();
    padOscs.push(o);
    tracker.nodes.add(g);
  }
  const breathe = osc(ctx, 'sine', 0.09);
  const breatheDepth = ctx.createGain();
  breatheDepth.gain.value = 700; // cutoff 400..1800 Hz
  breathe.connect(breatheDepth);
  breatheDepth.connect(padFilter.frequency);
  breathe.start();
  const beat = osc(ctx, 'sine', 0.13);
  const beatDepth = ctx.createGain();
  beatDepth.gain.value = 10; // slow detune drift in cents
  beat.connect(beatDepth);
  for (const o of padOscs) beatDepth.connect(o.detune);
  beat.start();

  // Quiet sub layer.
  const sub = osc(ctx, 'sine', 55);
  const subGain = ctx.createGain();
  subGain.gain.value = 0.12;
  sub.connect(subGain);
  subGain.connect(out);
  sub.start();

  // Wind: band-limited noise, centre drifting 600..1500 Hz.
  const wind = noiseSource(ctx, true);
  const windBand = filter(ctx, 'bandpass', 1050, 1.2);
  const windGain = ctx.createGain();
  windGain.gain.value = 0.1;
  const windLfo = osc(ctx, 'sine', 0.05);
  const windDepth = ctx.createGain();
  windDepth.gain.value = 450;
  windLfo.connect(windDepth);
  windDepth.connect(windBand.frequency);
  wind.connect(windBand);
  windBand.connect(windGain);
  windGain.connect(out);
  wind.start();
  windLfo.start();

  // Heartbeat: gated by a slow fade in/out cycle.
  const hbGain = ctx.createGain();
  hbGain.gain.setValueAtTime(0, t0);
  hbGain.connect(out);
  tracker.nodes.add(toBus(ctx, bus, hbGain, 0.2));
  let hbActive = false;
  const hbPhase = (silent: boolean, level: number, rampS: number, next: () => void, holdMs: number): void => {
    const now = ctx.currentTime;
    hbActive = !silent;
    hbGain.gain.setValueAtTime(hbGain.gain.value, now);
    hbGain.gain.linearRampToValueAtTime(level, now + rampS);
    const tm = setTimeout(() => {
      tracker.timers.delete(tm);
      if (!stopped) next();
    }, holdMs);
    tracker.timers.add(tm);
  };
  const hbSilent = (): void =>
    hbPhase(true, 0, 0.5, hbFadeIn, HEARTBEAT_SILENT_S * 1000);
  const hbFadeIn = (): void =>
    hbPhase(false, HEARTBEAT_LEVEL, HEARTBEAT_FADE_IN_S, hbHold, HEARTBEAT_FADE_IN_S * 1000);
  const hbHold = (): void =>
    hbPhase(false, HEARTBEAT_LEVEL, 0, hbFadeOut, HEARTBEAT_HOLD_S * 1000);
  const hbFadeOut = (): void =>
    hbPhase(false, 0, HEARTBEAT_FADE_OUT_S, hbSilent, HEARTBEAT_FADE_OUT_S * 1000);
  hbSilent();
  const beatMs = 60000 / HEARTBEAT_BPM;
  const beatTimer = setInterval(() => {
    if (stopped || !hbActive) return;
    try {
      const t = ctx.currentTime + 0.02;
      thump(ctx, hbGain, t, rand(60, 75), 1, tracker);
      thump(ctx, hbGain, t + 0.3, rand(78, 90), 0.6, tracker);
    } catch {
      // ignore
    }
  }, beatMs);

  // Distant events, never the same twice in a row.
  const evOut = ctx.createGain();
  evOut.gain.value = 0.7;
  tracker.nodes.add(evOut);
  tracker.nodes.add(toBus(ctx, bus, evOut, 0.9));
  let last: AmbientEvent | null = null;
  const scheduleEvent = (): void => {
    const delay = rand(AMBIENCE_EVENT_MIN_MS, AMBIENCE_EVENT_MAX_MS);
    const tm = setTimeout(() => {
      tracker.timers.delete(tm);
      if (stopped) return;
      const pool = EVENTS.filter((e) => e !== last);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      last = pick;
      try {
        if (pick === 'scrape') metalScrape(ctx, evOut, tracker);
        else if (pick === 'whisper') reversedWhisper(ctx, evOut, tracker);
        else musicBox(ctx, evOut, tracker);
      } catch {
        // ignore
      }
      scheduleEvent();
    }, delay);
    tracker.timers.add(tm);
  };
  scheduleEvent();

  const persistent: AudioScheduledSourceNode[] = [
    ...padOscs,
    breathe,
    beat,
    sub,
    wind,
    windLfo,
  ];
  const persistentNodes: AudioNode[] = [
    ...persistent,
    padGain,
    padFilter,
    breatheDepth,
    beatDepth,
    subGain,
    windBand,
    windGain,
    windDepth,
    hbGain,
    out,
    evOut,
  ];

  return () => {
    if (stopped) return;
    stopped = true;
    clearInterval(beatTimer);
    for (const tm of tracker.timers) clearTimeout(tm);
    tracker.timers.clear();
    for (const s of [...persistent, ...tracker.sources]) safeStop(s);
    safeDisconnect(...persistentNodes, ...tracker.nodes);
    tracker.sources.clear();
    tracker.nodes.clear();
  };
}

/** One heartbeat thump: 60-90 Hz body plus a 2.5x harmonic (up to ~200 Hz). */
function thump(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  freq: number,
  level: number,
  tracker: Tracker,
): void {
  const body = osc(ctx, 'sine', freq * 1.4);
  body.frequency.setValueAtTime(freq * 1.4, t);
  body.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.12);
  const harm = osc(ctx, 'sine', freq * 2.5);
  const harmGain = ctx.createGain();
  harmGain.gain.value = 0.35;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  body.connect(g);
  harm.connect(harmGain);
  harmGain.connect(g);
  g.connect(dest);
  body.start(t);
  harm.start(t);
  body.stop(t + 0.25);
  harm.stop(t + 0.25);
  finishVoice([body, harm], [body, harm, harmGain, g], tracker);
}

/** Swept resonant noise with a slow swell, heavy reverb. */
function metalScrape(ctx: AudioContext, dest: AudioNode, tracker: Tracker): void {
  const t = ctx.currentTime;
  const dur = rand(2, 3);
  const up = Math.random() < 0.5;
  const from = up ? 800 : 3200;
  const to = up ? 3200 : 800;
  const src = noiseSource(ctx, false);
  const bp = filter(ctx, 'bandpass', from, 30);
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const ring = filter(ctx, 'bandpass', from * 1.5, 40);
  ring.frequency.setValueAtTime(from * 1.5, t);
  ring.frequency.exponentialRampToValueAtTime(to * 1.5, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.5, t + dur * 0.4);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(bp);
  src.connect(ring);
  bp.connect(g);
  ring.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.05);
  finishVoice([src], [src, bp, ring, g], tracker);
}

/** Formant-swept noise whose envelope rises and is cut off abruptly (a reversed word). */
function reversedWhisper(ctx: AudioContext, dest: AudioNode, tracker: Tracker): void {
  const t = ctx.currentTime;
  const dur = rand(1.4, 2);
  const src = noiseSource(ctx, false);
  const f1 = filter(ctx, 'bandpass', 600, 6);
  f1.frequency.setValueAtTime(600, t);
  f1.frequency.linearRampToValueAtTime(1000, t + dur);
  const f2 = filter(ctx, 'bandpass', 1700, 8);
  f2.frequency.setValueAtTime(1700, t);
  f2.frequency.linearRampToValueAtTime(2300, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.9, t + dur);
  g.gain.setValueAtTime(0, t + dur + 0.01);
  src.connect(f1);
  src.connect(f2);
  f1.connect(g);
  f2.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.1);
  finishVoice([src], [src, f1, f2, g], tracker);
}

/** Three to five quiet, slightly out-of-tune bell notes. */
function musicBox(ctx: AudioContext, dest: AudioNode, tracker: Tracker): void {
  const t0 = ctx.currentTime;
  const steps = [0, 1, 3, 6, 7, 10];
  const count = 3 + Math.floor(Math.random() * 3);
  const base = rand(520, 700);
  let t = t0;
  for (let i = 0; i < count; i++) {
    const step = steps[Math.floor(Math.random() * steps.length)];
    const f = base * Math.pow(2, step / 12);
    const cents = rand(-40, 40);
    const a = osc(ctx, 'sine', f, cents);
    const b = osc(ctx, 'sine', f * 2.76, cents);
    const bGain = ctx.createGain();
    bGain.gain.value = 0.25;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    a.connect(g);
    b.connect(bGain);
    bGain.connect(g);
    g.connect(dest);
    a.start(t);
    b.start(t);
    a.stop(t + 1.7);
    b.stop(t + 1.7);
    finishVoice([a, b], [a, b, bGain, g], tracker);
    t += rand(0.4, 0.75);
  }
}

// ── Cues ─────────────────────────────────────────────────────────────────────

/** Stick-slip door creak followed by a low, reverberant boom (~2.5 s). */
export function playEntry(ctx: AudioContext, dest: AudioNode): void {
  const bus = getBus(ctx, dest);
  const t = ctx.currentTime;
  const end = t + ENTRY_SOUND_S;
  const creakEnd = t + 1.3;

  // Creak: noise through a resonant filter, gated by a train of short clicks.
  const src = noiseSource(ctx, true);
  const res = filter(ctx, 'bandpass', 600, 25);
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, t);
  let tc = t;
  let phase = 0;
  while (tc < creakEnd) {
    res.frequency.setValueAtTime(rand(450, 1300), tc);
    gate.gain.setValueAtTime(0, tc);
    gate.gain.linearRampToValueAtTime(0.9, tc + 0.002);
    gate.gain.linearRampToValueAtTime(0, tc + 0.012);
    phase += 0.35;
    tc += 0.015 + 0.04 * (0.5 + 0.5 * Math.sin(phase)) * (1 + (tc - t));
  }
  src.connect(res);
  res.connect(gate);
  const send = toBus(ctx, bus, gate, 0.5);
  src.start(t);
  src.stop(creakEnd + 0.05);
  finishVoice([src], [src, res, gate, send]);

  // Boom.
  const bt = t + 1.2;
  const body = osc(ctx, 'sine', 62);
  body.frequency.setValueAtTime(62, bt);
  body.frequency.exponentialRampToValueAtTime(36, end);
  const upper = osc(ctx, 'triangle', 124);
  upper.frequency.setValueAtTime(124, bt);
  upper.frequency.exponentialRampToValueAtTime(72, end);
  const upperGain = ctx.createGain();
  upperGain.gain.value = 0.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, bt);
  g.gain.linearRampToValueAtTime(0.9, bt + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, end);
  body.connect(g);
  upper.connect(upperGain);
  upperGain.connect(g);
  const boomSend = toBus(ctx, bus, g, 0.9);
  body.start(bt);
  upper.start(bt);
  body.stop(end + 0.05);
  upper.stop(end + 0.05);
  finishVoice([body, upper], [body, upper, upperGain, g, boomSend]);
}

/** Breathy whisper: two gliding formants, random pan, little reverb (~0.7 s). */
export function playWhisper(ctx: AudioContext, dest: AudioNode): void {
  const bus = getBus(ctx, dest);
  const t = ctx.currentTime;
  const end = t + WHISPER_SOUND_S;
  const src = noiseSource(ctx, false);
  const f1 = filter(ctx, 'bandpass', 700, 6);
  f1.frequency.setValueAtTime(700, t);
  f1.frequency.linearRampToValueAtTime(1100, end);
  const f2 = filter(ctx, 'bandpass', 1800, 8);
  f2.frequency.setValueAtTime(1800, t);
  f2.frequency.linearRampToValueAtTime(2400, end);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.8, t + 0.18);
  g.gain.linearRampToValueAtTime(0, end);
  const pan = ctx.createStereoPanner();
  pan.pan.value = rand(-0.8, 0.8);
  src.connect(f1);
  src.connect(f2);
  f1.connect(g);
  f2.connect(g);
  g.connect(pan);
  const send = toBus(ctx, bus, pan, 0.15);
  src.start(t);
  src.stop(end + 0.05);
  finishVoice([src], [src, f1, f2, g, pan, send]);
}

/** Deep reverberant hit plus a rising dissonant swell (~3 s). */
export function playRumble(ctx: AudioContext, dest: AudioNode): void {
  const bus = getBus(ctx, dest);
  const t = ctx.currentTime;
  const end = t + RUMBLE_SOUND_S;

  const body = osc(ctx, 'sine', 58);
  body.frequency.setValueAtTime(58, t);
  body.frequency.exponentialRampToValueAtTime(32, end);
  const upper = osc(ctx, 'triangle', 116);
  upper.frequency.setValueAtTime(116, t);
  upper.frequency.exponentialRampToValueAtTime(64, end);
  const upperGain = ctx.createGain();
  upperGain.gain.value = 0.4;
  const hit = ctx.createGain();
  hit.gain.setValueAtTime(0, t);
  hit.gain.linearRampToValueAtTime(0.9, t + 0.02);
  hit.gain.exponentialRampToValueAtTime(0.001, end);
  body.connect(hit);
  upper.connect(upperGain);
  upperGain.connect(hit);
  const hitSend = toBus(ctx, bus, hit, 0.85);

  // Swell: detuned saws on a minor second and tritone through an opening lowpass.
  const swellLp = filter(ctx, 'lowpass', 150, 2);
  swellLp.frequency.setValueAtTime(150, t);
  swellLp.frequency.exponentialRampToValueAtTime(2500, t + RUMBLE_SOUND_S * 0.85);
  const swellGain = ctx.createGain();
  swellGain.gain.setValueAtTime(0, t);
  swellGain.gain.linearRampToValueAtTime(0.35, t + RUMBLE_SOUND_S * 0.8);
  swellGain.gain.linearRampToValueAtTime(0, end);
  const saws = [
    osc(ctx, 'sawtooth', 110, -12),
    osc(ctx, 'sawtooth', 110, 14),
    osc(ctx, 'sawtooth', 116.54, 0),
    osc(ctx, 'sawtooth', 155.56, 8),
  ];
  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.25;
  for (const s of saws) s.connect(sawGain);
  sawGain.connect(swellLp);
  swellLp.connect(swellGain);
  const swellSend = toBus(ctx, bus, swellGain, 0.7);

  const all = [body, upper, ...saws];
  for (const s of all) {
    s.start(t);
    s.stop(end + 0.05);
  }
  finishVoice(all, [
    ...all,
    upperGain,
    hit,
    hitSend,
    swellLp,
    swellGain,
    sawGain,
    swellSend,
  ]);
}
