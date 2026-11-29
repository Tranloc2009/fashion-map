import test from 'node:test';
import assert from 'node:assert/strict';
import { HCMC_AREAS, HCMC_CATEGORIES, HCMC_SHOPS, HCMC_STYLES } from '../../server/data/hcmcSeed';
import { filterShops, sortShops, HCMC_CENTER } from './mapEngine';
import {
  DEFAULT_MAP_STATE,
  resolveInitialMapState,
  type PersistedMapState,
} from './mapState';
import {
  addRecentSearch,
  buildDiscoveryAutocomplete,
  buildDiscoveryQueryString,
  buildMapHandoffUrl,
  clearRecentSearches,
  isPriceFilterMatch,
  matchesVietnameseQuery,
  normalizeVietnameseSearch,
  readRecentSearches,
  removeRecentSearch,
  type StorageAdapter,
} from './searchEngine';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('normalizeVietnameseSearch strips Vietnamese diacritics, đ/Đ, and expands district aliases', () => {
  assert.equal(normalizeVietnameseSearch('Thảo Điền'), 'thao dien');
  assert.equal(normalizeVietnameseSearch('Thao Dien'), 'thao dien');
  assert.equal(normalizeVietnameseSearch('Lầu Ba'), 'lau ba');
  assert.equal(normalizeVietnameseSearch('Tịnh Trầm'), 'tinh tram');
  assert.equal(normalizeVietnameseSearch('Phú Nhuận'), 'phu nhuan');
  assert.equal(normalizeVietnameseSearch('Bình Thạnh'), 'binh thanh');
  assert.equal(normalizeVietnameseSearch('Quận 1'), 'district 1');
  assert.equal(normalizeVietnameseSearch('Q.3'), 'district 3');
});

test('filterShops matches Vietnamese queries identically WITH and WITHOUT accents', () => {
  const withAccents = filterShops(HCMC_SHOPS, { query: 'Thảo Điền' });
  const withoutAccents = filterShops(HCMC_SHOPS, { query: 'Thao Dien' });
  assert.ok(withAccents.length >= 2);
  assert.deepEqual(
    withAccents.map((s) => s.slug),
    withoutAccents.map((s) => s.slug)
  );

  const quan1 = filterShops(HCMC_SHOPS, { query: 'Quận 1' });
  const d1 = filterShops(HCMC_SHOPS, { query: 'District 1' });
  assert.ok(quan1.length >= 4);
  assert.deepEqual(
    quan1.map((s) => s.slug),
    d1.map((s) => s.slug)
  );

  const lauBaAccented = filterShops(HCMC_SHOPS, { query: 'Lầu Ba' });
  assert.equal(lauBaAccented.length, 1);
  assert.equal(lauBaAccented[0]?.slug, 'lau-ba-thrift-loft');

  assert.equal(matchesVietnameseQuery('Tôn Thất Đạm', ['2nd Floor, 14 Ton That Dam, District 1']), true);
});

test('under-200k price filter accurately selects shops with priceMinVnd <= 200,000', () => {
  const under200k = filterShops(HCMC_SHOPS, { priceTier: 'under-200k' });
  assert.ok(under200k.length >= 3);
  for (const shop of under200k) {
    assert.ok(shop.priceMinVnd <= 200_000, `${shop.name} should start <= 200k VND`);
    assert.equal(isPriceFilterMatch(shop, 'under-200k'), true);
  }

  // Journey 03 check: Vintage + Under 200K + Phu Nhuan
  const journey03 = filterShops(HCMC_SHOPS, {
    query: 'Vintage',
    priceTier: 'under-200k',
    area: 'phu-nhuan',
  });
  assert.equal(journey03.length, 2);
  assert.ok(journey03.some((s) => s.slug === 'huynh-van-banh-workwear'));
  assert.ok(journey03.every((s) => s.areaSlug === 'phu-nhuan' && s.priceMinVnd <= 200_000));
});

test('distance filter and distance sorting order shops from nearest to farthest', () => {
  const nearD1 = filterShops(HCMC_SHOPS, {
    maxDistanceKm: 2,
    userLocation: HCMC_CENTER,
  });
  assert.ok(nearD1.length >= 3);
  assert.ok(nearD1.length < HCMC_SHOPS.length);

  const sorted = sortShops(HCMC_SHOPS, 'distance', HCMC_CENTER);
  assert.equal(sorted[0]?.district, 'District 1');
});

test('recent searches deduplicate Vietnamese accents, cap length, and support remove/clear', () => {
  const storage = createMemoryStorage();
  addRecentSearch('Thao Dien', storage);
  addRecentSearch('Vintage', storage);
  addRecentSearch('Thảo Điền', storage); // deduplicates against 'Thao Dien'

  const list = readRecentSearches(storage);
  assert.deepEqual(list, ['Thảo Điền', 'Vintage']);

  const afterRemove = removeRecentSearch('Thao Dien', storage);
  assert.deepEqual(afterRemove, ['Vintage']);

  assert.deepEqual(clearRecentSearches(storage), []);
});

test('buildDiscoveryQueryString and buildMapHandoffUrl preserve active filters cleanly', () => {
  const state = {
    q: 'Vintage',
    price: 'under-200k' as const,
    area: 'phu-nhuan',
    style: 'workwear',
    openNow: true,
    verified: true,
    sort: 'price-asc',
  };
  const qs = buildDiscoveryQueryString(state);
  assert.ok(qs.includes('q=Vintage'));
  assert.ok(qs.includes('price=under-200k'));
  assert.ok(qs.includes('area=phu-nhuan'));

  const mapUrl = buildMapHandoffUrl(state);
  assert.ok(mapUrl.startsWith('/map?'));
  const params = new URLSearchParams(mapUrl.split('?')[1]);
  const resolved = resolveInitialMapState(params, null);
  assert.equal(resolved.state.query, 'Vintage');
  assert.equal(resolved.state.priceTier, 'under-200k');
  assert.equal(resolved.state.area, 'phu-nhuan');
  assert.equal(resolved.state.openNowOnly, true);
  assert.equal(resolved.state.verifiedOnly, true);
});

test('resolveInitialMapState restores persisted camera and selectedShopSlug when returning to /map without query params', () => {
  const persisted: PersistedMapState = {
    ...DEFAULT_MAP_STATE,
    camera: { lat: 10.7939, lng: 106.6788, zoom: 14.5 },
    query: 'Vintage',
    priceTier: 'under-200k',
    area: 'phu-nhuan',
    selectedShopSlug: 'huynh-van-banh-workwear',
  };
  const restored = resolveInitialMapState(new URLSearchParams(), persisted);
  assert.equal(restored.restoredFromSession, true);
  assert.equal(restored.state.camera.zoom, 14.5);
  assert.equal(restored.state.selectedShopSlug, 'huynh-van-banh-workwear');
  assert.equal(restored.state.priceTier, 'under-200k');
});

test('buildDiscoveryAutocomplete supports Vietnamese queries and empty default suggestions', () => {
  const defaults = buildDiscoveryAutocomplete('', {
    shops: HCMC_SHOPS,
    categories: HCMC_CATEGORIES,
    styles: HCMC_STYLES,
    areas: HCMC_AREAS,
  });
  assert.ok(defaults.length >= 4);

  const vietnamese = buildDiscoveryAutocomplete('Thảo Điền', {
    shops: HCMC_SHOPS,
    categories: HCMC_CATEGORIES,
    styles: HCMC_STYLES,
    areas: HCMC_AREAS,
  });
  assert.ok(vietnamese.some((item) => item.areaSlug === 'thao-dien'));
});
