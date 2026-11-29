import type { Area, Category, Collection, Shop } from '../types/domain';
import { formatVndRange } from './mapEngine';
import { matchesVietnameseQuery, normalizeVietnameseSearch } from './searchEngine';

export type SearchSuggestionKind = 'shop' | 'category' | 'area' | 'collection';

export interface SearchSuggestion {
  id: string;
  kind: SearchSuggestionKind;
  label: string;
  subtitle: string;
  meta?: string;
  href: string;
}

export interface SearchCatalogData {
  shops: Shop[];
  categories: Category[];
  areas: Area[];
  collections?: Collection[];
}

export function buildGlobalSearchSuggestions(
  rawQuery: string,
  catalog: SearchCatalogData
): SearchSuggestion[] {
  const query = normalizeVietnameseSearch(rawQuery);

  if (!query) {
    const popularShops: SearchSuggestion[] = selectTrendingShops(catalog.shops, 3).map((shop) => ({
      id: `shop-${shop.slug}`,
      kind: 'shop',
      label: shop.name,
      subtitle: `${shop.categoryName} · ${shop.district}`,
      meta: formatVndRange(shop.priceMinVnd, shop.priceMaxVnd),
      href: `/shop/${shop.slug}`,
    }));

    const popularCategories: SearchSuggestion[] = catalog.categories.slice(0, 3).map((cat) => ({
      id: `cat-${cat.slug}`,
      kind: 'category',
      label: cat.name,
      subtitle: 'Category directory',
      meta: `${cat.shopCount} shops`,
      href: `/discover?category=${encodeURIComponent(cat.slug)}`,
    }));

    return [...popularShops, ...popularCategories];
  }

  const shopMatches: SearchSuggestion[] = catalog.shops
    .filter((shop) =>
      matchesVietnameseQuery(rawQuery, [
        shop.name,
        shop.tagline,
        shop.categoryName,
        shop.categorySlug.replace(/-/g, ' '),
        shop.district,
        shop.areaSlug.replace(/-/g, ' '),
        shop.address,
        ...shop.styleSlugs.map((slug) => slug.replace(/-/g, ' ')),
      ])
    )
    .slice(0, 5)
    .map((shop) => ({
      id: `shop-${shop.slug}`,
      kind: 'shop',
      label: shop.name,
      subtitle: `${shop.categoryName} · ${shop.district}`,
      meta: formatVndRange(shop.priceMinVnd, shop.priceMaxVnd),
      href: `/shop/${shop.slug}`,
    }));

  const categoryMatches: SearchSuggestion[] = catalog.categories
    .filter((cat) => matchesVietnameseQuery(rawQuery, [cat.name, cat.slug, cat.description]))
    .slice(0, 2)
    .map((cat) => ({
      id: `cat-${cat.slug}`,
      kind: 'category',
      label: cat.name,
      subtitle: 'Category',
      meta: `${cat.shopCount} shops`,
      href: `/discover?category=${encodeURIComponent(cat.slug)}`,
    }));

  const areaMatches: SearchSuggestion[] = catalog.areas
    .filter((area) =>
      matchesVietnameseQuery(rawQuery, [area.name, area.district, area.slug, area.description])
    )
    .slice(0, 2)
    .map((area) => ({
      id: `area-${area.slug}`,
      kind: 'area',
      label: area.name,
      subtitle: 'Saigon neighborhood',
      meta: `${area.shopCount} shops`,
      href: `/discover?area=${encodeURIComponent(area.slug)}`,
    }));

  const collectionMatches: SearchSuggestion[] = (catalog.collections ?? [])
    .filter((col) => matchesVietnameseQuery(rawQuery, [col.title, col.description]))
    .slice(0, 2)
    .map((col) => ({
      id: `col-${col.slug}`,
      kind: 'collection',
      label: col.title,
      subtitle: `Collection · ${col.curatorName}`,
      meta: `${col.shopSlugs.length} stops`,
      href: `/collections?slug=${encodeURIComponent(col.slug)}`,
    }));

  return [...shopMatches, ...categoryMatches, ...areaMatches, ...collectionMatches].slice(0, 8);
}

