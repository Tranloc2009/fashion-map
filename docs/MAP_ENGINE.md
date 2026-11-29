# LOCALFIT — Map Engine Specification

## 1. Provider Abstraction (`src/lib/mapEngine.ts`)
- **Renderer**: `maplibre-gl` (MapLibre GL JS).
- **Tile Provider Resolution (`resolveMapStyle`)**:
  - When `VITE_GEOAPIFY_API_KEY` is configured and `VITE_MAP_PROVIDER=geoapify`, resolves to Geoapify Positron vector tile style (`https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=...`).
  - When unconfigured in local preview, falls back cleanly to CARTO Positron GL style (never hitting unrestricted public OpenStreetMap raster tile servers).
  - If external vector tiles or WebGL are blocked in an offline/sandboxed environment, `LocalfitMap` renders an interactive Saigon coordinate & cluster overlay so markers and previews remain 100% functional.

## 2. Geocoding & Reverse Geocoding
- Exposed through server-side proxy endpoints `GET /api/geocode` and `GET /api/reverse-geocode` in `server.ts`.
- Uses server-only `GEOAPIFY_API_KEY` when configured; gracefully falls back to Ho Chi Minh City local district & boutique geocoding index when unset.

## 3. Spatial & MVP Navigation
- PostGIS `GEOGRAPHY(POINT, 4326)` + GIST index in `supabase/migrations/202611280001_initial_schema.sql`.
- GeoJSON marker clustering (`cluster: true`, `clusterMaxZoom: 14`, `clusterRadius: 46`) with click-to-expand and category-colored pins.
- Browser Geolocation API powers the on-demand "Center map on my current location" control.
- External walking/motorbike directions link (`buildExternalDirectionsUrl`) replaces a heavy in-app routing engine for MVP.
