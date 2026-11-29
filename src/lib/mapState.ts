import type { PriceTier, ShopCategorySlug } from '../types/domain';
import {
  HCMC_CENTER,
  clampMapZoom,
  isValidViewportBounds,
  validateHcmcCoordinates,
  type MapCameraState,
  type MapViewportBounds,
  type ShopSortKey,
} from './mapEngine';

export const MAP_STATE_STORAGE_KEY = 'localfit:map-state:v1';

export const VALID_MAP_CATEGORIES: ReadonlyArray<ShopCategorySlug | 'all'> = [
  'all',
  'vintage',
  'thrift',
  'secondhand',
  'streetwear',
  'local-brand',
  'avant-garde',
];

const VALID_PRICE_TIERS: ReadonlyArray<PriceTier | 'all'> = [
  'all',
  'budget',
  'mid',
  'premium',
  'luxury',
];
const VALID_SORT_KEYS: ReadonlyArray<ShopSortKey> = [
  'featured',
  'price-asc',
  'price-desc',
  'checkins',
  'rating',
];

export interface PersistedMapState {
  version: 1;
  camera: MapCameraState;
  query: string;
  category: ShopCategorySlug | 'all';
  area: string;
  style: string;
  priceTier: PriceTier | 'all';
  verifiedOnly: boolean;
  openNowOnly: boolean;
  sortKey: ShopSortKey;
  selectedShopSlug: string | null;
  boundsFilter: MapViewportBounds | null;
}

export const DEFAULT_MAP_STATE: PersistedMapState = {
  version: 1,
  camera: {
    lat: HCMC_CENTER.lat,
    lng: HCMC_CENTER.lng,
    zoom: HCMC_CENTER.zoom,
  },
  query: '',
  category: 'all',
  area: 'all',
  style: 'all',
  priceTier: 'all',
  verifiedOnly: false,
  openNowOnly: false,
  sortKey: 'featured',
  selectedShopSlug: null,
  boundsFilter: null,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Private browsing or blocked storage
  }
  return null;
}

function sanitizeCamera(raw: unknown): MapCameraState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_MAP_STATE.camera };
  }
  const obj = raw as Record<string, unknown>;
  const lat = typeof obj.lat === 'number' ? obj.lat : Number.NaN;
  const lng = typeof obj.lng === 'number' ? obj.lng : Number.NaN;
  const zoom = typeof obj.zoom === 'number' ? obj.zoom : Number.NaN;

  if (!validateHcmcCoordinates(lat, lng)) {
    return { ...DEFAULT_MAP_STATE.camera };
  }

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    zoom: clampMapZoom(zoom),
  };
}

export function readPersistedMapState(
  storage: StorageLike | null = getDefaultStorage()
): PersistedMapState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(MAP_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || parsed.version !== 1) return null;

    const category =
      typeof parsed.category === 'string' &&
      VALID_MAP_CATEGORIES.includes(parsed.category as ShopCategorySlug | 'all')
        ? (parsed.category as ShopCategorySlug | 'all')
        : 'all';

    const priceTier =
      typeof parsed.priceTier === 'string' &&
      VALID_PRICE_TIERS.includes(parsed.priceTier as PriceTier | 'all')
        ? (parsed.priceTier as PriceTier | 'all')
        : 'all';

    const sortKey =
      typeof parsed.sortKey === 'string' &&
      VALID_SORT_KEYS.includes(parsed.sortKey as ShopSortKey)
        ? (parsed.sortKey as ShopSortKey)
        : 'featured';

    return {
      version: 1,
      camera: sanitizeCamera(parsed.camera),
      query: typeof parsed.query === 'string' ? parsed.query.slice(0, 120) : '',
      category,
      area: typeof parsed.area === 'string' && parsed.area.trim() ? parsed.area.trim() : 'all',
      style: typeof parsed.style === 'string' && parsed.style.trim() ? parsed.style.trim() : 'all',
      priceTier,
      verifiedOnly: Boolean(parsed.verifiedOnly),
      openNowOnly: Boolean(parsed.openNowOnly),
      sortKey,
      selectedShopSlug:
        typeof parsed.selectedShopSlug === 'string' && parsed.selectedShopSlug.trim()
          ? parsed.selectedShopSlug.trim()
          : null,
      boundsFilter: isValidViewportBounds(parsed.boundsFilter) ? parsed.boundsFilter : null,
    };
  } catch {
    return null;
  }
}

