// Covers R9.2, R9.4–R9.9: Blind the Ghost
import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import type { Photo } from '../../types';
import CleanPhotoCard from './CleanPhotoCard';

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

afterEach(() => cleanup());

function makePhoto(over: Partial<Photo> = {}): Photo {
  return {
    id: 'p1',
    file: new File(['x'], 'IMG_1.jpg', { type: 'image/jpeg' }),
    objectUrl: 'blob:p1',
    source: 'user',
    metadata: {
      c2paClaimPresent: false,
      rawXmpFields: {},
      gps: { latitude: 41.8, longitude: -87.6 },
      cameraModel: 'iPhone 13',
    },
    cleanStatus: 'idle',
    ...over,
  };
}

function renderCard(photo: Photo, onClean = vi.fn()) {
  render(
    <ReducedMotionProvider>
      <CleanPhotoCard photo={photo} onClean={onClean} />
    </ReducedMotionProvider>,
  );
  return onClean;
}

describe('CleanPhotoCard', () => {
  it('idle: shows the leak summary and calls onClean', () => {
    const onClean = renderCard(makePhoto());
    expect(screen.getByText(/GPS · iPhone 13/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /clean this photo/i }));
    expect(onClean).toHaveBeenCalledWith('p1');
  });

  it('pending: shows busy indicator and no download', () => {
    renderCard(makePhoto({ cleanStatus: 'pending' }));
    expect(screen.getByTestId('clean-photo-card').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Cleaning…')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
  });

  it('done: shows a download link with the clean file name', () => {
    renderCard(
      makePhoto({ cleanStatus: 'done', cleanObjectUrl: 'blob:clean', cleanFileName: 'IMG_1-clean.jpg' }),
    );
    const link = screen.getByRole('link', { name: /download clean copy/i });
    expect(link.getAttribute('href')).toBe('blob:clean');
    expect(link.getAttribute('download')).toBe('IMG_1-clean.jpg');
    expect(screen.getByText(/Clean$/)).toBeTruthy();
  });

  it('error: shows the alert and no download link', () => {
    renderCard(makePhoto({ cleanStatus: 'error', cleanError: 'Encoding failed.' }));
    expect(screen.getByRole('alert').textContent).toBe('Encoding failed.');
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
  });

  it('never says clean before done', () => {
    renderCard(makePhoto({ cleanStatus: 'pending' }));
    expect(screen.queryByText(/^✓/)).toBeNull();
    expect(screen.queryByText('Clean')).toBeNull();
  });
});
