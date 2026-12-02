// Covers R12.2–R12.5: AI fingerprint badge
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import type { AiFingerprintResult } from '../../types';
import AiFingerprintBadge from './AiFingerprintBadge';

afterEach(() => cleanup());

const DISCLOSURE =
  'Missing C2PA or XMP markers do not prove a photo is not AI-generated, and present markers do not prove it is.';
const DETECTED_TEXT = 'AI Fingerprint Detected';
const NOT_DETECTED_TEXT = 'No AI fingerprint detected';
const ERROR_TEXT = 'AI fingerprint inspection could not be completed';

const detected: AiFingerprintResult = {
  status: 'detected',
  detectedFields: [
    { field: 'c2pa:manifest', value: 'C2PA Content Credentials present' },
    { field: 'Iptc4xmpExt:DigitalSourceType', value: 'IPTC: AI-generated' },
    { field: 'xmp:CreatorTool', value: 'Adobe Firefly' },
  ],
};
const notDetected: AiFingerprintResult = { status: 'not_detected' };
const errored: AiFingerprintResult = { status: 'error', errorMessage: 'No metadata available' };

describe('AiFingerprintBadge', () => {
  it('lists detected fields and values', () => {
    render(<AiFingerprintBadge result={detected} />);
    expect(screen.getByRole('heading', { name: DETECTED_TEXT })).toBeTruthy();
    expect(screen.getByText('c2pa:manifest')).toBeTruthy();
    expect(screen.getByText('C2PA Content Credentials present')).toBeTruthy();
    expect(screen.getByText('Iptc4xmpExt:DigitalSourceType')).toBeTruthy();
    expect(screen.getByText('IPTC: AI-generated')).toBeTruthy();
    expect(screen.getByText('xmp:CreatorTool')).toBeTruthy();
    expect(screen.getByText('Adobe Firefly')).toBeTruthy();
    expect(screen.queryByText(NOT_DETECTED_TEXT)).toBeNull();
  });

  it('truncates long values behind a Show more toggle', () => {
    const long = 'x'.repeat(200);
    render(
      <AiFingerprintBadge
        result={{ status: 'detected', detectedFields: [{ field: 'xmp:CreatorTool', value: long }] }}
      />,
    );
    expect(screen.queryByText(long)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getByText(long)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show less' })).toBeTruthy();
  });

  it('shows the exact not-detected text', () => {
    render(<AiFingerprintBadge result={notDetected} />);
    expect(screen.getByText(NOT_DETECTED_TEXT)).toBeTruthy();
    expect(screen.queryByText(DETECTED_TEXT)).toBeNull();
  });

  it('shows the error text and reason, and neither other text', () => {
    render(<AiFingerprintBadge result={errored} />);
    expect(screen.getByText(ERROR_TEXT)).toBeTruthy();
    expect(screen.getByText('No metadata available')).toBeTruthy();
    expect(screen.queryByText(DETECTED_TEXT)).toBeNull();
    expect(screen.queryByText(NOT_DETECTED_TEXT)).toBeNull();
  });

  it('shows a polite loading state when the result is undefined', () => {
    render(<AiFingerprintBadge result={undefined} />);
    const loading = screen.getByText('Checking for AI fingerprints…');
    expect(loading.getAttribute('aria-live')).toBe('polite');
  });

  for (const [name, result] of [
    ['loading', undefined],
    ['detected', detected],
    ['not_detected', notDetected],
    ['error', errored],
  ] as const) {
    it(`shows the disclosure in the ${name} state`, () => {
      render(<AiFingerprintBadge result={result} />);
      expect(screen.getByText(DISCLOSURE)).toBeTruthy();
    });
  }

  it('renders compact pills', () => {
    const { container, rerender } = render(<AiFingerprintBadge compact result={detected} />);
    expect(screen.getByText('AI marker')).toBeTruthy();
    expect(screen.queryByText(DISCLOSURE)).toBeNull();
    rerender(<AiFingerprintBadge compact result={errored} />);
    expect(screen.getByText('AI check failed')).toBeTruthy();
    rerender(<AiFingerprintBadge compact result={notDetected} />);
    expect(container.textContent).toBe('');
    rerender(<AiFingerprintBadge compact result={undefined} />);
    expect(container.textContent).toBe('');
  });

  it('shows a Demo Data badge only when isDemo', () => {
    render(<AiFingerprintBadge result={notDetected} isDemo />);
    expect(screen.getByText('Demo Data')).toBeTruthy();
    cleanup();
    render(<AiFingerprintBadge result={notDetected} />);
    expect(screen.queryByText('Demo Data')).toBeNull();
  });
});
