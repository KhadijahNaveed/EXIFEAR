// Covers R9.2, R9.4–R9.9: Blind the Ghost
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider, useAppContext } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Action, Photo } from '../../types';
import BlindGhostScreen from './BlindGhostScreen';

const cleanAll = vi.fn(() => Promise.resolve());
const cleanPhoto = vi.fn(() => Promise.resolve());
let isCleaning = false;

vi.mock('../../hooks/useCleaner', () => ({
  useCleaner: () => ({ cleanAll, cleanPhoto, isCleaning }),
}));
vi.mock('../particles/ParticleCanvas', () => ({ default: () => null }));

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
  URL.createObjectURL = vi.fn(() => 'blob:stub');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  isCleaning = false;
  vi.clearAllMocks();
});

function makePhoto(id: string, over: Partial<Photo> = {}): Photo {
  return {
    id,
    file: new File(['x'], `${id}.jpg`, { type: 'image/jpeg' }),
    objectUrl: `blob:${id}`,
    source: 'user',
    metadata: { c2paClaimPresent: false, rawXmpFields: {}, gps: { latitude: 41.8, longitude: -87.6 } },
    cleanStatus: 'idle',
    ...over,
  };
}

const done = (id: string): Photo =>
  makePhoto(id, { cleanStatus: 'done', cleanObjectUrl: `blob:c-${id}`, cleanFileName: `${id}-clean.jpg` });

let dispatchRef: ((a: Action) => void) | null = null;
function Capture(): null {
  dispatchRef = useAppContext().dispatch;
  return null;
}

function renderScreen(photos: Photo[]) {
  const result = render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter>
            <Capture />
            <BlindGhostScreen />
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
  act(() => dispatchRef?.({ type: 'PHOTOS_LOADED', photos }));
  return result;
}

describe('BlindGhostScreen', () => {
  it('shows the heading, caveat and navigation links', () => {
    renderScreen([makePhoto('a')]);
    expect(screen.getByRole('heading', { level: 1, name: /blind the ghost/i })).toBeTruthy();
    expect(
      screen.getByText(
        'Standard EXIF metadata has been removed. This process cannot guarantee removal of steganographic content or non-standard metadata.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /prevention guide/i }).getAttribute('href')).toBe('/prevention');
    expect(screen.getByRole('link', { name: /back to the story/i }).getAttribute('href')).toBe('/ghost-speaks');
  });

  it('calls cleanAll from the bulk button and reports counts', () => {
    renderScreen([makePhoto('a'), done('b')]);
    expect(screen.getByText(/of 2 photos cleaned/).textContent).toBe('1 of 2 photos cleaned');
    expect(screen.getByText(/still leak location/).textContent).toBe('1 still leak location');
    fireEvent.click(screen.getByRole('button', { name: /clean all photos/i }));
    expect(cleanAll).toHaveBeenCalledTimes(1);
  });

  it('disables the bulk button and shows progress while cleaning', () => {
    isCleaning = true;
    renderScreen([makePhoto('a', { cleanStatus: 'pending' }), done('b')]);
    expect((screen.getByRole('button', { name: /clean all photos/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Cleaning 2 of 2…/)).toBeTruthy();
  });

  it('partial failure keeps the download and the error', () => {
    renderScreen([done('a'), makePhoto('b', { cleanStatus: 'error', cleanError: 'Encoding failed.' })]);
    expect(screen.getByRole('link', { name: /download clean copy/i }).getAttribute('download')).toBe('a-clean.jpg');
    expect(screen.getByRole('alert').textContent).toBe('Encoding failed.');
    expect(screen.queryByRole('button', { name: /download all/i })).toBeNull();
  });

  it('blind ghost, calm message and download-all when everything is clean', () => {
    const { container } = renderScreen([done('a'), done('b')]);
    expect(container.querySelector('[data-state="blind"]')).toBeTruthy();
    expect(screen.getByText('The ghost is blind. Your clean copies reveal nothing.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /download all clean copies/i })).toBeTruthy();
  });

  it('ghost stays idle while nothing is clean', () => {
    const { container } = renderScreen([makePhoto('a')]);
    expect(container.querySelector('[data-state="idle"]')).toBeTruthy();
    expect(screen.queryByText(/The ghost is blind/)).toBeNull();
  });
});
