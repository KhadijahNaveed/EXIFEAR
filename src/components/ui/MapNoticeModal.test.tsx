// Covers R1.4: Google Maps disclosure
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import MapNoticeModal, { GOOGLE_DISCLOSURE } from './MapNoticeModal';

afterEach(() => cleanup());

describe('MapNoticeModal', () => {
  it('renders the exact Google disclosure sentence and dialog semantics', () => {
    render(<MapNoticeModal onAcknowledge={() => undefined} />);
    expect(screen.getByText(GOOGLE_DISCLOSURE)).toBeTruthy();
    expect(GOOGLE_DISCLOSURE).toBe(
      'The map is loaded from Google Maps. This reveals the approximate area you are viewing to Google.',
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('moves initial focus into the dialog', () => {
    render(<MapNoticeModal onAcknowledge={() => undefined} />);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('calls onAcknowledge for "I understand"', () => {
    const onAcknowledge = vi.fn();
    render(<MapNoticeModal onAcknowledge={onAcknowledge} />);
    fireEvent.click(screen.getByRole('button', { name: 'I understand' }));
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel for "Not now" and Escape', () => {
    const onCancel = vi.fn();
    render(<MapNoticeModal onAcknowledge={() => undefined} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('traps focus with Tab and Shift+Tab', () => {
    render(<MapNoticeModal onAcknowledge={() => undefined} />);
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