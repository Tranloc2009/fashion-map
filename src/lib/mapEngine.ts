import type { PriceTier, Shop, ShopCategorySlug } from '../types/domain';
import { DESIGN_TOKENS } from '../config/designTokens';
import {
  isPriceFilterMatch,
  matchesVietnameseQuery,
  type PriceFilterValue,
} from './searchEngine';

export const HCMC_CENTER = {
  lng: 106.7009,
  lat: 10.7769,
  zoom: 12.8,
} as const;

export const MIN_MAP_ZOOM = 10;
export const MAX_MAP_ZOOM = 18;
export const MAP_ZOOM_STEP = 1;

export const HCMC_BOUNDS = {
  minLat: 10.35,
  maxLat: 11.16,
  minLng: 106.35,
  maxLng: 107.05,
} as const;

export interface MapCameraState {
  lat: number;
  lng: number;
  zoom: number;
}

export interface MapViewportBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export function clampMapZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return HCMC_CENTER.zoom;
  return Math.min(MAX_MAP_ZOOM, Math.max(MIN_MAP_ZOOM, Number(zoom.toFixed(2))));
}

export function isValidViewportBounds(bounds: unknown): bounds is MapViewportBounds {
  if (!bounds || typeof bounds !== 'object') return false;
  const b = bounds as Record<string, unknown>;
  return (
    typeof b.north === 'number' &&
    typeof b.south === 'number' &&
    typeof b.east === 'number' &&
    typeof b.west === 'number' &&
    Number.isFinite(b.north) &&
    Number.isFinite(b.south) &&
    Number.isFinite(b.east) &&
    Number.isFinite(b.west) &&
    b.north > b.south &&
    b.east > b.west
  );
}

export function isShopWithinBounds(
  shop: Pick<Shop, 'lat' | 'lng'>,
  bounds: MapViewportBounds
): boolean {
  return (
    shop.lat >= bounds.south &&
    shop.lat <= bounds.north &&
    shop.lng >= bounds.west &&
    shop.lng <= bounds.east
  );
}

export function hasSignificantCameraMove(
  prev: MapCameraState,
  next: MapCameraState
): boolean {
  const latDelta = Math.abs(prev.lat - next.lat);
  const lngDelta = Math.abs(prev.lng - next.lng);
  const zoomDelta = Math.abs(prev.zoom - next.zoom);
  return latDelta >= 0.0025 || lngDelta >= 0.0025 || zoomDelta >= 0.35;
}

export function computeShopIdsSignature(shops: ReadonlyArray<Pick<Shop, 'id'>>): string {
  return shops.map((s) => s.id).join('|');
}

export type MapProviderId = 'geoapify' | 'carto-fallback';

export interface ResolvedMapStyle {
  provider: MapProviderId;
  styleUrl: string;
  attributionLabel: string;
  usesApiKey: boolean;
}

/**
 * Resolves the MapLibre style URL through an abstraction so the tile provider
 * can be swapped cleanly without changing map UI components.
 * Uses Geoapify vector tiles when VITE_GEOAPIFY_API_KEY is configured,
 * and falls back to CARTO Positron GL style in local/preview environments
 * rather than hitting public OpenStreetMap raster tile servers.
 */
export function resolveMapStyle(options: {
  preferredProvider?: MapProviderId;
  geoapifyApiKey?: string;
  externalEnabled?: boolean;
}): ResolvedMapStyle {
  const apiKey = options.geoapifyApiKey?.trim() ?? '';
  const externalEnabled = options.externalEnabled ?? true;
  const wantsGeoapify = (options.preferredProvider ?? 'geoapify') === 'geoapify';

  if (externalEnabled && wantsGeoapify && apiKey.length > 0) {
    const encodedKey = encodeURIComponent(apiKey);
    return {
      provider: 'geoapify',
      styleUrl: `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${encodedKey}`,
      attributionLabel: 'Geoapify · OpenMapTiles · OSM',
      usesApiKey: true,
    };
  }

  return {
    provider: 'carto-fallback',
    styleUrl: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    attributionLabel: 'CARTO Positron · Demo Map',
    usesApiKey: false,
  };
}

