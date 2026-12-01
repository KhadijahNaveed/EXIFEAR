// Covers R4.3, R4.4, R4.5: MetadataTable
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MetadataTable, { formatBearing, formatCoords } from './MetadataTable';
import type { ExtractedMetadata } from '../../types';

const full: ExtractedMetadata = {
  gps: { latitude: 40.123456, longitude: -74.5 },
  timestamp: new Date(2024, 0, 2, 3, 4, 5),
  cameraMake: 'Acme',
  cameraModel: 'Z1',
  gpsBearing: 312,
  c2paClaimPresent: false,
  rawXmpFields: {},
};

describe('formatters', () => {
  it('formats bearing with compass point', () => {
    expect(formatBearing(312)).toBe('312° NW');
    expect(formatBearing(0)).toBe('0° N');
    expect(formatBearing(359.6)).toBe('0° N');
  });
  it('formats coords to 5 decimals', () => {
    expect(formatCoords({ latitude: 1.5, longitude: -2 })).toBe('1.50000, -2.00000');
  });
});

describe('MetadataTable', () => {
  it('renders all fields', () => {
    render(<MetadataTable metadata={full} />);
    expect(screen.getByText('40.12346, -74.50000')).toBeTruthy();
    expect(screen.getByText(new Date(2024, 0, 2, 3, 4, 5).toLocaleString())).toBeTruthy();
    expect(screen.getByText('Acme')).toBeTruthy();
    expect(screen.getByText('Z1')).toBeTruthy();
    expect(screen.getByText('312° NW')).toBeTruthy();
    expect(screen.getByText('not checked')).toBeTruthy();
    expect(screen.queryByText('not found')).toBeNull();
  });

  it('shows AI status when provided', () => {
    render(<MetadataTable metadata={full} aiFingerprint={{ status: 'detected' }} />);
    expect(screen.getByText('AI markers detected')).toBeTruthy();
  });

  it('shows not found for absent fields', () => {
    render(<MetadataTable metadata={{ c2paClaimPresent: false, rawXmpFields: {}, cameraMake: 'Acme' }} />);
    expect(screen.getAllByText('not found')).toHaveLength(4);
  });

  it('shows not found for every field-row when metadata is null', () => {
    render(<MetadataTable metadata={null} />);
    expect(screen.getAllByText('not found')).toHaveLength(5);
  });

  it('renders a badge per row when isDemo', () => {
    render(<MetadataTable metadata={null} isDemo />);
    expect(screen.getAllByText('Demo Data')).toHaveLength(6);
  });

  it('renders no badge when not demo', () => {
    render(<MetadataTable metadata={full} />);
    expect(screen.queryByText('Demo Data')).toBeNull();
  });
});
