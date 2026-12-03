// Covers R5.1, R5.2, R5.4, R5.5, R1.4: Google map with clustered photo markers

import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import type { Photo } from '../../types';
import styles from './GoogleMapView.module.css';

interface GoogleMapViewProps {
  photos: Photo[];
  onSelectPhoto: (id: string) => void;
  /** Called when Google fails to load so the parent can show an explanatory message. */
  onError?: (reason: string) => void;
}

const MAX_SINGLE_ZOOM = 16;

const MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#111111' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#b8b2a0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0a0a0a' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#050a0d' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1c1c1c' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4a1410' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

const EYE_PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40">' +
  '<path d="M16 39C16 39 2 25 2 15a14 14 0 0 1 28 0c0 10-14 24-14 24z" fill="#1a1a1a" stroke="#cc2200" stroke-width="2"/>' +
  '<ellipse cx="16" cy="15" rx="9" ry="6" fill="#d4d4d4"/>' +
  '<circle cx="16" cy="15" r="4.5" fill="#cc2200"/><circle cx="16" cy="15" r="2" fill="#0a0a0a"/></svg>';
const EYE_PIN_URL = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(EYE_PIN_SVG)}`;

function clusterSvg(count: number): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">' +
    '<circle cx="22" cy="22" r="20" fill="#cc2200" fill-opacity="0.85" stroke="#d4d4d4" stroke-width="2"/>' +
    `<text x="22" y="27" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#ffffff">${count}</text></svg>`
  );
}

let optionsSet = false;

function getKey(): string {
  return import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
}

export default function GoogleMapView({ photos, onSelectPhoto, onError }: GoogleMapViewProps): React.ReactElement {
  const key = getKey();
  const containerRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelectPhoto);
  onSelectRef.current = onSelectPhoto;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    let clusterer: MarkerClusterer | null = null;
    let markers: google.maps.Marker[] = [];

    const previousAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (cancelled) return;
      const reason = 'Google rejected the map key, billing or referrer settings';
      setError(reason);
      onErrorRef.current?.(reason);
    };

    async function init(): Promise<void> {
      if (!optionsSet) {
        setOptions({ key, v: 'weekly' });
        optionsSet = true;
      }
      await importLibrary('maps');
      await importLibrary('marker');
      const container = containerRef.current;
      if (cancelled || !container) return;
      const map = new google.maps.Map(container, {
        center: { lat: 0, lng: 0 },
        zoom: 2,
        mapTypeId: 'roadmap',
        styles: MAP_STYLES,
        mapTypeControl: true,
        mapTypeControlOptions: {
          mapTypeIds: ['roadmap', 'satellite', 'hybrid', 'terrain'],
          style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
          position: google.maps.ControlPosition.TOP_LEFT,
        },
        disableDefaultUI: false,
        zoomControl: true,
        minZoom: 0,
        maxZoom: 21,
        gestureHandling: 'greedy',
      });
      const bounds = new google.maps.LatLngBounds();
      markers = photos.flatMap((photo) => {
        const gps = photo.metadata?.gps;
        if (!gps) return [];
        const position = { lat: gps.latitude, lng: gps.longitude };
        const marker = new google.maps.Marker({
          position,
          title: photo.file.name,
          icon: { url: EYE_PIN_URL },
        });
        marker.addListener('click', () => onSelectRef.current(photo.id));
        bounds.extend(position);
        return [marker];
      });
      clusterer = new MarkerClusterer({
        map,
        markers,
        renderer: {
          render: ({ count, position }) =>
            new google.maps.Marker({
              position,
              label: undefined,
              zIndex: 1000 + count,
              icon: {
                url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(clusterSvg(count))}`,
              },
            }),
        },
      });
      map.fitBounds(bounds);
      if (markers.length > 0) {
        google.maps.event.addListenerOnce(map, 'idle', () => {
          const zoom = map.getZoom();
          if (zoom !== undefined && zoom > MAX_SINGLE_ZOOM) map.setZoom(MAX_SINGLE_ZOOM);
        });
      }
      if (!cancelled) setStatus('ready');
    }

    init().catch((e: unknown) => {
      if (cancelled) return;
      const reason = e instanceof Error ? e.message : 'unknown error';
      setError(reason);
      onErrorRef.current?.(reason);
    });

    return () => {
      cancelled = true;
      window.gm_authFailure = previousAuthFailure;
      clusterer?.clearMarkers();
      markers.forEach((m) => {
        google.maps.event.clearInstanceListeners(m);
        m.setMap(null);
      });
    };
  }, [key, photos]);

  if (!key) {
    return <p className={styles.message}>Map unavailable: no Google Maps key is configured.</p>;
  }
  if (error) {
    return (
      <div className={styles.message} role="alert">
        <p>{`The map could not load: ${error}. Your photo data is still shown in the photo grid.`}</p>
        <Link to="/photos" className={styles.link}>
          Back to your photos
        </Link>
      </div>
    );
  }
  return (
    <div className={styles.wrapper}>
      {status === 'loading' && <p className={styles.loading}>Summoning the mapâ€¦</p>}
      <div ref={containerRef} className={styles.map} data-testid="google-map" />
    </div>
  );
}