export function getCategoryMarkerColor(categorySlug: ShopCategorySlug): string {
  return DESIGN_TOKENS.colors.categoryMarkers[categorySlug] ?? DESIGN_TOKENS.colors.ink;
}

export function validateHcmcCoordinates(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= HCMC_BOUNDS.minLat &&
    lat <= HCMC_BOUNDS.maxLat &&
    lng >= HCMC_BOUNDS.minLng &&
    lng <= HCMC_BOUNDS.maxLng
  );
}

/**
 * Great-circle distance in kilometers using the Haversine formula.
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Generates an external directions link for MVP navigation (no heavy routing engine).
 */
export function buildExternalDirectionsUrl(shop: Pick<Shop, 'lat' | 'lng' | 'name' | 'address'>): string {
  const destination = `${shop.lat.toFixed(6)},${shop.lng.toFixed(6)}`;
  const params = new URLSearchParams({
    api: '1',
    destination,
    travelmode: 'walking',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export interface ShopFilterCriteria {
  query?: string;
  category?: ShopCategorySlug | 'all';
  style?: string | 'all';
  area?: string | 'all';
  priceTier?: PriceFilterValue;
  verifiedOnly?: boolean;
  openNowOnly?: boolean;
  bounds?: MapViewportBounds | null;
  maxDistanceKm?: number | null;
  userLocation?: { lat: number; lng: number } | null;
  referenceDate?: Date;
}

export function filterShops(shops: Shop[], criteria: ShopFilterCriteria): Shop[] {
  const rawQuery = (criteria.query ?? '').trim();

  return shops.filter((shop) => {
    if (criteria.category && criteria.category !== 'all' && shop.categorySlug !== criteria.category) {
      return false;
    }
    if (criteria.style && criteria.style !== 'all' && !shop.styleSlugs.includes(criteria.style)) {
      return false;
    }
    if (criteria.area && criteria.area !== 'all' && shop.areaSlug !== criteria.area) {
      return false;
    }
    if (criteria.priceTier && criteria.priceTier !== 'all' && !isPriceFilterMatch(shop, criteria.priceTier)) {
      return false;
    }
    if (criteria.verifiedOnly && !shop.isVerified) {
      return false;
    }
    if (criteria.openNowOnly && !computeHcmcOpenStatus(shop, criteria.referenceDate).isOpen) {
      return false;
    }
    if (criteria.bounds && !isShopWithinBounds(shop, criteria.bounds)) {
      return false;
    }
    if (
      typeof criteria.maxDistanceKm === 'number' &&
      Number.isFinite(criteria.maxDistanceKm) &&
      criteria.maxDistanceKm > 0
    ) {
      const origin = criteria.userLocation ?? HCMC_CENTER;
      if (haversineDistanceKm(origin, shop) > criteria.maxDistanceKm) {
        return false;
      }
    }
    if (rawQuery.length > 0) {
      const matched = matchesVietnameseQuery(rawQuery, [
        shop.name,
        shop.tagline,
        shop.description,
        shop.district,
        shop.areaSlug.replace(/-/g, ' '),
        shop.address,
        shop.categoryName,
        shop.categorySlug.replace(/-/g, ' '),
        ...shop.styleSlugs.map((slug) => slug.replace(/-/g, ' ')),
      ]);
      if (!matched) {
        return false;
      }
    }
    return true;
  });
}

export interface ShopFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: {
      type: 'Point';
      coordinates: [number, number];
    };
    properties: {
      id: string;
      slug: string;
      name: string;
      categorySlug: ShopCategorySlug;
      categoryName: string;
      district: string;
      priceTier: PriceTier;
      markerColor: string;
    };
  }>;
}

export function shopsToGeoJson(shops: Shop[]): ShopFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: shops.map((shop) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [shop.lng, shop.lat],
      },
      properties: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        categorySlug: shop.categorySlug,
        categoryName: shop.categoryName,
        district: shop.district,
        priceTier: shop.priceTier,
        markerColor: getCategoryMarkerColor(shop.categorySlug),
      },
    })),
  };
}

export interface SpatialCluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  shops: Shop[];
}

