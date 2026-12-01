// Covers R11.1, R11.2, R11.3, R11.4 — HEIC format detection and codec probe

import type { HeicSupport } from '../types/index';
import { HEIC_PROBE_TIMEOUT_MS } from '../types/constants';

const HEIC_EXTENSIONS = new Set(['.heic', '.heif']);
const TIMEOUT_SENTINEL = '__heic_timeout__';

/**
 * Returns true if the file has a .heic or .heif extension (case-insensitive).
 */
export function isHeicFile(file: File): boolean {
  const lastDot = file.name.lastIndexOf('.');
  if (lastDot === -1) return false;
  return HEIC_EXTENSIONS.has(file.name.slice(lastDot).toLowerCase());
}

/**
 * Checks whether the browser can decode a HEIC/HEIF file.
 * - Not a .heic/.heif file → 'unknown'
 * - createImageBitmap resolves → 'supported' (bitmap is closed)
 * - createImageBitmap rejects → 'unsupported'
 * - Timeout fires first → 'timeout' (callers treat as unsupported)
 */
export async function checkHeicSupport(file: File): Promise<HeicSupport> {
  if (!isHeicFile(file)) {
    return 'unknown';
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(TIMEOUT_SENTINEL)), HEIC_PROBE_TIMEOUT_MS);
  });
  const probe = createImageBitmap(file);

  try {
    const bitmap = await Promise.race([probe, timeout]);
    bitmap.close();
    return 'supported';
  } catch (err: unknown) {
    if (err instanceof Error && err.message === TIMEOUT_SENTINEL) {
      // Close a late-resolving bitmap so it does not leak.
      probe.then((b) => b.close()).catch(() => undefined);
      return 'timeout';
    }
    return 'unsupported';
  } finally {
    clearTimeout(timer);
  }
}
