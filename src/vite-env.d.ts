/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Google Maps Platform key for Geocoding API v4 reverse lookups. Set in .env.local. */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
