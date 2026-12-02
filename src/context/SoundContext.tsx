// Covers R8.6, R8.7: Web Audio sound system (bundled ambience recording + synthesised cues), lazily created, driven by isMuted

import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { useAppContext } from './AppContext';
import ambienceUrl from '../assets/sounds/ambience.mp3';
import {
  loadAmbienceBuffer,
  playEntry,
  playRumble,
  playWhisper,
  startAmbience,
} from '../modules/soundSystem';
import { SOUND_MASTER_GAIN, SOUND_RAMP_S } from '../types/constants';

export type SoundName = 'entry_load' | 'gps_hover' | 'analysis_done';

// ── Context value shape ───────────────────────────────────────────────────────

interface SoundContextValue {
  playSound: (name: SoundName) => void;
  initAudio: () => Promise<void>;
}

const SoundContext = createContext<SoundContextValue | undefined>(undefined);

// ── Provider ──────────────────────────────────────────────────────────────────

interface SoundProviderProps {
  children: React.ReactNode;
}

export function SoundProvider({ children }: SoundProviderProps): React.ReactElement {
  const { state } = useAppContext();
  const { isMuted } = state;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const stopAmbienceRef = useRef<(() => void) | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const loadingRef = useRef(false);
  const entryPlayedRef = useRef(false);
  const mutedRef = useRef(isMuted);
  mutedRef.current = isMuted;

  /** Creates the AudioContext on first call (must be inside a user gesture) and resumes it. */
  const ensureContext = useCallback((): AudioContext | null => {
    try {
      if (audioCtxRef.current === null) {
        const Ctor: typeof AudioContext | undefined =
          typeof AudioContext !== 'undefined' ? AudioContext : undefined;
        if (Ctor === undefined) return null;
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.setValueAtTime(0, ctx.currentTime);
        master.connect(ctx.destination);
        audioCtxRef.current = ctx;
        masterGainRef.current = master;
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void Promise.resolve(ctx.resume()).catch(() => undefined);
      }
      return ctx;
    } catch {
      return null;
    }
  }, []);

  const initAudio = useCallback(async (): Promise<void> => {
    ensureContext();
  }, [ensureContext]);

  const playSound = useCallback((name: SoundName): void => {
    const ctx = audioCtxRef.current;
    const master = masterGainRef.current;
    if (mutedRef.current || ctx === null || master === null) return;
    try {
      if (name === 'entry_load') playEntry(ctx, master);
      else if (name === 'gps_hover') playWhisper(ctx, master);
      else playRumble(ctx, master);
    } catch {
      // ignore playback errors
    }
  }, []);

  useEffect(() => {
    if (!isMuted) {
      const ctx = ensureContext();
      const master = masterGainRef.current;
      if (ctx === null || master === null) return;
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues?.(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(SOUND_MASTER_GAIN, now + SOUND_RAMP_S);
        if (stopAmbienceRef.current === null) {
          if (bufferRef.current !== null) {
            stopAmbienceRef.current = startAmbience(ctx, master, bufferRef.current);
          } else if (!loadingRef.current) {
            loadingRef.current = true;
            void loadAmbienceBuffer(ctx, ambienceUrl).then((buffer) => {
              loadingRef.current = false;
              if (buffer === null) return;
              bufferRef.current = buffer;
              if (mutedRef.current || stopAmbienceRef.current !== null) return;
              try {
                stopAmbienceRef.current = startAmbience(ctx, master, buffer);
              } catch {
                // ambience stays silent
              }
            });
          }
        }
        if (!entryPlayedRef.current) {
          entryPlayedRef.current = true;
          playEntry(ctx, master);
        }
      } catch {
        // ignore
      }
      return;
    }

    const ctx = audioCtxRef.current;
    const master = masterGainRef.current;
    if (ctx === null || master === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues?.(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + SOUND_RAMP_S);
      timer = setTimeout(() => {
        if (!mutedRef.current) return;
        try {
          stopAmbienceRef.current?.();
          stopAmbienceRef.current = null;
          void Promise.resolve(ctx.suspend()).catch(() => undefined);
        } catch {
          // ignore
        }
      }, SOUND_RAMP_S * 1000 + 50);
    } catch {
      // ignore
    }
    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [isMuted, ensureContext]);

  return (
    <SoundContext.Provider value={{ playSound, initAudio }}>
      {children}
    </SoundContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useSoundContext(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (ctx === undefined) {
    throw new Error('useSoundContext must be used within SoundProvider');
  }
  return ctx;
}
