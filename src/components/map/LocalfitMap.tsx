import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Crosshair, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Shop } from '../../types/domain';
import { getClientEnv, isExternalIntegrationsEnabled } from '../../config/env';
import {
  HCMC_CENTER,
  clusterShopsByRadius,
  getCategoryMarkerColor,
  resolveMapStyle,
  shopsToGeoJson,
} from '../../lib/mapEngine';

interface LocalfitMapProps {
  shops: Shop[];
  selectedShop: Shop | null;
  onSelectShop: (shop: Shop) => void;
  focusCoords?: { lat: number; lng: number; zoom?: number } | null;
  onUserLocation?: (coords: { lat: number; lng: number }) => void;
}

const SOURCE_ID = 'localfit-shops';

export function LocalfitMap({
  shops,
  selectedShop,
  onSelectShop,
  focusCoords,
  onUserLocation,
}: LocalfitMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const shopsRef = useRef<Shop[]>(shops);
  const onSelectShopRef = useRef(onSelectShop);
  shopsRef.current = shops;
  onSelectShopRef.current = onSelectShop;

  const [mapReady, setMapReady] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const env = getClientEnv();
  const externalEnabled = isExternalIntegrationsEnabled(env);
  const resolvedStyle = useMemo(
    () =>
      resolveMapStyle({
        preferredProvider: env.VITE_MAP_PROVIDER,
        geoapifyApiKey: env.VITE_GEOAPIFY_API_KEY,
        externalEnabled,
      }),
    [env.VITE_MAP_PROVIDER, env.VITE_GEOAPIFY_API_KEY, externalEnabled]
  );

  // Mount MapLibre GL JS once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container,
        style: resolvedStyle.styleUrl,
        center: [HCMC_CENTER.lng, HCMC_CENTER.lat],
        zoom: HCMC_CENTER.zoom,
        attributionControl: false,
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    mapRef.current = map;

    const loadTimeout = window.setTimeout(() => {
      if (!map.isStyleLoaded()) {
        setFallbackMode(true);
      }
    }, 6000);

    map.on('error', () => {
      if (!map.isStyleLoaded()) {
        setFallbackMode(true);
      }
    });

    map.on('load', () => {
      window.clearTimeout(loadTimeout);
      setFallbackMode(false);

      if (!map.getSource(SOURCE_ID)) {
        map.addSource(SOURCE_ID, {
          type: 'geojson',
          data: shopsToGeoJson(shopsRef.current),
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
          filter: ['==', ['get', 'slug'], ''],
          paint: {
            'circle-radius': 15,
            'circle-color': 'rgba(17, 17, 17, 0.12)',
            'circle-stroke-width': 2,
            'circle-stroke-color': '#111111',
          },
        });

        map.on('click', 'shop-clusters', async (e: maplibregl.MapLayerMouseEvent) => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['shop-clusters'] });
          const clusterId = features[0]?.properties?.cluster_id;
          const source = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
          if (!source || clusterId === undefined) return;
          try {
            const zoom = await source.getClusterExpansionZoom(Number(clusterId));
            const geom = features[0]?.geometry;
            if (geom && geom.type === 'Point') {
              const coords = geom.coordinates as [number, number];
              map.easeTo({ center: coords, zoom: Math.min(zoom, 16) });
            }
          } catch {
            // Ignore cluster expansion error
          }
        });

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

      setMapReady(true);
    });

    return () => {
      window.clearTimeout(loadTimeout);
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [resolvedStyle.styleUrl]);

  // Update GeoJSON data whenever filtered shops change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(shopsToGeoJson(shops));
    }
  }, [shops, mapReady]);

  // Fly to focused search coordinates or selected shop
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusCoords) return;
    map.flyTo({
      center: [focusCoords.lng, focusCoords.lat],
      zoom: focusCoords.zoom ?? 14.5,
      duration: 600,
    });
  }, [focusCoords, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (map.getLayer('shop-selected-ring')) {
      map.setFilter('shop-selected-ring', ['==', ['get', 'slug'], selectedShop?.slug ?? '']);
    }
    if (!selectedShop) return;
    map.easeTo({
      center: [selectedShop.lng, selectedShop.lat],
      zoom: Math.max(map.getZoom(), 14),
      duration: 450,
    });
  }, [selectedShop, mapReady]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Geolocation is unavailable in this browser.');
      return;
    }
    setLocating(true);
    setLocationMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocating(false);
        onUserLocation?.(coords);
        if (mapRef.current && mapReady) {
          mapRef.current.flyTo({ center: [coords.lng, coords.lat], zoom: 14.5, duration: 600 });
        }
      },
      () => {
        setLocating(false);
        setLocationMessage('Location access was denied. Centered on District 1, Ho Chi Minh City.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  // Deterministic coordinate projection for graceful fallback if WebGL/tile CDN is offline
  const fallbackClusters = useMemo(() => clusterShopsByRadius(shops, 0.35), [shops]);

  const projectPoint = (lat: number, lng: number) => {
    const minLat = 10.764;
    const maxLat = 10.812;
    const minLng = 106.670;
    const maxLng = 106.742;
    const x = ((lng - minLng) / (maxLng - minLng)) * 84 + 8;
    const y = (1 - (lat - minLat) / (maxLat - minLat)) * 80 + 10;
    return {
      left: `${Math.min(94, Math.max(6, x))}%`,
      top: `${Math.min(90, Math.max(8, y))}%`,
    };
  };

  return (
    <div
      data-testid="localfit-map-surface"
      data-provider={resolvedStyle.provider}
      data-shop-count={shops.length}
      className="relative w-full h-full min-h-[420px] bg-[#E8E7E1] overflow-hidden"
    >
      {/* Real MapLibre GL JS Canvas */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Resilient Saigon Cartographic Fallback when external tile network/WebGL is blocked */}
      {fallbackMode && (
        <div className="absolute inset-0 bg-[#ECECE6]">
          <svg
            className="w-full h-full opacity-55"
            viewBox="0 0 800 600"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <path
              d="M 520 0 C 510 140, 610 210, 565 340 C 525 450, 595 520, 650 600"
              fill="none"
              stroke="#C9D7DF"
              strokeWidth="44"
              strokeLinecap="round"
            />
            <path d="M 0 190 L 800 190 M 0 360 L 800 360 M 220 0 L 220 600 M 440 0 L 440 600" stroke="#D7D7CE" strokeWidth="1" />
          </svg>

          {/* Crisp undistorted district labels */}
          <span className="pointer-events-none absolute left-[46%] top-[56%] text-[11px] font-medium text-[#787872]">District 1</span>
          <span className="pointer-events-none absolute left-[24%] top-[49%] text-[11px] font-medium text-[#787872]">District 3</span>
          <span className="pointer-events-none absolute left-[76%] top-[24%] text-[11px] font-medium text-[#787872]">Thao Dien</span>
          <span className="pointer-events-none absolute left-[20%] top-[22%] text-[11px] font-medium text-[#787872]">Phu Nhuan</span>
          <span className="pointer-events-none absolute left-[56%] top-[28%] text-[11px] font-medium text-[#787872]">Binh Thanh</span>

          {fallbackClusters.map((cluster) => {
            const pos = projectPoint(cluster.lat, cluster.lng);
            const leadShop = cluster.shops[0];
            const isSelected = cluster.shops.some((s) => s.slug === selectedShop?.slug);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => onSelectShop(leadShop)}
                style={pos}
                aria-label={
                  cluster.count > 1
                    ? `${cluster.count} shops near ${leadShop.district}`
                    : `${leadShop.name} in ${leadShop.district}`
                }
                className={`absolute -translate-x-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] px-2.5 rounded-full border-2 border-white shadow-md text-xs font-semibold text-white flex items-center justify-center transition-transform cursor-pointer ${
                  isSelected ? 'scale-115 ring-2 ring-[#111111]' : 'hover:scale-105'
                }`}
              >
                <span
                  className="absolute inset-0 rounded-full -z-10"
                  style={{
                    backgroundColor:
                      cluster.count > 1 ? '#111111' : getCategoryMarkerColor(leadShop.categorySlug),
                  }}
                />
                {cluster.count > 1 ? cluster.count : leadShop.name.slice(0, 1)}
              </button>
            );
          })}
        </div>
      )}

      {/* Map Navigation Controls */}
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in map"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out map"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          aria-busy={locating}
          aria-label="Center map on my current location"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() =>
            mapRef.current?.flyTo({
              center: [HCMC_CENTER.lng, HCMC_CENTER.lat],
              zoom: HCMC_CENTER.zoom,
            })
          }
          aria-label="Reset map view to Ho Chi Minh City"
          className="h-11 w-11 lg:h-10 lg:w-10 rounded-md bg-white border border-[#E3E3DD] shadow-sm flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Location feedback */}
      {locationMessage && (
        <div
          role="status"
          className="absolute left-3 bottom-10 z-10 max-w-xs rounded-md bg-[#111111] text-[#F7F7F5] px-3 py-2 text-xs shadow-md"
        >
          {locationMessage}
        </div>
      )}

      {/* Discreet Desktop Category Pin Legend + Demo Map Attribution */}
      <div className="absolute left-3 bottom-2 z-10 flex flex-col gap-1.5 items-start">
        <div className="hidden md:flex items-center gap-3 rounded-md bg-white/92 backdrop-blur-sm border border-[#E3E3DD] px-3 py-1.5 text-[11px] text-[#575752] shadow-sm">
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
        <div className="rounded bg-white/90 px-2 py-0.5 text-[10px] text-[#575752] border border-[#E3E3DD]/70">
          {resolvedStyle.attributionLabel}
        </div>
      </div>
    </div>
  );
}
