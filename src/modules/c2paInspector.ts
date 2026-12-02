// Covers R12.1–R12.3, R12.5: AI fingerprint inspection (pure; reads ExtractedMetadata only)

import type { AiFingerprintResult, ExtractedMetadata } from '../types/index';

/** Whole-name patterns for known AI image tools. */
export const AI_TOOL_PATTERNS: RegExp[] = [
  /\bdall[\s\-·.]?e\b/i,
  /\bmidjourney\b/i,
  /\bstable[\s\-_]?diffusion\b/i,
  /\badobe\s+firefly\b/i,
  /\bfirefly\b/i,
  /\bgenerative\s+(fill|expand)\b/i,
  /\bimagen\b/i,
  /\bgemini\b/i,
  /\bchat\s?gpt\b/i,
  /\bopenai\b/i,
  /\bideogram\b/i,
  /\bleonardo(\.ai)?\b/i,
  /\bflux(\.1)?\b/i,
  /\bcomfy\s?ui\b/i,
  /\bautomatic1111\b/i,
];

/** Primary text fields scanned for AI tool names (other XMP fields are scanned too). */
export const SCANNED_FIELDS = ['xmp:CreatorTool', 'dc:description', 'photoshop:History'] as const;

const SOURCE_TYPE_FIELD = 'Iptc4xmpExt:DigitalSourceType';
const PNG_GENERATION_KEYS = ['parameters', 'prompt', 'workflow'];

type Hit = { field: string; value: string };

function asText(v: unknown): string | undefined {
  if (typeof v === 'string') return v.trim() || undefined;
  if (Array.isArray(v)) {
    const parts = v.map(asText).filter((x): x is string => x !== undefined);
    return parts.length > 0 ? parts.join(', ') : undefined;
  }
  if (typeof v === 'object' && v !== null) {
    const rec = v as Record<string, unknown>;
    return asText(rec['value']);
  }
  return undefined;
}

function matchesAiTool(text: string): boolean {
  return AI_TOOL_PATTERNS.some((p) => p.test(text));
}

function sourceTypeLabel(value: string): string | undefined {
  if (/compositeWithTrainedAlgorithmicMedia$/.test(value)) return 'IPTC: AI-edited composite';
  if (/trainedAlgorithmicMedia$/.test(value)) return 'IPTC: AI-generated';
  return undefined;
}

export function inspectAiFingerprint(metadata: ExtractedMetadata | null): AiFingerprintResult {
  try {
    if (metadata === null) {
      return { status: 'error', errorMessage: 'No metadata available to inspect' };
    }
    const hits: Hit[] = [];

    if (metadata.c2paClaimPresent) {
      hits.push({ field: 'c2pa:manifest', value: 'C2PA Content Credentials present' });
    }

    const fields: Record<string, unknown> = { ...metadata.rawXmpFields };
    if (metadata.xmpCreatorTool !== undefined) fields['xmp:CreatorTool'] ??= metadata.xmpCreatorTool;
    if (metadata.xmpDcDescription !== undefined) fields['dc:description'] ??= metadata.xmpDcDescription;
    if (metadata.photoshopHistory !== undefined) fields['photoshop:History'] ??= metadata.photoshopHistory;
    if (metadata.digitalSourceType !== undefined) fields[SOURCE_TYPE_FIELD] ??= metadata.digitalSourceType;

    for (const [field, raw] of Object.entries(fields)) {
      const text = asText(raw);
      if (text === undefined) continue;
      if (field === SOURCE_TYPE_FIELD) {
        const label = sourceTypeLabel(text);
        if (label !== undefined) hits.push({ field, value: label });
      } else if (matchesAiTool(text)) {
        hits.push({ field, value: text });
      }
    }

    const png = metadata.pngTextFields ?? {};
    for (const [key, value] of Object.entries(png)) {
      if (PNG_GENERATION_KEYS.includes(key)) {
        hits.push({ field: `png:${key}`, value: 'Stable Diffusion generation parameters' });
      } else if (matchesAiTool(value)) {
        hits.push({ field: `png:${key}`, value });
      }
    }

    return hits.length > 0
      ? { status: 'detected', detectedFields: hits }
      : { status: 'not_detected' };
  } catch (err: unknown) {
    const reason = err instanceof Error && err.message ? err.message : 'unknown error';
    return { status: 'error', errorMessage: `AI fingerprint inspection failed: ${reason}` };
  }
}
