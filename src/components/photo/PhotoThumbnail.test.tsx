// Covers R8.4, R8.5, R8.6: photo grid eye indicators
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import type { AiFingerprintResult, Photo } from '../../types';
import PhotoThumbnail from './PhotoThumbnail';

const playSound = vi.fn();
vi.mock('../../context/SoundContext', () => ({
  useSoundContext: () => ({ playSound, muted: false, toggleMute: () => undefined }),
}));
vi.mock('../../hooks/usePlacesReady', () => ({ usePlacesReady: () => false }));

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  playSound.mockClear();
});

function makePhoto(over: Partial<Photo> = {}, gps = true): Photo {
  return {
    id: 'p1',
    file: new File(['x'], 'beach.jpg', { type: 'image/jpeg' }),
    objectUrl: 'blob:p1',
    source: 'user',
    metadata: {
      c2paClaimPresent: false,
      rawXmpFields: {},
      cameraModel: 'Pixel 7',
      ...(gps ? { gps: { latitude: 41.8123, longitude: -87.6456 } } : {}),
    },
    cleanStatus: 'idle',
    ...over,
  };
}

function renderThumb(photo: Photo, isDemo = false) {
  return render(
    <ReducedMotionProvider>
      <MemoryRouter>
        <PhotoThumbnail photo={photo} isDemo={isDemo} />
      </MemoryRouter>
    </ReducedMotionProvider>,
  );
}

describe('PhotoThumbnail', () => {
  it('shows a red glowing eye and "Location data found" for GPS photos', () => {
    renderThumb(makePhoto());
    expect(screen.getByText('Location data found')).toBeTruthy();
    expect(screen.getByTestId('eye-badge').className).toMatch(/eyeBadgeRed/);
    expect(screen.getByText('41.81, -87.65')).toBeTruthy();
    expect(screen.getByText('Pixel 7')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/photos/p1');
    expect(screen.getByAltText('beach.jpg')).toBeTruthy();
  });

  it('shows a dim eye and "No location data" without GPS', () => {
    renderThumb(makePhoto({}, false));
    expect(screen.getByText('No location data')).toBeTruthy();
    expect(screen.getByTestId('eye-badge').className).toMatch(/eyeBadgeDim/);
  });

  it('shows Reading… while metadata is null', () => {
    renderThumb(makePhoto({ metadata: null }));
    expect(screen.getByText('Reading…')).toBeTruthy();
  });

  it('shows Metadata unreadable when extraction failed', () => {
    renderThumb(makePhoto({ metadata: null, extractionError: 'bad' }));
    expect(screen.getByText('Metadata unreadable')).toBeTruthy();
    expect(screen.queryByText('Reading…')).toBeNull();
  });

  it('shows a "View details" label inside the single card link', () => {
    renderThumb(makePhoto());
    expect(screen.getByText(/View details/)).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('shows an AI status pill for every status', () => {
    const cases: Array<[AiFingerprintResult | undefined, string]> = [
      [undefined, 'AI: checking…'],
      [{ status: 'not_detected' }, 'AI: none found'],
      [{ status: 'detected' }, 'AI marker found'],
      [{ status: 'error' }, 'AI check failed'],
    ];
    for (const [result, label] of cases) {
      const { unmount } = render(
        <ReducedMotionProvider>
          <MemoryRouter>
            <PhotoThumbnail photo={makePhoto()} aiFingerprint={result} />
          </MemoryRouter>
        </ReducedMotionProvider>,
      );
      expect(screen.getByText(label)).toBeTruthy();
      unmount();
    }
  });

  it('shows a Demo Data badge only when isDemo', () => {
    renderThumb(makePhoto(), true);
    expect(screen.getByText('Demo Data')).toBeTruthy();
    cleanup();
    renderThumb(makePhoto());
    expect(screen.queryByText('Demo Data')).toBeNull();
  });

  it('plays gps_hover once when the eye is entered twice quickly', () => {
    renderThumb(makePhoto());
    const eye = screen.getByTestId('eye-badge');
    fireEvent.pointerEnter(eye);
    fireEvent.pointerEnter(eye);
    expect(playSound).toHaveBeenCalledTimes(1);
    expect(playSound).toHaveBeenCalledWith('gps_hover');
  });

  it('does not play a sound for photos without GPS', () => {
    renderThumb(makePhoto({}, false));
    fireEvent.pointerEnter(screen.getByTestId('eye-badge'));
    expect(playSound).not.toHaveBeenCalled();
  });
});
