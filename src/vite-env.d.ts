/// <reference types="vite/client" />
/// <reference types="google.maps" />

interface ImportMetaEnv {
  /** Google Maps Platform key for Geocoding API v4 reverse lookups. Set in .env.local. */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
}

interface Window {
  /** Called by the Google Maps script on key, billing or referrer failure. */
  gm_authFailure?: () => void;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
