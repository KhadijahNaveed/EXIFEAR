// Covers R5.4: Google-only map, no-key message and load failure message
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Photo } from '../../types';
import MapView, { NO_KEY_MESSAGE } from './MapView';

let googleOnError: ((reason: string) => void) | undefined;

vi.mock('./GoogleMapView', () => ({
  default: ({ onError }: { onError?: (reason: string) => void }) => {
    googleOnError = onError;
    return <div data-testid="google-view" />;
  },
}));

const photos: Photo[] = [];

function renderView() {
  return render(
    <MemoryRouter>
      <MapView photos={photos} onSelectPhoto={vi.fn()} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('MapView', () => {
  it('shows a message with a photos link and no map without a key', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
    renderView();
    expect(screen.getByText(NO_KEY_MESSAGE)).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/photos');
    expect(screen.queryByTestId('google-view')).toBeNull();
  });

  it('renders the Google map with a key', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key');
    renderView();
    expect(screen.getByTestId('google-view')).toBeTruthy();
  });

  it('shows an error message with a photos link when Google reports a failure', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key');
    renderView();
    act(() => googleOnError?.('boom'));
    expect(screen.getByText('The map could not load: boom. Your photo data is still shown in the photo grid.')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/photos');
    expect(screen.queryByTestId('google-view')).toBeNull();
  });
});