export function writePersistedMapState(
  state: PersistedMapState,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    const safe: PersistedMapState = {
      ...state,
      version: 1,
      camera: sanitizeCamera(state.camera),
      boundsFilter: isValidViewportBounds(state.boundsFilter) ? state.boundsFilter : null,
    };
    storage.setItem(MAP_STATE_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearPersistedMapState(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(MAP_STATE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface ResolvedInitialMapState {
  state: PersistedMapState;
  restoredFromSession: boolean;
  explicitShopSlug: string | null;
  explicitAreaSlug: string | null;
  explicitRouteSlug: string | null;
}

/**
 * Resolves initial /map state with deterministic precedence:
 * 1. Explicit URL query params (?category=, ?area=, ?shop=, ?route=, ?q=, ?style=, ?price=)
 * 2. Persisted session map state (restores camera center, zoom, filters, query, bounds, selected area)
 * 3. Default Ho Chi Minh City state
 */
export function resolveInitialMapState(
  searchParams: URLSearchParams,
  persisted: PersistedMapState | null
): ResolvedInitialMapState {
  const paramCat = searchParams.get('category');
  const paramArea = searchParams.get('area');
  const paramStyle = searchParams.get('style');
  const paramPrice = searchParams.get('price');
  const paramQuery = searchParams.get('q');
  const paramShop = searchParams.get('shop');
  const paramRoute = searchParams.get('route');

  const hasExplicitArea = Boolean(paramArea && paramArea.trim() && paramArea !== 'all');
  const hasExplicitShop = Boolean(paramShop && paramShop.trim());
  const hasExplicitRoute = Boolean(paramRoute && paramRoute.trim());

  const base = persisted ?? DEFAULT_MAP_STATE;

  const category: ShopCategorySlug | 'all' =
    paramCat && VALID_MAP_CATEGORIES.includes(paramCat as ShopCategorySlug | 'all')
      ? (paramCat as ShopCategorySlug | 'all')
      : base.category;

  const priceTier: PriceTier | 'all' =
    paramPrice && VALID_PRICE_TIERS.includes(paramPrice as PriceTier | 'all')
      ? (paramPrice as PriceTier | 'all')
      : base.priceTier;

  const area = hasExplicitArea ? paramArea!.trim() : base.area;
  const style = paramStyle && paramStyle.trim() ? paramStyle.trim() : base.style;
  const query = paramQuery !== null ? paramQuery : base.query;

  // If deep-linking directly to a specific area, shop, or route, clear any stale bounds box
  const boundsFilter =
    hasExplicitArea || hasExplicitShop || hasExplicitRoute ? null : base.boundsFilter;

  const selectedShopSlug = hasExplicitShop ? paramShop!.trim() : base.selectedShopSlug;

  return {
    state: {
      version: 1,
      camera: { ...base.camera },
      query,
      category,
      area,
      style,
      priceTier,
      verifiedOnly: base.verifiedOnly,
      openNowOnly: base.openNowOnly,
      sortKey: base.sortKey,
      selectedShopSlug,
      boundsFilter,
    },
    restoredFromSession: Boolean(persisted),
    explicitShopSlug: hasExplicitShop ? paramShop!.trim() : null,
    explicitAreaSlug: hasExplicitArea ? paramArea!.trim() : null,
    explicitRouteSlug: hasExplicitRoute ? paramRoute!.trim() : null,
  };
}

export function countActiveMapFilters(state: {
  query: string;
  category: ShopCategorySlug | 'all';
  area: string;
  style: string;
  priceTier: PriceTier | 'all';
  verifiedOnly: boolean;
  openNowOnly: boolean;
  boundsFilter: MapViewportBounds | null;
  hasActiveRoute?: boolean;
}): number {
  let count = 0;
  if (state.query.trim().length > 0) count += 1;
  if (state.category !== 'all') count += 1;
  if (state.area !== 'all') count += 1;
  if (state.style !== 'all') count += 1;
  if (state.priceTier !== 'all') count += 1;
  if (state.verifiedOnly) count += 1;
  if (state.openNowOnly) count += 1;
  if (state.boundsFilter) count += 1;
  if (state.hasActiveRoute) count += 1;
  return count;
}
