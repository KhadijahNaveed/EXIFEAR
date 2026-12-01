// Covers R3.1–R3.4, R3.6: sample photos
import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SamplePhotosButton from './SamplePhotosButton';
import { AppProvider, useAppContext } from '../../context/AppContext';
import type { Photo } from '../../types/index';

const loadMock = vi.fn();
vi.mock('../../modules/sampleLoader', () => ({
  loadSamplePhotos: () => loadMock(),
}));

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

function makePhoto(source: 'sample' | 'user'): Photo {
  return {
    id: `p-${source}`,
    file: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    objectUrl: 'blob:test',
    source,
    metadata: null,
    cleanStatus: 'idle',
  };
}

function Probe(): React.ReactElement {
  const { state } = useAppContext();
  return (
    <div data-testid="probe">
      {state.photos.length}:{String(state.isSampleSession)}
    </div>
  );
}

function Seed(): null {
  const { dispatch } = useAppContext();
  useEffect(() => {
    dispatch({ type: 'PHOTOS_LOADED', photos: [makePhoto('user')] });
  }, [dispatch]);
  return null;
}

function setup(seed = false) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={['/']}>
        {seed && <Seed />}
        <Probe />
        <Routes>
          <Route path="/" element={<SamplePhotosButton />} />
          <Route path="/ghost-speaks" element={<div>ghost-page</div>} />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('SamplePhotosButton', () => {
  beforeEach(() => {
    loadMock.mockReset();
  });

  it('loads samples, dispatches, marks sample session and navigates', async () => {
    loadMock.mockResolvedValue([makePhoto('sample'), makePhoto('sample')]);
    setup();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true');
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(screen.getByText('ghost-page')).toBeTruthy());
    expect(screen.getByTestId('probe').textContent).toBe('2:true');
  });

  it('shows an error and stays on the page when loading fails', async () => {
    loadMock.mockRejectedValue(new Error('nope'));
    setup();
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() =>
      expect(screen.getByText('Sample data is unavailable. Please try again.')).toBeTruthy(),
    );
    expect(screen.queryByText('ghost-page')).toBeNull();
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('is hidden when photos are already loaded', async () => {
    setup(true);
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('1:false'));
    expect(screen.queryByRole('button')).toBeNull();
  });
});
