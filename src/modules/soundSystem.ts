// Covers R8.6, R8.7: bundled recorded ambience plus synthesised cues (Web Audio, no remote network)

import {
  AMBIENCE_FADE_IN_S,
  AMBIENCE_GAIN,
  CUE_GAIN_SCALE,
  ENTRY_SOUND_S,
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

/** Disconnects a one-shot voice's nodes once every source has ended. */
function finishVoice(sources: AudioScheduledSourceNode[], nodes: AudioNode[]): void {
  let remaining = sources.length;
  for (const s of sources) {
    s.onended = () => {
      remaining -= 1;
      if (remaining > 0) return;
      safeDisconnect(...nodes);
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

/**
 * Fetches and decodes a bundled audio asset (same-origin URL only).
 * Resolves to null on any failure, so ambience just stays silent.
 */
export async function loadAmbienceBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** Plays the decoded recording as a dry, seamless loop. Returns a stop function. */
export function startAmbience(ctx: AudioContext, destination: AudioNode, buffer: AudioBuffer): Stop {
  const bus = getBus(ctx, destination);
  const t0 = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(AMBIENCE_GAIN, t0 + AMBIENCE_FADE_IN_S);
  out.connect(bus.dry);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.connect(out);
  src.start();
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    safeStop(src);
    safeDisconnect(src, out);
  };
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
    gate.gain.linearRampToValueAtTime(0.9 * CUE_GAIN_SCALE, tc + 0.002);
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
  g.gain.linearRampToValueAtTime(0.9 * CUE_GAIN_SCALE, bt + 0.03);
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
  g.gain.linearRampToValueAtTime(0.8 * CUE_GAIN_SCALE, t + 0.18);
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
  hit.gain.linearRampToValueAtTime(0.9 * CUE_GAIN_SCALE, t + 0.02);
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
  swellGain.gain.linearRampToValueAtTime(0.35 * CUE_GAIN_SCALE, t + RUMBLE_SOUND_S * 0.8);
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
