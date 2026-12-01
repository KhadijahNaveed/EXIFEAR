// Covers R8.6, R8.7: sound system

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from './AppContext';
import { SoundProvider, useSoundContext } from './SoundContext';
import MuteToggle from '../components/layout/MuteToggle';
import { SOUND_MASTER_GAIN } from '../types/constants';

interface FakeParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

const created: { ctx: number; oscStarts: number; gains: FakeParam[] } = {
  ctx: 0,
  oscStarts: 0,
  gains: [],
};

function makeParam(): FakeParam {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

function makeNode(extra: Record<string, unknown> = {}) {
  return {
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    frequency: makeParam(),
    Q: makeParam(),
    detune: makeParam(),
    pan: makeParam(),
    threshold: makeParam(),
    knee: makeParam(),
    ratio: makeParam(),
    attack: makeParam(),
    release: makeParam(),
    ...extra,
  };
}

class FakeAudioContext {
  state = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  constructor() {
    created.ctx += 1;
  }
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  suspend = vi.fn(async () => {
    this.state = 'suspended';
  });
  createGain() {
    const gain = makeParam();
    created.gains.push(gain);
    return makeNode({ gain });
  }
  createOscillator() {
    const n = makeNode();
    n.start = vi.fn(() => {
      created.oscStarts += 1;
    });
    return n;
  }
  createBiquadFilter() {
    return makeNode();
  }
  createBufferSource() {
    return makeNode();
  }
  createConvolver() {
    return makeNode();
  }
  createDynamicsCompressor() {
    return makeNode();
  }
  createStereoPanner() {
    return makeNode();
  }
  createBuffer(_c: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
}

function Probe({ onReady }: { onReady: (play: (n: 'gps_hover') => void) => void }) {
  const { playSound } = useSoundContext();
  onReady(playSound);
  return null;
}

function setup(onReady: (p: (n: 'gps_hover') => void) => void = () => undefined) {
  return render(
    <AppProvider>
      <SoundProvider>
        <MuteToggle />
        <Probe onReady={onReady} />
      </SoundProvider>
    </AppProvider>,
  );
}

describe('sound system', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    created.ctx = 0;
    created.oscStarts = 0;
    created.gains = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
    fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    errorSpy.mockRestore();
  });

  it('creates no AudioContext while muted', () => {
    setup();
    expect(created.ctx).toBe(0);
  });

  it('unmuting creates the context, ramps gain up and starts the ambience', async () => {
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /unmute/i }));
    });
    expect(created.ctx).toBe(1);
    expect(created.oscStarts).toBeGreaterThanOrEqual(2);
    const master = created.gains[0];
    expect(master.linearRampToValueAtTime).toHaveBeenCalledWith(SOUND_MASTER_GAIN, expect.any(Number));
  });

  it('muting ramps the gain down to 0', async () => {
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /unmute/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^mute/i }));
    });
    expect(created.gains[0].linearRampToValueAtTime).toHaveBeenLastCalledWith(0, expect.any(Number));
  });

  it('playSound does nothing while muted', () => {
    let play: (n: 'gps_hover') => void = () => undefined;
    setup((p) => {
      play = p;
    });
    play('gps_hover');
    expect(created.ctx).toBe(0);
  });

  it('never fetches and never calls console.error', async () => {
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /unmute/i }));
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});

// Keep React import used by JSX transform configs that require it.
void React;
