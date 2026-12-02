// Covers R5.3: marker detail panel
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../../context/AppContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { SoundProvider } from '../../context/SoundContext';
import type { Photo } from '../../types';
import MarkerDetailPanel from './MarkerDetailPanel';

vi.mock('../../hooks/usePlacesReady', () => ({ usePlacesReady: () => false }));

afterEach(() => cleanup());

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

const photo: Photo = {
  id: 'p1',
  file: new File(['x'], 'beach.jpg', { type: 'image/jpeg' }),
  objectUrl: 'blob:p1',
  source: 'sample',
  metadata: {
    gps: { latitude: 41.8, longitude: -87.6 },
    cameraMake: 'Acme',
    cameraModel: 'Z1',
    c2paClaimPresent: false,
    rawXmpFields: {},
  },
  cleanStatus: 'idle',
  geocode: { status: 'success', label: 'Lakeview Park', formattedAddress: '1 Lake St' },
};

function renderPanel(isDemo: boolean, onClose = vi.fn(), labels?: string[]) {
  render(
    <AppProvider>
      <SoundProvider>
        <ReducedMotionProvider>
          <MemoryRouter>
            <MarkerDetailPanel photo={photo} isDemo={isDemo} onClose={onClose} inferenceLabels={labels} />
          </MemoryRouter>
        </ReducedMotionProvider>
      </SoundProvider>
    </AppProvider>,
  );
  return onClose;
}

describe('MarkerDetailPanel', () => {
  it('shows preview, coordinates and place name', () => {
    renderPanel(false);
    expect(screen.getByRole('img', { name: 'beach.jpg' }).getAttribute('src')).toBe('blob:p1');
    expect(screen.getByText('41.80000, -87.60000')).toBeTruthy();
    expect(screen.getByTestId('geocode-result').textContent).toContain('Lakeview Park');
    expect(screen.queryAllByText('Demo Data')).toHaveLength(0);
  });

  it('shows Demo Data badges and inference labels in sample sessions', () => {
    renderPanel(true, vi.fn(), ['Inference: you may spend evenings here.']);
    expect(screen.getByText('Inference: you may spend evenings here.')).toBeTruthy();
    expect(screen.getAllByText('Demo Data').length).toBeGreaterThan(1);
  });

  it('closes via the Close button and Escape', () => {
    const onClose = renderPanel(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('focuses the heading and links to details and blind ghost', () => {
    renderPanel(false);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'beach.jpg' }));
    expect(screen.getByRole('link', { name: 'Open full details' }).getAttribute('href')).toBe('/photos/p1');
    expect(screen.getByRole('link', { name: 'Blind this photo' }).getAttribute('href')).toBe('/blind-ghost');
    expect(screen.getByRole('dialog').getAttribute('aria-labelledby')).toBeTruthy();
  });
});
