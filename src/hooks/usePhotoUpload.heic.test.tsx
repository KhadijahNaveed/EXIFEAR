// Covers R11.2–R11.4: HEIC upload integration
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppProvider, useAppContext } from '../context/AppContext';
import FileDropZone from '../components/ui/FileDropZone';
import { checkHeicSupport } from '../modules/heicChecker';

vi.mock('../modules/heicChecker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../modules/heicChecker')>();
  return { ...actual, checkHeicSupport: vi.fn() };
});

const mockCheck = vi.mocked(checkHeicSupport);

function Probe(): React.ReactElement {
  const { state } = useAppContext();
  return <div data-testid="count">{state.photos.length}</div>;
}

function setup(): void {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppProvider>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <FileDropZone variant="compact" />
                <Probe />
              </>
            }
          />
          <Route path="/ghost-speaks" element={<div>ghost page</div>} />
        </Routes>
      </AppProvider>
    </MemoryRouter>,
  );
}

function pick(files: File[]): void {
  fireEvent.change(screen.getByTestId('file-input'), { target: { files } });
}

const heic = (): File => new File(['x'], 'img.heic', { type: 'image/heic' });
const MSG =
  'img.heic: HEIC format is not supported in this browser. Convert it to JPEG before uploading.';

describe('HEIC upload integration', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    mockCheck.mockReset();
  });

  it('accepts a supported HEIC file', async () => {
    mockCheck.mockResolvedValue('supported');
    setup();
    pick([heic()]);
    await waitFor(() => expect(screen.getByText('ghost page')).toBeTruthy());
  });

  it('shows the R11.3 message for unsupported HEIC', async () => {
    mockCheck.mockResolvedValue('unsupported');
    setup();
    pick([heic()]);
    expect(await screen.findByText(MSG)).toBeTruthy();
    expect(screen.getByTestId('count').textContent).toBe('0');
  });

  it('shows the R11.3 message on probe timeout', async () => {
    mockCheck.mockResolvedValue('timeout');
    setup();
    pick([heic()]);
    expect(await screen.findByText(MSG)).toBeTruthy();
    expect(screen.getByTestId('count').textContent).toBe('0');
  });

  it('does not probe non-HEIC files', async () => {
    setup();
    pick([new File(['x'], 'a.jpg', { type: 'image/jpeg' })]);
    await waitFor(() => expect(screen.getByText('ghost page')).toBeTruthy());
    expect(mockCheck).not.toHaveBeenCalled();
  });
});
