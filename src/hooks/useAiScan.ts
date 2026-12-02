// Covers R12.2, R12.3, R12.5: user-triggered AI fingerprint re-scan

import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppContext } from '../context/AppContext';
import { inspectAiFingerprint } from '../modules/c2paInspector';
import type { AiFingerprintResult, Photo } from '../types';
import { AI_SCAN_MIN_MS } from '../types/constants';

export interface AiScanOutcome {
  scanned: number;
  /** Photos whose metadata is still being read. */
  skipped: number;
}

export interface AiScan {
  scan: (ids?: string[]) => Promise<AiScanOutcome>;
  scanningIds: Set<string>;
  isScanning: boolean;
  /** Set when some photos were skipped; null otherwise. */
  notice: string | null;
}

export function useAiScan(): AiScan {
  const { state, dispatch } = useAppContext();
  const photosRef = useRef<Photo[]>(state.photos);
  photosRef.current = state.photos;
  const mounted = useRef(true);
  const [scanningIds, setScanningIds] = useState<Set<string>>(() => new Set());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const scan = useCallback(
    async (ids?: string[]): Promise<AiScanOutcome> => {
      const wanted = ids ? new Set(ids) : null;
      const targets = photosRef.current.filter((p) => wanted === null || wanted.has(p.id));
      const ready = targets.filter((p) => p.metadata !== null);
      const skipped = targets.length - ready.length;

      setNotice(
        skipped > 0
          ? `${skipped} ${skipped === 1 ? 'photo is' : 'photos are'} still being read.`
          : null,
      );
      if (ready.length === 0) return { scanned: 0, skipped };

      const readyIds = ready.map((p) => p.id);
      setScanningIds((prev) => new Set([...prev, ...readyIds]));

      const results: Array<{ photoId: string; result: AiFingerprintResult }> = ready.map((p) => {
        try {
          return { photoId: p.id, result: inspectAiFingerprint(p.metadata) };
        } catch {
          return {
            photoId: p.id,
            result: { status: 'error', errorMessage: 'The AI fingerprint check failed.' },
          };
        }
      });

      try {
        await new Promise<void>((resolve) => setTimeout(resolve, AI_SCAN_MIN_MS));
      } catch {
        // timers do not reject; kept so the finally block always runs
      }

      if (mounted.current) {
        for (const { photoId, result } of results) {
          dispatch({ type: 'AI_FINGERPRINT_DONE', photoId, result });
        }
        setScanningIds((prev) => {
          const next = new Set(prev);
          readyIds.forEach((id) => next.delete(id));
          return next;
        });
      }
      return { scanned: ready.length, skipped };
    },
    [dispatch],
  );

  return { scan, scanningIds, isScanning: scanningIds.size > 0, notice };
}
