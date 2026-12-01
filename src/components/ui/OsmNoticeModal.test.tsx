// Covers R1.4: OpenStreetMap disclosure
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import OsmNoticeModal, { OSM_DISCLOSURE } from './OsmNoticeModal';

afterEach(() => cleanup());

describe('OsmNoticeModal', () => {
  it('renders the exact disclosure sentence and dialog semantics', () => {
    render(<OsmNoticeModal onAcknowledge={() => undefined} />);
    expect(screen.getByText(OSM_DISCLOSURE)).toBeTruthy();
    expect(OSM_DISCLOSURE).toBe(
      "Map tiles are fetched from OpenStreetMap. This reveals the approximate area you are viewing to OpenStreetMap's tile servers.",
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('moves initial focus into the dialog', () => {
    render(<OsmNoticeModal onAcknowledge={() => undefined} />);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('calls onAcknowledge for "I understand"', () => {
    const onAcknowledge = vi.fn();
    render(<OsmNoticeModal onAcknowledge={onAcknowledge} />);
    fireEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel for "Not now" and Escape', () => {
    const onCancel = vi.fn();
    render(<OsmNoticeModal onAcknowledge={() => undefined} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('traps focus with Tab and Shift+Tab', () => {
    render(<OsmNoticeModal onAcknowledge={() => undefined} />);
    const dialog = screen.getByRole('dialog');
    const last = screen.getByRole('button', { name: 'Not now' });
    const first = screen.getByRole('button', { name: 'I understand' });
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});
