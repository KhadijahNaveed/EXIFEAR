// Covers R2.1, R2.3, R2.4, R2.5 — file validation before EXIF extraction

import { MAX_FILE_SIZE_BYTES, MAX_PHOTOS } from '../types/constants';

/** MIME types accepted by the extraction pipeline. */
const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/** File extensions accepted by the extraction pipeline (lower-case, with dot). */
const ACCEPTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/**
 * Returns the lower-case file extension including the leading dot,
 * or an empty string when the name has no extension.
 */
function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1) return '';
  return name.slice(idx).toLowerCase();
}

/**
 * Returns `true` when the file is an accepted image format,
 * checked by both MIME type and file extension.
 */
function isSupportedFormat(file: File): boolean {
  const mimeOk = ACCEPTED_MIME_TYPES.has(file.type.toLowerCase());
  const extOk = ACCEPTED_EXTENSIONS.has(getExtension(file.name));
  return mimeOk && extOk;
}

export interface ValidateOptions {
  /** Files that skip only the format check (e.g. HEIC the browser can decode). */
  allowedExtra?: ReadonlySet<File>;
}

export interface ValidationResult {
  accepted: File[];
  warnings: string[];
}

/**
 * Validates an array of files against format, size, and count rules.
 *
 * Rules applied in order:
 * 1. Files whose format (MIME type or extension) is not JPEG / PNG / WebP are
 *    rejected with a per-file warning.
 * 2. Files whose size exceeds MAX_FILE_SIZE_BYTES (20 MB) are rejected with a
 *    per-file warning.
 * 3. When the number of accepted files would exceed MAX_PHOTOS (50), the list
 *    is capped at the first 50 and a single warning is emitted.
 *
 * Returns `accepted` (0 – 50 files) and `warnings` for every rejection.
 */
export function validateFiles(
  files: File[],
  options?: ValidateOptions,
): ValidationResult {
  const accepted: File[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    if (!options?.allowedExtra?.has(file) && !isSupportedFormat(file)) {
      warnings.push(
        `"${file.name}" was skipped: unsupported file format. Only JPEG, PNG, and WebP files are accepted.`,
      );
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      warnings.push(
        `"${file.name}" was skipped: file exceeds the 20 MB size limit.`,
      );
      continue;
    }

    accepted.push(file);
  }

  if (accepted.length > MAX_PHOTOS) {
    warnings.push(
      `Selection limit exceeded: only the first ${MAX_PHOTOS} photos have been accepted.`,
    );
    return { accepted: accepted.slice(0, MAX_PHOTOS), warnings };
  }

  return { accepted, warnings };
}
