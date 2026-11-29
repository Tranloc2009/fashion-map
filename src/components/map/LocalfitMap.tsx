import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  AlertTriangle,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import type { Shop } from '../../types/domain';
import { MapShopCards } from './MapShopCards';
import { getClientEnv, isExternalIntegrationsEnabled } from '../../config/env';
import {
  HCMC_CENTER,
  MAP_ZOOM_STEP,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  clampMapZoom,
  clusterShopsByRadius,
  computeShopIdsSignature,
  getCategoryMarkerColor,
  resolveMapStyle,
  shopsToGeoJson,
  type MapCameraState,
  type MapViewportBounds,
} from '../../lib/mapEngine';

export interface FocusRequest {
  id: number;
  lat: number;
  lng: number;
  zoom?: number;
}

interface LocalfitMapProps {
  shops: Shop[];
  selectedShop: Shop | null;
  selectionPanRequestId: number;
  initialCamera: MapCameraState;
  onSelectShop: (shop: Shop) => void;
  focusRequest?: FocusRequest | null;
  onCameraChange?: (
    camera: MapCameraState,
    bounds: MapViewportBounds,
    userInitiated: boolean
  ) => void;
  onUserLocation?: (coords: { lat: number; lng: number }) => void;
  controlsTopClass?: string;
}

const SOURCE_ID = 'localfit-shops';
const USER_SOURCE_ID = 'localfit-user-location';

