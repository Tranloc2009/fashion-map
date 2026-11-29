import type { Area, Category, Collection, PriceTier, Shop, ShopCategorySlug, StyleTag } from '../types/domain';

export type PriceFilterValue = PriceTier | 'under-100k' | 'under-200k' | 'under-500k' | 'all';

export const RECENT_SEARCHES_STORAGE_KEY = 'localfit:recent-searches:v1';
export const MAX_RECENT_SEARCHES = 6;

const VIETNAMESE_ALIAS_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bquan\s*1\b/g, 'district 1'],
  [/\bq\.?\s*1\b/g, 'district 1'],
  [/\bquan\s*3\b/g, 'district 3'],
  [/\bq\.?\s*3\b/g, 'district 3'],
  [/\bthu\s+duc\b/g, 'thu duc thao dien'],
  [/\bsai\s+gon\b/g, 'saigon'],
  [/\btp\.?\s*hcm\b/g, 'ho chi minh city'],
  [/\bhcm\b/g, 'ho chi minh city'],
];

/**
 * Normalizes Vietnamese and English search queries so searches with or without
 * Vietnamese diacritics (e.g. "Thảo Điền" vs "Thao Dien", "Lầu Ba" vs "Lau Ba",
 * "Quận 1" vs "District 1") match deterministically.
 */
export function normalizeVietnameseSearch(input: string): string {
  if (!input) return '';
  const stripped = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s.-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let expanded = stripped;
  for (const [pattern, replacement] of VIETNAMESE_ALIAS_REPLACEMENTS) {
    expanded = expanded.replace(pattern, replacement);
  }
  return expanded.replace(/\s+/g, ' ').trim();
}

/**
 * Matches a user query against one or more searchable text fields using
 * Vietnamese diacritic-insensitive token matching (every whitespace-separated
 * token in the query must appear somewhere in the normalized haystack).
 */
export function matchesVietnameseQuery(rawQuery: string, fields: ReadonlyArray<string | undefined>): boolean {
  const normalizedQuery = normalizeVietnameseSearch(rawQuery);
  if (!normalizedQuery) return true;

  const haystack = normalizeVietnameseSearch(fields.filter(Boolean).join(' '));
  if (!haystack) return false;
  if (haystack.includes(normalizedQuery)) return true;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

export function isPriceFilterMatch(shop: Pick<Shop, 'priceTier' | 'priceMinVnd' | 'priceUnknown'>, priceFilter: PriceFilterValue): boolean {
  if (priceFilter === 'all') return true;
  if (shop.priceUnknown) return false;
  if (priceFilter === 'under-100k') {
    return shop.priceMinVnd <= 100_000;
  }
  if (priceFilter === 'under-200k') {
    return shop.priceMinVnd <= 200_000;
  }
  if (priceFilter === 'under-500k') {
    return shop.priceMinVnd <= 500_000;
  }
  return shop.priceTier === priceFilter;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserLocalStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage
  }
  return null;
}

