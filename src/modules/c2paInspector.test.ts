// Covers R12.1–R12.3, R12.5: AI fingerprint inspector
import { describe, it, expect } from 'vitest';
import { inspectAiFingerprint, AI_TOOL_PATTERNS, SCANNED_FIELDS } from './c2paInspector';
import type { ExtractedMetadata } from '../types/index';

const base: ExtractedMetadata = { c2paClaimPresent: false, rawXmpFields: {} };

const TOOLS = [
  'DALL-E 3', 'DALL·E', 'Midjourney', 'Stable Diffusion', 'Adobe Firefly', 'Generative Fill',
  'Generative Expand', 'Imagen 3', 'Gemini', 'ChatGPT', 'OpenAI', 'Ideogram', 'Leonardo.Ai',
  'Flux', 'ComfyUI', 'AUTOMATIC1111',
];

describe('inspectAiFingerprint', () => {
  it('exports the pattern and field lists', () => {
    expect(AI_TOOL_PATTERNS.length).toBeGreaterThanOrEqual(TOOLS.length - 3);
    expect(SCANNED_FIELDS).toEqual(['xmp:CreatorTool', 'dc:description', 'photoshop:History']);
  });

  for (const tool of TOOLS) {
    for (const field of SCANNED_FIELDS) {
      it(`detects "${tool}" in ${field}`, () => {
        const r = inspectAiFingerprint({ ...base, rawXmpFields: { [field]: `Made with ${tool} today` } });
        expect(r.status).toBe('detected');
        expect(r.detectedFields?.[0].field).toBe(field);
      });
    }
  }

  it('detects a tool in a language-alternative description and other XMP fields', () => {
    const r = inspectAiFingerprint({
      ...base,
      rawXmpFields: { 'dc:description': { lang: 'x-default', value: 'by Midjourney' }, 'xmpMM:Foo': 'Flux' },
    });
    expect(r.detectedFields).toHaveLength(2);
  });

  it('detects C2PA alone', () => {
    const r = inspectAiFingerprint({ ...base, c2paClaimPresent: true });
    expect(r).toEqual({
      status: 'detected',
      detectedFields: [{ field: 'c2pa:manifest', value: 'C2PA Content Credentials present' }],
    });
  });

  it('detects IPTC DigitalSourceType values', () => {
    const gen = inspectAiFingerprint({
      ...base,
      rawXmpFields: { 'Iptc4xmpExt:DigitalSourceType': 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' },
    });
    expect(gen.detectedFields?.[0].value).toBe('IPTC: AI-generated');
    const comp = inspectAiFingerprint({
      ...base,
      rawXmpFields: { 'Iptc4xmpExt:DigitalSourceType': 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia' },
    });
    expect(comp.detectedFields?.[0].value).toBe('IPTC: AI-edited composite');
    const cam = inspectAiFingerprint({
      ...base,
      rawXmpFields: { 'Iptc4xmpExt:DigitalSourceType': 'http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture' },
    });
    expect(cam.status).toBe('not_detected');
  });

  it('detects PNG generation parameters', () => {
    const r = inspectAiFingerprint({ ...base, pngTextFields: { parameters: 'a cat, Steps: 20' } });
    expect(r.status).toBe('detected');
    expect(r.detectedFields?.[0].value).toBe('Stable Diffusion generation parameters');
  });

  it('returns not_detected for camera-only metadata', () => {
    const r = inspectAiFingerprint({ ...base, cameraMake: 'Canon', cameraModel: 'EOS R5', rawXmpFields: { 'xmp:CreatorTool': 'Adobe Lightroom' } });
    expect(r).toEqual({ status: 'not_detected' });
  });

  it('does not match "ai" or "paint" in plain text', () => {
    const r = inspectAiFingerprint({ ...base, rawXmpFields: { 'dc:description': 'Fair maid, paint and fluxional air' } });
    expect(r.status).toBe('not_detected');
  });

  it('returns error for null metadata', () => {
    const r = inspectAiFingerprint(null);
    expect(r.status).toBe('error');
    expect(r.errorMessage).toBeTruthy();
  });
});
