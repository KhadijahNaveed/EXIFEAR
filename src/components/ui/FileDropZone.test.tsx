// Covers R2: Photo Upload
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppProvider, useAppContext } from '../../context/AppContext';
import FileDropZone from './FileDropZone';

function Probe(): React.ReactElement {
  const { state } = useAppContext();
  return <div data-testid="count">{state.photos.length}</div>;
}

function setup(variant: 'full' | 'compact'): void {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppProvider>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <FileDropZone variant={variant} />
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

describe('FileDropZone', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
  });

  it.each(['full', 'compact'] as const)(
    '%s: valid files load photos and navigate',
    async (variant) => {
      setup(variant);
      pick([new File(['x'], 'a.jpg', { type: 'image/jpeg' })]);
      await waitFor(() => expect(screen.getByText('ghost page')).toBeTruthy());
    },
  );

  it('shows per-file warnings for invalid files and stays on page', async () => {
    setup('full');
    pick([new File(['x'], 'doc.pdf', { type: 'application/pdf' })]);
    await waitFor(() => expect(screen.getByText(/doc\.pdf/)).toBeTruthy());
    expect(screen.getByTestId('count').textContent).toBe('0');
  });

  it('warns about oversized files', async () => {
    setup('compact');
    const big = new File(['x'], 'big.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 });
    pick([big]);
    await waitFor(() => expect(screen.getByText(/20 MB/)).toBeTruthy());
  });

  it('full zone opens picker on Enter and has hint text', () => {
    setup('full');
    const input = screen.getByTestId('file-input') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Pick Photos' }), {
      key: 'Enter',
    });
    expect(click).toHaveBeenCalled();
    expect(screen.getByText(/JPEG, PNG or WebP/)).toBeTruthy();
  });
});