export function readRecentSearches(storage: StorageAdapter | null = getBrowserLocalStorage()): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim().slice(0, 80))
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function addRecentSearch(
  term: string,
  storage: StorageAdapter | null = getBrowserLocalStorage()
): string[] {
  const cleaned = term.trim().slice(0, 80);
  const existing = readRecentSearches(storage);
  if (cleaned.length < 2) return existing;

  const normNew = normalizeVietnameseSearch(cleaned);
  const deduped = existing.filter((entry) => normalizeVietnameseSearch(entry) !== normNew);
  const next = [cleaned, ...deduped].slice(0, MAX_RECENT_SEARCHES);

  if (storage) {
    try {
      storage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function removeRecentSearch(
  term: string,
  storage: StorageAdapter | null = getBrowserLocalStorage()
): string[] {
  const normTarget = normalizeVietnameseSearch(term);
  const next = readRecentSearches(storage).filter(
    (entry) => normalizeVietnameseSearch(entry) !== normTarget
  );
  if (storage) {
    try {
      storage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function clearRecentSearches(storage: StorageAdapter | null = getBrowserLocalStorage()): string[] {
  if (storage) {
    try {
      storage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}

export interface DiscoveryQueryState {
  q?: string;
  category?: ShopCategorySlug | 'all';
  style?: string;
  price?: PriceFilterValue;
  area?: string;
  dist?: string;
  openNow?: boolean;
  verified?: boolean;
  sort?: string;
}

export function buildDiscoveryQueryString(state: DiscoveryQueryState): string {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set('q', state.q.trim());
  if (state.category && state.category !== 'all') params.set('category', state.category);
  if (state.style && state.style !== 'all') params.set('style', state.style);
  if (state.price && state.price !== 'all') params.set('price', state.price);
  if (state.area && state.area !== 'all') params.set('area', state.area);
  if (state.dist && state.dist !== 'all') params.set('dist', state.dist);
  if (state.openNow) params.set('openNow', '1');
  if (state.verified) params.set('verified', '1');
  if (state.sort && state.sort !== 'featured') params.set('sort', state.sort);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function buildMapHandoffUrl(state: DiscoveryQueryState): string {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set('q', state.q.trim());
  if (state.category && state.category !== 'all') params.set('category', state.category);
  if (state.style && state.style !== 'all') params.set('style', state.style);
  if (state.price && state.price !== 'all') params.set('price', state.price);
  if (state.area && state.area !== 'all') params.set('area', state.area);
  if (state.openNow) params.set('openNow', '1');
  if (state.verified) params.set('verified', '1');
  if (state.sort && state.sort !== 'featured' && state.sort !== 'distance') {
    params.set('sort', state.sort);
  }
  const qs = params.toString();
  return qs ? `/map?${qs}` : '/map';
}

export interface DiscoverySuggestionItem {
  id: string;
  kind: 'shop' | 'category' | 'style' | 'area' | 'collection';
  label: string;
  subtitle: string;
  searchTerm: string;
  href?: string;
  categorySlug?: ShopCategorySlug;
  styleSlug?: string;
  areaSlug?: string;
}

export function buildDiscoveryAutocomplete(
  rawQuery: string,
  catalog: {
    shops: Shop[];
    categories: Category[];
    styles: StyleTag[];
    areas: Area[];
    collections?: Collection[];
  }
): DiscoverySuggestionItem[] {
  const query = rawQuery.trim();
  if (!query) {
    return [
      {
        id: 'sug-vintage',
        kind: 'category',
        label: 'Vintage',
        subtitle: 'Curated denim & workwear racks',
        searchTerm: 'Vintage',
        categorySlug: 'vintage',
      },
      {
        id: 'sug-thao-dien',
        kind: 'area',
        label: 'Thảo Điền (Thao Dien)',
        subtitle: 'Thu Duc City ateliers & linen',
        searchTerm: 'Thao Dien',
        areaSlug: 'thao-dien',
      },
      {
        id: 'sug-thrift',
        kind: 'category',
        label: 'Thrift under 200K',
        subtitle: 'Budget-friendly Saigon lofts',
        searchTerm: 'Thrift',
        categorySlug: 'thrift',
      },
      {
        id: 'sug-y2k',
        kind: 'style',
        label: 'Y2K Street Style',
        subtitle: 'Graphic tees & baggy denim',
        searchTerm: 'Y2K',
        styleSlug: 'y2k',
      },
    ];
  }

  const results: DiscoverySuggestionItem[] = [];

  for (const shop of catalog.shops) {
    if (
      matchesVietnameseQuery(query, [
        shop.name,
        shop.tagline,
        shop.district,
        shop.address,
        shop.categoryName,
        ...shop.styleSlugs,
      ])
    ) {
      results.push({
        id: `shop-${shop.slug}`,
        kind: 'shop',
        label: shop.name,
        subtitle: `${shop.categoryName} · ${shop.district}`,
        searchTerm: shop.name,
        href: `/shop/${shop.slug}`,
      });
      if (results.length >= 4) break;
    }
  }

  for (const cat of catalog.categories) {
    if (matchesVietnameseQuery(query, [cat.name, cat.slug, cat.description])) {
      results.push({
        id: `cat-${cat.slug}`,
        kind: 'category',
        label: cat.name,
        subtitle: `Category · ${cat.shopCount} shops`,
        searchTerm: cat.name,
        categorySlug: cat.slug,
      });
    }
  }

  for (const area of catalog.areas) {
    if (matchesVietnameseQuery(query, [area.name, area.district, area.slug, area.description])) {
      results.push({
        id: `area-${area.slug}`,
        kind: 'area',
        label: area.name,
        subtitle: `District · ${area.shopCount} shops`,
        searchTerm: area.name,
        areaSlug: area.slug,
      });
    }
  }

  for (const style of catalog.styles) {
    if (matchesVietnameseQuery(query, [style.name, style.slug, style.description])) {
      results.push({
        id: `style-${style.slug}`,
        kind: 'style',
        label: style.name,
        subtitle: 'Style filter',
        searchTerm: style.name,
        styleSlug: style.slug,
      });
    }
  }

  return results.slice(0, 8);
}
