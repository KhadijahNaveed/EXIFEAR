// Covers R8.6, R8.7: sound system

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAmbienceBuffer, playEntry, playRumble, playWhisper, startAmbience } from './soundSystem';

interface FakeParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

interface FakeNode {
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  [key: string]: unknown;
}

const param = (): FakeParam => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});

const log = {
  made: [] as string[],
  sources: [] as FakeNode[],
  buffers: [] as number[],
};

function node(kind: string, isSource = false): FakeNode {
  log.made.push(kind);
  const n: FakeNode = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    frequency: param(),
    Q: param(),
    detune: param(),
    gain: param(),
    pan: param(),
    threshold: param(),
    knee: param(),
    ratio: param(),
    attack: param(),
    release: param(),
  };
  if (isSource) log.sources.push(n);
  return n;
}

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 8000;
  destination = node('destination');
  createGain = () => node('gain');
  createOscillator = () => node('oscillator', true);
  createBiquadFilter = () => node('biquad');
  createBufferSource = () => node('bufferSource', true);
  createConvolver = () => node('convolver');
  createDynamicsCompressor = () => node('compressor');
  createStereoPanner = () => node('panner');
  createBuffer = (channels: number, length: number) => {
    log.buffers.push(channels);
    return { getChannelData: () => new Float32Array(length) };
  };
}

function make(): { ctx: AudioContext; dest: AudioNode } {
  const fake = new FakeAudioContext();
  return { ctx: fake as unknown as AudioContext, dest: fake.destination as unknown as AudioNode };
}

describe('soundSystem', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    log.made = [];
    log.sources = [];
    log.buffers = [];
    fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    errorSpy.mockRestore();
  });

  it('ambience starts a looping buffer source and fades in', () => {
    const { ctx, dest } = make();
    const buffer = {} as AudioBuffer;
    const stop = startAmbience(ctx, dest, buffer);
    expect(log.sources).toHaveLength(1);
    const src = log.sources[0];
    expect(src.loop).toBe(true);
    expect(src.buffer).toBe(buffer);
    expect(src.start).toHaveBeenCalled();
    expect(log.made).toContain('compressor');
    stop();
  });

  it('stop() stops and disconnects the source', () => {
    const { ctx, dest } = make();
    const stop = startAmbience(ctx, dest, {} as AudioBuffer);
    stop();
    expect(log.sources[0].stop).toHaveBeenCalled();
    expect(log.sources[0].disconnect).toHaveBeenCalled();
  });

  it('loadAmbienceBuffer fetches the url once and decodes it', async () => {
    const { ctx } = make();
    const decoded = {} as AudioBuffer;
    fetchSpy.mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    (ctx as unknown as { decodeAudioData: unknown }).decodeAudioData = vi.fn(async () => decoded);
    const result = await loadAmbienceBuffer(ctx, '/assets/ambience-abc.mp3');
    expect(result).toBe(decoded);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).not.toMatch(/^[a-z]+:\/\//i);
  });

  it('loadAmbienceBuffer returns null on fetch, status or decode failure', async () => {
    const { ctx } = make();
    fetchSpy.mockRejectedValueOnce(new Error('offline'));
    expect(await loadAmbienceBuffer(ctx, '/a.mp3')).toBeNull();
    fetchSpy.mockResolvedValueOnce({ ok: false });
    expect(await loadAmbienceBuffer(ctx, '/a.mp3')).toBeNull();
    fetchSpy.mockResolvedValueOnce({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    (ctx as unknown as { decodeAudioData: unknown }).decodeAudioData = vi.fn(async () => {
      throw new Error('bad data');
    });
    expect(await loadAmbienceBuffer(ctx, '/a.mp3')).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });
  it.each([
    ['playEntry', playEntry],
    ['playWhisper', playWhisper],
    ['playRumble', playRumble],
  ])('%s starts sources and schedules their stop', (_name, play) => {
    const { ctx, dest } = make();
    play(ctx, dest);
    expect(log.sources.length).toBeGreaterThan(0);
    for (const s of log.sources) {
      expect(s.start).toHaveBeenCalled();
      expect(s.stop).toHaveBeenCalled();
    }
  });

  it('cues never fetch and never call console.error', () => {
    const { ctx, dest } = make();
    playEntry(ctx, dest);
    playWhisper(ctx, dest);
    playRumble(ctx, dest);
    vi.advanceTimersByTime(30_000);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