function LocalfitMapInner({
  shops,
  selectedShop,
  selectionPanRequestId,
  initialCamera,
  onSelectShop,
  focusRequest,
  onCameraChange,
  onUserLocation,
  controlsTopClass = 'top-[136px] lg:top-3',
}: LocalfitMapProps) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Refs keep callbacks & latest data fresh without triggering MapLibre reinitialization
  const shopsRef = useRef<Shop[]>(shops);
  const selectedShopSlugRef = useRef<string>(selectedShop?.slug ?? '');
  const onSelectShopRef = useRef(onSelectShop);
  const onCameraChangeRef = useRef(onCameraChange);
  const onUserLocationRef = useRef(onUserLocation);
  const initialCameraRef = useRef<MapCameraState>(initialCamera);
  const lastGeoJsonSignatureRef = useRef<string>('');
  const programmaticMoveRef = useRef<boolean>(false);
  const userMoveActiveRef = useRef<boolean>(false);
  const initCountRef = useRef<number>(0);

  shopsRef.current = shops;
  selectedShopSlugRef.current = selectedShop?.slug ?? '';
  onSelectShopRef.current = onSelectShop;
  onCameraChangeRef.current = onCameraChange;
  onUserLocationRef.current = onUserLocation;

  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [tileErrorMessage, setTileErrorMessage] = useState<string | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [initCount, setInitCount] = useState(0);
  const [currentZoom, setCurrentZoom] = useState<number>(() => clampMapZoom(initialCamera.zoom));
  const [locating, setLocating] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);
  const [expandedFallbackClusterId, setExpandedFallbackClusterId] = useState<string | null>(null);

  const env = useMemo(() => getClientEnv(), []);
  const externalEnabled = useMemo(() => isExternalIntegrationsEnabled(env), [env]);
  const resolvedStyle = useMemo(
    () =>
      resolveMapStyle({
        preferredProvider: env.VITE_MAP_PROVIDER,
        geoapifyApiKey: env.VITE_GEOAPIFY_API_KEY,
        externalEnabled,
      }),
    [env.VITE_MAP_PROVIDER, env.VITE_GEOAPIFY_API_KEY, externalEnabled]
  );

  const syncSurfaceCameraAttrs = useCallback((camera: MapCameraState) => {
    const el = surfaceRef.current;
    if (!el) return;
    el.dataset.zoom = camera.zoom.toFixed(2);
    el.dataset.centerLat = camera.lat.toFixed(5);
    el.dataset.centerLng = camera.lng.toFixed(5);
  }, []);

  // Mount MapLibre GL JS once per style URL or explicit user retry
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const startCam = initialCameraRef.current;
    const clampedStartZoom = clampMapZoom(startCam.zoom);
    let disposed = false;
    let map: maplibregl.Map;
    let styleLoaded = false;

    setMapStatus('loading');
    setTileErrorMessage(null);
    lastGeoJsonSignatureRef.current = '';

    try {
      map = new maplibregl.Map({
        container,
        style: resolvedStyle.styleUrl,
        center: [startCam.lng, startCam.lat],
        zoom: clampedStartZoom,
        minZoom: MIN_MAP_ZOOM,
        maxZoom: MAX_MAP_ZOOM,
        attributionControl: false,
      });
    } catch {
      setTileErrorMessage(
        'WebGL street map could not initialize in this browser. Using schematic directory fallback.'
      );
      setMapStatus('fallback');
      return;
    }

    initCountRef.current += 1;
    setInitCount(initCountRef.current);
    mapRef.current = map;
    syncSurfaceCameraAttrs({
      lat: startCam.lat,
      lng: startCam.lng,
      zoom: clampedStartZoom,
    });

    const enterTileFallback = (reason: string) => {
      if (disposed || styleLoaded) return;
      setTileErrorMessage(reason);
      setMapStatus('fallback');
    };

    const loadTimeout = window.setTimeout(() => {
      if (!styleLoaded && !map.isStyleLoaded()) {
        enterTileFallback(
          `Street map tiles from ${resolvedStyle.attributionLabel} timed out. Check your connection or retry.`
        );
      }
    }, 6500);

    map.on('error', () => {
      if (styleLoaded || map.isStyleLoaded()) {
        // Ignore transient tile cancellations after initial style is active
        return;
      }
      enterTileFallback(
        `Could not reach the street map tile server (${resolvedStyle.attributionLabel}). Check your connection and retry, or browse the labeled directory fallback below.`
      );
    });

    map.on('movestart', (e: maplibregl.MapLibreEvent<MouseEvent | TouchEvent | WheelEvent | undefined>) => {
      const hasInputEvent = Boolean(e.originalEvent);
      userMoveActiveRef.current = hasInputEvent && !programmaticMoveRef.current;
    });

    map.on('moveend', () => {
      if (disposed) return;
      const center = map.getCenter();
      const zoom = clampMapZoom(map.getZoom());
      const rawBounds = map.getBounds();
      const camera: MapCameraState = {
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
        zoom,
      };
      const bounds: MapViewportBounds = {
        north: rawBounds.getNorth(),
        south: rawBounds.getSouth(),
        east: rawBounds.getEast(),
        west: rawBounds.getWest(),
      };

      // Update camera attributes directly on DOM & ref without unnecessary full re-renders
      initialCameraRef.current = camera;
      syncSurfaceCameraAttrs(camera);
      setCurrentZoom((prev) => (Math.abs(prev - zoom) >= 0.05 ? zoom : prev));

      const wasUserInitiated = userMoveActiveRef.current;
      userMoveActiveRef.current = false;
      programmaticMoveRef.current = false;

      onCameraChangeRef.current?.(camera, bounds, wasUserInitiated);
    });

    map.on('load', () => {
      if (disposed) return;
      styleLoaded = true;
      window.clearTimeout(loadTimeout);
      setTileErrorMessage(null);

      if (!map.getSource(SOURCE_ID)) {
        const initialShops = shopsRef.current;
        lastGeoJsonSignatureRef.current = computeShopIdsSignature(initialShops);

        map.addSource(SOURCE_ID, {
          type: 'geojson',
          data: shopsToGeoJson(initialShops),
          cluster: true,
          clusterMaxZoom: 14,
          clusterRadius: 46,
        });

        // Cluster circles
        map.addLayer({
          id: 'shop-clusters',
          type: 'circle',
          source: SOURCE_ID,
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#111111',
            'circle-radius': ['step', ['get', 'point_count'], 18, 5, 22, 12, 26],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#F7F7F5',
          },
        });

        // Cluster counts
        map.addLayer({
          id: 'shop-cluster-count',
          type: 'symbol',
          source: SOURCE_ID,
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 12,
          },
          paint: {
            'text-color': '#F7F7F5',
          },
        });

        // Individual category-colored shop markers
        map.addLayer({
          id: 'shop-points',
          type: 'circle',
          source: SOURCE_ID,
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': ['get', 'markerColor'],
            'circle-radius': 8.5,
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#FFFFFF',
          },
        });

        // Selected shop highlight ring
        map.addLayer({
          id: 'shop-selected-ring',
          type: 'circle',
          source: SOURCE_ID,
          filter: ['==', ['get', 'slug'], selectedShopSlugRef.current],
          paint: {
            'circle-radius': 17,
            'circle-color': 'rgba(200, 62, 43, 0.16)',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#111111',
          },
        });

        // Selected shop elevated marker dot
        map.addLayer({
          id: 'shop-selected-point',
          type: 'circle',
          source: SOURCE_ID,
          filter: ['==', ['get', 'slug'], selectedShopSlugRef.current],
          paint: {
            'circle-color': ['get', 'markerColor'],
            'circle-radius': 10.5,
            'circle-stroke-width': 3,
            'circle-stroke-color': '#FFFFFF',
          },
        });

        // User location source (populated only when user clicks MAP-LOCATE)
        map.addSource(USER_SOURCE_ID, {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'user-location-halo',
          type: 'circle',
          source: USER_SOURCE_ID,
          paint: {
            'circle-radius': 16,
            'circle-color': 'rgba(29, 78, 216, 0.18)',
          },
        });
        map.addLayer({
          id: 'user-location-dot',
          type: 'circle',
          source: USER_SOURCE_ID,
          paint: {
            'circle-radius': 6.5,
            'circle-color': '#1D4ED8',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#FFFFFF',
          },
        });

        // MAP-CLUSTER: expand cluster smoothly within zoom limits
        map.on('click', 'shop-clusters', async (e: maplibregl.MapLayerMouseEvent) => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['shop-clusters'] });
          const clusterId = features[0]?.properties?.cluster_id;
          const source = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
          if (!source || clusterId === undefined) return;
          try {
            const expansionZoom = await source.getClusterExpansionZoom(Number(clusterId));
            const geom = features[0]?.geometry;
            if (geom && geom.type === 'Point') {
              const coords = geom.coordinates as [number, number];
              programmaticMoveRef.current = true;
              map.easeTo({
                center: coords,
                zoom: clampMapZoom(Math.max(expansionZoom, map.getZoom() + 1.5)),
                duration: 420,
              });
            }
          } catch {
            // Ignore transient cluster lookup error
          }
        });

        // MAP-SELECT-MARKER: select corresponding shop
        map.on('click', 'shop-points', (e: maplibregl.MapLayerMouseEvent) => {
          const slug = e.features?.[0]?.properties?.slug;
          const match = shopsRef.current.find((s) => s.slug === slug);
          if (match) {
            onSelectShopRef.current(match);
          }
        });

        map.on('mouseenter', 'shop-points', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'shop-points', () => {
          map.getCanvas().style.cursor = '';
        });
        map.on('mouseenter', 'shop-clusters', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'shop-clusters', () => {
          map.getCanvas().style.cursor = '';
        });
      }

      setMapStatus('ready');
    });

    // Keep MapLibre canvas sized cleanly on container resize / mobile tab switch without reinitializing
    let resizeRaf = 0;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            window.cancelAnimationFrame(resizeRaf);
            resizeRaf = window.requestAnimationFrame(() => {
              if (!disposed) {
                map.resize();
              }
            });
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      disposed = true;
      window.clearTimeout(loadTimeout);
      window.cancelAnimationFrame(resizeRaf);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [resolvedStyle.styleUrl, resolvedStyle.attributionLabel, retryAttempt, syncSurfaceCameraAttrs]);

  // Efficient GeoJSON update: only call setData when filtered shop set actually changes
  const shopsSignature = useMemo(() => computeShopIdsSignature(shops), [shops]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready') return;
    if (lastGeoJsonSignatureRef.current === shopsSignature) return;
    const source = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (source) {
      lastGeoJsonSignatureRef.current = shopsSignature;
      source.setData(shopsToGeoJson(shops));
    }
  }, [shops, shopsSignature, mapStatus]);

  // Explicit camera focus requests (geocoded search suggestion, district selection, route focus)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready' || !focusRequest) return;
    programmaticMoveRef.current = true;
    map.flyTo({
      center: [focusRequest.lng, focusRequest.lat],
      zoom: clampMapZoom(focusRequest.zoom ?? 14.5),
      duration: 550,
    });
  }, [focusRequest, mapStatus]);

  // Sync selected marker highlight ring immediately without reinitializing or overwriting restored camera
  const selectedSlug = selectedShop?.slug ?? '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready') return;
    if (map.getLayer('shop-selected-ring')) {
      map.setFilter('shop-selected-ring', ['==', ['get', 'slug'], selectedSlug]);
    }
    if (map.getLayer('shop-selected-point')) {
      map.setFilter('shop-selected-point', ['==', ['get', 'slug'], selectedSlug]);
    }
  }, [selectedSlug, mapStatus]);

  // Pan smoothly to selected shop ONLY on explicit user selection (selectionPanRequestId > 0)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStatus !== 'ready' || !selectedShop || selectionPanRequestId === 0) return;
    programmaticMoveRef.current = true;
    map.easeTo({
      center: [selectedShop.lng, selectedShop.lat],
      zoom: clampMapZoom(Math.max(map.getZoom(), 14.2)),
      duration: 420,
    });
  }, [selectedShop, selectionPanRequestId, mapStatus]);

  // MAP-ZOOM-IN
  const handleZoomIn = useCallback(() => {
    const map = mapRef.current;
    if (map && mapStatus === 'ready') {
      const nextZoom = clampMapZoom(map.getZoom() + MAP_ZOOM_STEP);
      if (nextZoom <= map.getZoom() + 0.01) return;
      programmaticMoveRef.current = false;
      userMoveActiveRef.current = true;
      map.easeTo({ zoom: nextZoom, duration: 380 });
      return;
    }
    setCurrentZoom((z) => clampMapZoom(z + MAP_ZOOM_STEP));
  }, [mapStatus]);

  // MAP-ZOOM-OUT
  const handleZoomOut = useCallback(() => {
    const map = mapRef.current;
    if (map && mapStatus === 'ready') {
      const nextZoom = clampMapZoom(map.getZoom() - MAP_ZOOM_STEP);
      if (nextZoom >= map.getZoom() - 0.01) return;
      programmaticMoveRef.current = false;
      userMoveActiveRef.current = true;
      map.easeTo({ zoom: nextZoom, duration: 380 });
      return;
    }
    setCurrentZoom((z) => clampMapZoom(z - MAP_ZOOM_STEP));
  }, [mapStatus]);

  // Reset camera to default Ho Chi Minh City view
  const handleResetView = useCallback(() => {
    const map = mapRef.current;
    if (map && mapStatus === 'ready') {
      programmaticMoveRef.current = true;
      map.flyTo({
        center: [HCMC_CENTER.lng, HCMC_CENTER.lat],
        zoom: HCMC_CENTER.zoom,
        duration: 500,
      });
    } else {
      setCurrentZoom(HCMC_CENTER.zoom);
      syncSurfaceCameraAttrs({ ...HCMC_CENTER });
    }
  }, [mapStatus, syncSurfaceCameraAttrs]);

  // MAP-LOCATE: request browser geolocation strictly on user click
  const handleLocateMe = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationFeedback({
        type: 'error',
        text: 'Browser geolocation is not supported on this device.',
      });
      return;
    }

    setLocating(true);
    setLocationFeedback(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocating(false);
        onUserLocationRef.current?.(coords);

        const map = mapRef.current;
        if (map && mapStatus === 'ready') {
          const userSource = map.getSource(USER_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
          userSource?.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [coords.lng, coords.lat] },
                properties: {},
              },
            ],
          });
          programmaticMoveRef.current = true;
          map.flyTo({
            center: [coords.lng, coords.lat],
            zoom: clampMapZoom(14.6),
            duration: 600,
          });
        }
        setLocationFeedback({
          type: 'info',
          text: 'Centered on your current location.',
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          setLocationFeedback({
            type: 'error',
            text: 'Location permission denied. Allow location access in browser settings to locate yourself.',
          });
        } else if (err.code === 2) {
          setLocationFeedback({
            type: 'error',
            text: 'Unable to determine your position right now. Try again shortly.',
          });
        } else {
          setLocationFeedback({
            type: 'error',
            text: 'Location lookup timed out. Check your signal and try again.',
          });
        }
      },
      { enableHighAccuracy: true, timeout: 6500, maximumAge: 30_000 }
    );
  }, [mapStatus]);

  const handleRetryTiles = useCallback(() => {
    setRetryAttempt((prev) => prev + 1);
  }, []);

  // Honest district-cluster directory fallback when street map tiles fail
  const fallbackClusters = useMemo(() => {
    if (mapStatus !== 'fallback') return [];
    return clusterShopsByRadius(shops, 0.9);
  }, [shops, mapStatus]);

  const isAtMaxZoom = currentZoom >= MAX_MAP_ZOOM - 0.05;
  const isAtMinZoom = currentZoom <= MIN_MAP_ZOOM + 0.05;

  return (
    <div
      ref={surfaceRef}
      data-testid="localfit-map-surface"
      data-provider={resolvedStyle.provider}
      data-shop-count={shops.length}
      data-map-status={mapStatus}
      data-init-count={initCount}
      data-zoom={currentZoom.toFixed(2)}
      data-center-lat={initialCameraRef.current.lat.toFixed(5)}
      data-center-lng={initialCameraRef.current.lng.toFixed(5)}
      className="relative w-full h-full min-h-[380px] bg-[#E8E7E1] overflow-hidden"
    >
      {/* Real MapLibre GL JS Canvas */}
      <div ref={containerRef} className="w-full h-full" />
      {mapStatus === 'ready' && mapRef.current && (
        <MapShopCards map={mapRef.current} shops={shops} onSelectShop={onSelectShop} />
      )}

      {/* Subtle initial tile loading indicator positioned clear of ShopPreviewPanel */}
      {mapStatus === 'loading' ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 top-[136px] lg:top-5 z-10 flex justify-center px-4"
        >
          <div className="inline-flex items-center gap-2 rounded-md bg-white/95 border border-[#E3E3DD] px-3.5 py-2 text-xs font-medium text-[#111111] shadow-sm">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#111111]" aria-hidden="true" />
            <span>Loading Ho Chi Minh City street map…</span>
          </div>
        </div>
      ) : null}

      {/* Honest, Clearly Labeled Tile Failure Fallback (Never a fake street map mockup) */}
      {mapStatus === 'fallback' ? (
        <div
          data-testid="map-tile-fallback"
          className={`absolute inset-0 z-10 bg-[#F7F7F5] flex flex-col overflow-y-auto pt-32 pb-24 lg:pt-6 lg:pb-14 px-4 lg:px-6 ${
            selectedShop ? 'lg:pr-[412px]' : 'lg:pr-16'
          }`}
        >
          <div
            role="alert"
            className="max-w-2xl rounded-lg border border-[#F5C6C0] bg-[#FEF6F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle
                className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-[#991B1B]">
                  Street map tiles unavailable
                </p>
                <p className="mt-0.5 text-xs text-[#7F1D1D] leading-relaxed">
                  {tileErrorMessage ??
                    'Map tiles could not be loaded. Retry or browse the labeled directory fallback below.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetryTiles}
              data-control="MAP-TILE-RETRY"
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#2A2A27] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry street map
            </button>
          </div>

          <div className="mt-5 max-w-2xl">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E3E3DD]">
              <p className="text-xs font-semibold text-[#111111]">
                Schematic Directory Fallback (Not a street map)
              </p>
              <span className="font-mono text-[11px] tabular-nums text-[#575752]">
                {shops.length} {shops.length === 1 ? 'store' : 'stores'} · {fallbackClusters.length}{' '}
                {fallbackClusters.length === 1 ? 'zone' : 'zones'}
              </span>
            </div>

            {fallbackClusters.length === 0 ? (
              <p className="mt-4 text-xs text-[#575752]">
                No stores match the current filters. Reset filters to view all Ho Chi Minh City
                listings.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fallbackClusters.map((cluster) => {
                  const lead = cluster.shops[0];
                  const isExpanded = expandedFallbackClusterId === cluster.id;
                  const containsSelected = cluster.shops.some((s) => s.slug === selectedShop?.slug);

                  if (cluster.count === 1) {
                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        onClick={() => onSelectShop(lead)}
                        data-control="MAP-SELECT-MARKER"
                        className={`text-left rounded-lg border p-3.5 bg-white transition-colors cursor-pointer ${
                          containsSelected
                            ? 'border-[#111111] ring-1 ring-[#111111]'
                            : 'border-[#E3E3DD] hover:border-[#111111]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#575752]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: getCategoryMarkerColor(lead.categorySlug) }}
                              aria-hidden="true"
                            />
                            {lead.categoryName}
                          </span>
                          <span>{lead.district}</span>
                        </div>
                        <p className="mt-1 font-display text-sm font-semibold text-[#111111]">
                          {lead.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#575752] truncate">{lead.address}</p>
                        <p className="mt-1 font-mono text-[10px] tabular-nums text-[#787872]">
                          {lead.lat.toFixed(4)}, {lead.lng.toFixed(4)}
                        </p>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={cluster.id}
                      className={`rounded-lg border bg-white p-3.5 ${
                        containsSelected ? 'border-[#111111]' : 'border-[#E3E3DD]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedFallbackClusterId((prev) =>
                            prev === cluster.id ? null : cluster.id
                          )
                        }
                        aria-expanded={isExpanded}
                        data-control="MAP-CLUSTER"
                        className="w-full min-h-[40px] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-[#111111] truncate">
                            {lead.district} · {lead.name} area
                          </p>
                          <p className="text-[11px] text-[#575752]">
                            {cluster.count} nearby stores · Tap to{' '}
                            {isExpanded ? 'collapse' : 'expand'}
                          </p>
                        </div>
                        <span className="h-7 min-w-[28px] px-2 rounded-full bg-[#111111] text-[#F7F7F5] font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0">
                          {cluster.count}
                        </span>
                      </button>

                      {isExpanded ? (
                        <ul className="mt-2.5 pt-2.5 border-t border-[#EFEFEB] space-y-1.5">
                          {cluster.shops.map((shop) => {
                            const active = shop.slug === selectedShop?.slug;
                            return (
                              <li key={shop.id}>
                                <button
                                  type="button"
                                  onClick={() => onSelectShop(shop)}
                                  data-control="MAP-SELECT-MARKER"
                                  className={`w-full min-h-[40px] px-2.5 py-1.5 rounded text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#111111] text-[#F7F7F5]'
                                      : 'hover:bg-[#F7F7F5] text-[#111111]'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-1.5 truncate">
                                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate font-medium">{shop.name}</span>
                                  </span>
                                  <span
                                    className={`text-[10px] shrink-0 ${
                                      active ? 'text-white/80' : 'text-[#575752]'
                                    }`}
                                  >
                                    {shop.categoryName}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Map Navigation Controls Stack (Zoom In, Zoom Out, Locate, Reset View) */}
      <div
        className={`absolute right-3 ${controlsTopClass} z-20 flex flex-col gap-1.5`}
        role="group"
        aria-label="Map navigation controls"
      >
        <button
          type="button"
          onClick={handleZoomIn}
          disabled={isAtMaxZoom || mapStatus === 'fallback'}
          data-control="MAP-ZOOM-IN"
          aria-label="Zoom in map"
          title={isAtMaxZoom ? 'Maximum zoom reached' : 'Zoom in'}
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={handleZoomOut}
          disabled={isAtMinZoom || mapStatus === 'fallback'}
          data-control="MAP-ZOOM-OUT"
          aria-label="Zoom out map"
          title={isAtMinZoom ? 'Minimum zoom reached' : 'Zoom out'}
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          aria-busy={locating}
          data-control="MAP-LOCATE"
          aria-label={locating ? 'Locating your position' : 'Locate me on map'}
          title="Locate me"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" aria-hidden="true" />
          ) : (
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={handleResetView}
          disabled={mapStatus === 'fallback'}
          aria-label="Reset map view to Ho Chi Minh City"
          title="Reset camera to Ho Chi Minh City"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Geolocation Loading / Error Feedback Banner */}
      {locating || locationFeedback ? (
        <div
          role={locationFeedback?.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`absolute left-3 bottom-[88px] lg:bottom-14 z-20 max-w-[300px] rounded-md px-3 py-2 text-xs shadow-md flex items-start justify-between gap-2 border ${
            locationFeedback?.type === 'error'
              ? 'bg-[#FEF6F5] text-[#991B1B] border-[#F5C6C0]'
              : 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
          }`}
        >
          <span className="leading-snug">
            {locating ? 'Requesting your current location…' : locationFeedback?.text}
          </span>
          {!locating ? (
            <button
              type="button"
              onClick={() => setLocationFeedback(null)}
              aria-label="Dismiss location notice"
              className="shrink-0 p-0.5 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Desktop Category Pin Legend + Attribution */}
      {mapStatus !== 'fallback' ? (
        <div className="pointer-events-none absolute left-3 bottom-2 z-10 hidden lg:flex flex-col gap-1.5 items-start">
          <div className="pointer-events-auto flex items-center gap-3 rounded-md bg-white/94 backdrop-blur-sm border border-[#E3E3DD] px-3 py-1.5 text-[11px] text-[#575752] shadow-sm">
            <Layers className="h-3.5 w-3.5 text-[#787872] shrink-0" aria-hidden="true" />
            {[
              { label: 'Vintage', color: '#B45309' },
              { label: 'Thrift', color: '#15803D' },
              { label: 'Secondhand', color: '#0F766E' },
              { label: 'Streetwear', color: '#111111' },
              { label: 'Local Brand', color: '#C83E2B' },
              { label: 'Avant-Garde', color: '#3730A3' },
            ].map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                {item.label}
              </span>
            ))}
          </div>
          <div className="pointer-events-auto rounded bg-white/90 px-2 py-0.5 text-[10px] text-[#575752] border border-[#E3E3DD]/70">
            {resolvedStyle.attributionLabel}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export const LocalfitMap = React.memo(LocalfitMapInner);
