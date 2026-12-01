import type { ReactNode } from 'react';
import type {
  AiFingerprintResult,
  ExtractedMetadata,
  GeocodeLoading,
  GeocodeResult,
  GpsData,
} from '../../types';
import { usePlacesReady } from '../../hooks/usePlacesReady';
import { formatPlace, nearestPlace } from '../../modules/placeNames';
import DemoDataBadge from '../ui/DemoDataBadge';
import styles from './MetadataTable.module.css';

export const NOT_FOUND = 'not found';
export const NOT_CHECKED = 'not checked';

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function formatCoords(gps: GpsData): string {
  return `${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}`;
}

export function compassPoint(degrees: number): string {
  const norm = ((degrees % 360) + 360) % 360;
  return COMPASS[Math.round(norm / 45) % 8];
}

export function formatBearing(degrees: number): string {
  const norm = ((Math.round(degrees) % 360) + 360) % 360;
  return `${norm}° ${compassPoint(norm)}`;
}

export function formatTimestamp(date: Date): string {
  return date.toLocaleString();
}

export function formatAiStatus(ai?: AiFingerprintResult): string {
  if (!ai) return NOT_CHECKED;
  switch (ai.status) {
    case 'detected':
      return 'AI markers detected';
    case 'not_detected':
      return 'no AI markers detected';
    default:
      return ai.errorMessage ? `check failed: ${ai.errorMessage}` : 'check failed';
  }
}

interface MetadataTableProps {
  metadata: ExtractedMetadata | null;
  isDemo?: boolean;
  aiFingerprint?: AiFingerprintResult;
  /** Google reverse-geocode state for this photo (absent before consent or when declined). */
  geocode?: GeocodeResult | GeocodeLoading;
}

interface Row {
  key: string;
  label: string;
  value: ReactNode | null;
  mono?: boolean;
  danger?: boolean;
}

function GeocodeLines({ geocode }: { geocode: GeocodeResult | GeocodeLoading }) {
  switch (geocode.status) {
    case 'loading':
      return (
        <span className={styles.place} aria-live="polite" data-testid="geocode-loading">
          Looking up the place…
        </span>
      );
    case 'success':
      return (
        <span className={styles.geocode} data-testid="geocode-result">
          <span className={styles.geoLabel}>{geocode.label}</span>
          {geocode.formattedAddress && (
            <span className={styles.place}>{geocode.formattedAddress}</span>
          )}
          <span className={styles.source}>via Google Maps</span>
        </span>
      );
    case 'no_results':
      return (
        <span className={styles.place} data-testid="geocode-none">
          Google found no address for this spot.
        </span>
      );
    case 'error':
    case 'timeout':
      return (
        <span className={styles.place} data-testid="geocode-error">
          Place name unavailable{geocode.error ? `: ${geocode.error}` : ''}
        </span>
      );
    default:
      return null;
  }
}

export default function MetadataTable({
  metadata,
  isDemo = false,
  aiFingerprint,
  geocode,
}: MetadataTableProps) {
  const m = metadata;
  const placesReady = usePlacesReady();
  // The offline city line is the fallback unless Google is loading or gave an answer.
  const offlineFallback =
    geocode === undefined ||
    geocode.status === 'error' ||
    geocode.status === 'timeout' ||
    geocode.status === 'unconfigured';
  const place =
    offlineFallback && placesReady && m?.gps ? nearestPlace(m.gps) : undefined;
  const rows: Row[] = [
    { key: 'gps', label: 'GPS coordinates', value: m?.gps ? formatCoords(m.gps) : null, mono: true, danger: !!m?.gps },
    { key: 'time', label: 'Captured', value: m?.timestamp ? formatTimestamp(m.timestamp) : null },
    { key: 'make', label: 'Camera make', value: m?.cameraMake || null },
    { key: 'model', label: 'Camera model', value: m?.cameraModel || null },
    {
      key: 'bearing',
      label: 'Camera direction',
      value: typeof m?.gpsBearing === 'number' ? formatBearing(m.gpsBearing) : null,
      mono: true,
    },
    { key: 'ai', label: 'AI fingerprint', value: formatAiStatus(aiFingerprint) },
  ];

  return (
    <table className={styles.table}>
      <caption className={styles.caption}>Photo metadata</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className={row.danger ? `${styles.row} ${styles.danger}` : styles.row} data-field={row.key}>
            <th scope="row" className={styles.label}>
              {row.label}
            </th>
            <td className={styles.value}>
              {row.value === null ? (
                <span className={styles.absent}>{NOT_FOUND}</span>
              ) : (
                <span className={row.mono ? styles.mono : undefined}>{row.value}</span>
              )}
              {row.key === 'gps' && m?.gps && geocode && <GeocodeLines geocode={geocode} />}
              {row.key === 'gps' && place && (
                <span className={styles.place} data-testid="place-name">{formatPlace(place)}</span>
              )}
              {isDemo && <DemoDataBadge className={styles.badge} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