/**
 * Pure grid-based spatial clustering helper for deterministic map fallback & unit tests.
 */
export function clusterShopsByRadius(shops: Shop[], radiusKm: number): SpatialCluster[] {
  const visited = new Set<string>();
  const clusters: SpatialCluster[] = [];

  for (const shop of shops) {
    if (visited.has(shop.id)) continue;
    visited.add(shop.id);
    const members = [shop];

    for (const candidate of shops) {
      if (visited.has(candidate.id)) continue;
      if (haversineDistanceKm(shop, candidate) <= radiusKm) {
        visited.add(candidate.id);
        members.push(candidate);
      }
    }

    const avgLat = members.reduce((sum, s) => sum + s.lat, 0) / members.length;
    const avgLng = members.reduce((sum, s) => sum + s.lng, 0) / members.length;

    clusters.push({
      id: members.length === 1 ? members[0].id : `cluster-${members[0].id}-${members.length}`,
      lat: avgLat,
      lng: avgLng,
      count: members.length,
      shops: members,
    });
  }

  return clusters;
}

export function formatVndRange(minVnd: number, maxVnd: number): string {
  if (minVnd === 0 && maxVnd === 0) return 'Chưa rõ giá';
  const formatShort = (value: number) => {
    if (value >= 1_000_000) {
      const m = value / 1_000_000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
    }
    return `${Math.round(value / 1_000)}k`;
  };
  return `${formatShort(minVnd)}–${formatShort(maxVnd)} VND`;
}

export type ShopSortKey = 'featured' | 'price-asc' | 'price-desc' | 'checkins' | 'rating' | 'distance';

export function sortShops(
  shops: Shop[],
  sortKey: ShopSortKey,
  origin: { lat: number; lng: number } = HCMC_CENTER
): Shop[] {
  const list = [...shops];
  switch (sortKey) {
    case 'price-asc':
      return list.sort((a, b) => Number(Boolean(a.priceUnknown)) - Number(Boolean(b.priceUnknown)) || a.priceMinVnd - b.priceMinVnd);
    case 'price-desc':
      return list.sort((a, b) => Number(Boolean(a.priceUnknown)) - Number(Boolean(b.priceUnknown)) || b.priceMaxVnd - a.priceMaxVnd);
    case 'checkins':
      return list.sort((a, b) => b.checkinCount - a.checkinCount);
    case 'rating':
      return list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount);
    case 'distance':
      return list.sort((a, b) => haversineDistanceKm(origin, a) - haversineDistanceKm(origin, b));
    case 'featured':
    default:
      return list;
  }
}

export interface ShopOpenStatus {
  isOpen: boolean;
  label: string;
  todayHoursText: string;
  dayOfWeek: number;
}

/**
 * Computes live Open/Closed state in Ho Chi Minh City local time (UTC+7).
 */
export function computeHcmcOpenStatus(
  shop: Pick<Shop, 'openingHours'>,
  referenceDate: Date = new Date()
): ShopOpenStatus {
  // Convert UTC timestamp to Asia/Ho_Chi_Minh (UTC+7 fixed offset)
  const utcMs = referenceDate.getTime() + referenceDate.getTimezoneOffset() * 60_000;
  const hcmcDate = new Date(utcMs + 7 * 3_600_000);
  const dayOfWeek = hcmcDate.getDay();
  const currentMins = hcmcDate.getHours() * 60 + hcmcDate.getMinutes();

  const today = shop.openingHours.find((h) => h.dayOfWeek === dayOfWeek) ?? shop.openingHours[0];
  if (!today || today.isClosed) {
    return {
      isOpen: false,
      label: 'Closed today',
      todayHoursText: 'Closed',
      dayOfWeek,
    };
  }

  const parseMins = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  };

  const openMins = parseMins(today.openTime);
  const closeMins = parseMins(today.closeTime);
  const isOpen = currentMins >= openMins && currentMins < closeMins;

  return {
    isOpen,
    label: isOpen ? `Open until ${today.closeTime}` : `Opens ${today.openTime}`,
    todayHoursText: `${today.openTime} – ${today.closeTime}`,
    dayOfWeek,
  };
}
