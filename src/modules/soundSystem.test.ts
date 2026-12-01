// Covers R8.6, R8.7: sound system

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playEntry, playRumble, playWhisper, startAmbience } from './soundSystem';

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

  it('ambience builds a stereo reverb and a compressor', () => {
    const { ctx, dest } = make();
    const stop = startAmbience(ctx, dest);
    expect(log.made).toContain('convolver');
    expect(log.made).toContain('compressor');
    expect(log.buffers).toContain(2);
    stop();
  });

  it('stop halts events and stops every started source', () => {
    const { ctx, dest } = make();
    const stop = startAmbience(ctx, dest);
    vi.advanceTimersByTime(60_000);
    const countBefore = log.sources.length;
    expect(countBefore).toBeGreaterThan(10);
    stop();
    for (const s of log.sources) {
      if (s.start.mock.calls.length > 0) expect(s.stop).toHaveBeenCalled();
    }
    vi.advanceTimersByTime(120_000);
    expect(log.sources.length).toBe(countBefore);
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

  it('never fetches and never calls console.error', () => {
    const { ctx, dest } = make();
    const stop = startAmbience(ctx, dest);
    playEntry(ctx, dest);
    playWhisper(ctx, dest);
    playRumble(ctx, dest);
    vi.advanceTimersByTime(30_000);
    stop();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