export function getNextKeyboardIndex(
  currentIndex: number,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
  totalItems: number
): number {
  if (totalItems <= 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return totalItems - 1;
  if (key === 'ArrowDown') {
    return currentIndex < 0 || currentIndex >= totalItems - 1 ? 0 : currentIndex + 1;
  }
  return currentIndex <= 0 ? totalItems - 1 : currentIndex - 1;
}

export function selectTrendingShops(shops: Shop[], limit = 3): Shop[] {
  return [...shops]
    .sort((a, b) => b.checkinCount * 2 + b.saveCount - (a.checkinCount * 2 + a.saveCount))
    .slice(0, limit);
}

export function selectHiddenGemShops(
  shops: Shop[],
  limit = 3,
  excludeSlugs: ReadonlySet<string> = new Set()
): Shop[] {
  const hiddenKeywords = /(floor|alley|hem|courtyard|tucked|hidden|upstairs|stairwell|loft)/i;

  const scored = [...shops].sort((a, b) => {
    const aExcluded = excludeSlugs.has(a.slug) ? 1 : 0;
    const bExcluded = excludeSlugs.has(b.slug) ? 1 : 0;
    if (aExcluded !== bExcluded) return aExcluded - bExcluded;

    const aCue = hiddenKeywords.test(`${a.tagline} ${a.description} ${a.address}`) ? 1 : 0;
    const bCue = hiddenKeywords.test(`${b.tagline} ${b.description} ${b.address}`) ? 1 : 0;
    if (bCue !== aCue) return bCue - aCue;

    // Prefer high-rated quieter spots over the highest-traffic mainstream shops
    const aScore = a.ratingAvg * 100 - a.checkinCount * 0.25;
    const bScore = b.ratingAvg * 100 - b.checkinCount * 0.25;
    return bScore - aScore;
  });

  // Prefer visually distinct primary photos across adjacent cards in the row
  const selected: Shop[] = [];
  const usedPhotoUrls = new Set<string>();
  const deferred: Shop[] = [];

  for (const shop of scored) {
    if (selected.length >= limit) break;
    const primaryUrl = (shop.photos.find((p) => p.isPrimary) ?? shop.photos[0])?.url ?? '';
    if (primaryUrl && usedPhotoUrls.has(primaryUrl)) {
      deferred.push(shop);
      continue;
    }
    selected.push(shop);
    if (primaryUrl) usedPhotoUrls.add(primaryUrl);
  }

  for (const shop of deferred) {
    if (selected.length >= limit) break;
    selected.push(shop);
  }

  return selected;
}

export function formatShortLocationCue(address: string, district: string): string {
  const parts = address
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (parts.length === 0) return district;
  const floorPrefix = /^(1st|2nd|3rd|\d+th|ground|mezzanine)\s+floor$/i;
  if (floorPrefix.test(parts[0]) && parts[1]) {
    return parts[1];
  }
  return parts[0];
}

export type BudgetTierKey = 'under-100k' | 'under-200k' | 'under-500k';

const BUDGET_TIER_MAX_VND: Record<BudgetTierKey, number> = {
  'under-100k': 100_000,
  'under-200k': 200_000,
  'under-500k': 500_000,
};

export function selectBudgetTierShops(
  shops: Shop[],
  tier: BudgetTierKey,
  limit = 4
): Shop[] {
  const maxStartVnd = BUDGET_TIER_MAX_VND[tier];
  return [...shops]
    .filter((shop) => !shop.priceUnknown && shop.priceMinVnd <= maxStartVnd)
    .sort((a, b) => a.priceMinVnd - b.priceMinVnd || a.priceMaxVnd - b.priceMaxVnd)
    .slice(0, limit);
}

export function selectBudgetHunterShops(shops: Shop[], limit = 3): Shop[] {
  const budgetPool = shops.filter((s) => s.priceTier === 'budget' || s.priceMinVnd <= 280_000);
  const source = budgetPool.length >= limit ? budgetPool : shops;
  return [...source]
    .sort((a, b) => a.priceMinVnd - b.priceMinVnd || a.priceMaxVnd - b.priceMaxVnd)
    .slice(0, limit);
}

export function selectNewShops(shops: Shop[], limit = 4): Shop[] {
  return [...shops]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}
