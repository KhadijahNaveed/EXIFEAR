// Covers R2: Photo Upload — validates picked files, builds Photo objects, navigates

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAppContext } from '../context/AppContext';
import { validateFiles } from '../modules/fileValidator';
import { checkHeicSupport, isHeicFile } from '../modules/heicChecker';
import type { Photo } from '../types/index';

/** Result of a per-file async pre-check (e.g. HEIC codec probe, task 4.8). */
export interface PreCheckResult {
  ok: boolean;
  warning?: string;
  /** When true the file skips only the format check in validateFiles. */
  allowFormat?: boolean;
}

/** R11: probes HEIC/HEIF files; other files are not probed. */
export const heicPreCheck: PreCheck = async (file) => {
  if (!isHeicFile(file)) return { ok: true };
  const support = await checkHeicSupport(file);
  if (support === 'supported') return { ok: true, allowFormat: true };
  return {
    ok: false,
    warning: `${file.name}: HEIC format is not supported in this browser. Convert it to JPEG before uploading.`,
  };
};

export type PreCheck = (file: File) => Promise<PreCheckResult>;

/** Runs the optional pre-check on each file; rejected files yield warnings. */
async function applyPreCheck(
  files: File[],
  preCheck: PreCheck | undefined,
): Promise<{ files: File[]; warnings: string[]; allowed: Set<File> }> {
  const allowed = new Set<File>();
  if (!preCheck) return { files, warnings: [], allowed };
  const kept: File[] = [];
  const warnings: string[] = [];
  for (const file of files) {
    try {
      const result = await preCheck(file);
      if (result.ok) {
        kept.push(file);
        if (result.allowFormat) allowed.add(file);
      } else {
        warnings.push(result.warning ?? `"${file.name}" was skipped.`);
      }
    } catch {
      warnings.push(`"${file.name}" was skipped: it could not be checked.`);
    }
  }
  return { files: kept, warnings, allowed };
}

function toPhoto(file: File): Photo {
  return {
    id: crypto.randomUUID(),
    file,
    objectUrl: URL.createObjectURL(file),
    source: 'user',
    metadata: null,
    cleanStatus: 'idle',
  };
}

export interface UsePhotoUpload {
  handleFiles: (files: File[]) => Promise<void>;
  warnings: string[];
}

export function usePhotoUpload(
  preCheck: PreCheck | undefined = heicPreCheck,
): UsePhotoUpload {
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();

  const handleFiles = useCallback(
    async (files: File[]): Promise<void> => {
      dispatch({ type: 'CLEAR_WARNINGS' });
      if (files.length === 0) return;

      try {
        const pre = await applyPreCheck(files, preCheck);
        const { accepted, warnings } = validateFiles(pre.files, {
          allowedExtra: pre.allowed,
        });
        const allWarnings = [...pre.warnings, ...warnings];
        if (allWarnings.length > 0) {
          dispatch({ type: 'ADD_WARNINGS', warnings: allWarnings });
        }
        if (accepted.length === 0) return;

        dispatch({ type: 'PHOTOS_LOADED', photos: accepted.map(toPhoto) });
        navigate('/ghost-speaks');
      } catch {
        dispatch({
          type: 'ADD_WARNINGS',
          warnings: ['The selected photos could not be loaded.'],
        });
      }
    },
    [dispatch, navigate, preCheck],
  );

  return { handleFiles, warnings: state.warnings };
}
