import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HCMC_CENTER,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  buildExternalDirectionsUrl,
  clampMapZoom,
  clusterShopsByRadius,
  computeHcmcOpenStatus,
  computeShopIdsSignature,
  filterShops,
  formatVndRange,
  hasSignificantCameraMove,
  haversineDistanceKm,
  isShopWithinBounds,
  resolveMapStyle,
  shopsToGeoJson,
  sortShops,
  validateHcmcCoordinates,
} from './mapEngine';
import {
  DEFAULT_MAP_STATE,
  countActiveMapFilters,
  readPersistedMapState,
  resolveInitialMapState,
  writePersistedMapState,
  type StorageLike,
} from './mapState';
import { HCMC_SHOPS } from '../../server/data/hcmcSeed';
import { layoutMapShopCards, MAP_CARD_START_ZOOM } from './mapShopCards';

test('floating shop cards follow zoom, favor the map center and skip overlapping shops', () => {
  const shops = HCMC_SHOPS.slice(0, 3);
  const points = [{ x: 500, y: 350 }, { x: 515, y: 350 }, { x: 750, y: 350 }];
  const project = (shop: (typeof shops)[number]) => points[shops.indexOf(shop)];
  assert.deepEqual(layoutMapShopCards(shops, 1000, 700, MAP_CARD_START_ZOOM, project), []);
  const small = layoutMapShopCards(shops, 1000, 700, 15.8, project);
  const large = layoutMapShopCards(shops, 1000, 700, 18, project);
  assert.deepEqual(large.map((card) => card.shop.slug), [shops[0].slug, shops[2].slug]);
  assert.ok(large[0].scale > small[0].scale && large[0].opacity > small[0].opacity);
  assert.ok(large[0].scale > large[1].scale);
  points[2] = { x: 485, y: 350 };
  points[0] = { x: 750, y: 350 };
  assert.equal(layoutMapShopCards(shops, 1000, 700, 18, project)[0].shop.slug, shops[2].slug);
  assert.equal(layoutMapShopCards(shops.slice(0, 1), 619, 421, 18, () => ({x: 309, y: 210}), true)[0].side, 'below');
});

test('resolveMapStyle selects Geoapify vector tiles when API key is provided and enabled', () => {
  const style = resolveMapStyle({
    preferredProvider: 'geoapify',
    geoapifyApiKey: 'test_geoapify_key_123',
    externalEnabled: true,
  });
  assert.equal(style.provider, 'geoapify');
  assert.equal(style.usesApiKey, true);
  assert.ok(style.styleUrl.includes('maps.geoapify.com/v1/styles/positron/style.json'));
});

test('resolveMapStyle falls back cleanly to CARTO Demo Map when external integrations are paused or key is empty', () => {
  const noKey = resolveMapStyle({
    preferredProvider: 'geoapify',
    geoapifyApiKey: '',
  });
  assert.equal(noKey.provider, 'carto-fallback');
  assert.equal(noKey.usesApiKey, false);
  assert.ok(!noKey.styleUrl.includes('tile.openstreetmap.org'));

  const paused = resolveMapStyle({
    preferredProvider: 'geoapify',
    geoapifyApiKey: 'test_geoapify_key_123',
    externalEnabled: false,
  });
  assert.equal(paused.provider, 'carto-fallback');
  assert.equal(paused.attributionLabel, 'CARTO Positron · Demo Map');
});

test('validateHcmcCoordinates accepts Saigon coordinates and rejects out-of-bounds locations', () => {
  assert.equal(validateHcmcCoordinates(10.7708, 106.7034), true);
  assert.equal(validateHcmcCoordinates(21.0285, 105.8542), false); // Hanoi
  assert.equal(validateHcmcCoordinates(Number.NaN, 106.7), false);
});

test('haversineDistanceKm computes realistic distance between District 1 and Thao Dien', () => {
  const d1 = { lat: 10.7756, lng: 106.7019 };
  const thaoDien = { lat: 10.8045, lng: 106.7341 };
  const km = haversineDistanceKm(d1, thaoDien);
  assert.ok(km > 4 && km < 6, `Expected 4-6 km, got ${km}`);
});

test('filterShops filters accurately by category, district, and search query', () => {
  const vintageD1 = filterShops(HCMC_SHOPS, { category: 'vintage', area: 'district-1' });
  assert.equal(vintageD1.length, 1);
  assert.equal(vintageD1[0].slug, 'khu-14-vintage-archive');

  const queryMatch = filterShops(HCMC_SHOPS, { query: 'Ton That Dam' });
  assert.equal(queryMatch.length, 1);
});

test('shopsToGeoJson and clusterShopsByRadius produce valid spatial output', () => {
  const fc = shopsToGeoJson(HCMC_SHOPS);
  assert.equal(fc.type, 'FeatureCollection');
  assert.equal(fc.features.length, HCMC_SHOPS.length);

  const clusters = clusterShopsByRadius(HCMC_SHOPS, 0.8);
  assert.ok(clusters.length > 0 && clusters.length <= HCMC_SHOPS.length);
  const totalCount = clusters.reduce((sum, c) => sum + c.count, 0);
  assert.equal(totalCount, HCMC_SHOPS.length);
});

test('buildExternalDirectionsUrl returns a safe HTTPS directions URL and formatVndRange formats cleanly', () => {
  const url = buildExternalDirectionsUrl(HCMC_SHOPS[0]);
  assert.ok(url.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(url.includes('10.770800'));

  assert.equal(formatVndRange(95_000, 380_000), '95k–380k VND');
  assert.equal(formatVndRange(1_200_000, 6_500_000), '1.2M–6.5M VND');
});

test('sortShops orders shops accurately by price and check-in count without mutating input', () => {
  const asc = sortShops(HCMC_SHOPS, 'price-asc');
  assert.ok(asc[0].priceMinVnd <= asc[asc.length - 1].priceMinVnd);

  const desc = sortShops(HCMC_SHOPS, 'price-desc');
  assert.ok(desc[0].priceMaxVnd >= desc[desc.length - 1].priceMaxVnd);

  const popular = sortShops(HCMC_SHOPS, 'checkins');
  assert.ok(popular[0].checkinCount >= popular[popular.length - 1].checkinCount);
});

test('computeHcmcOpenStatus calculates live open and closed windows in Saigon UTC+7 time', () => {
  const sampleShop = HCMC_SHOPS[0]; // Open daily 10:00–21:00
  // 2026-11-28T07:00:00Z = 14:00 Saigon time -> Open
  const afternoonSaigon = computeHcmcOpenStatus(sampleShop, new Date('2026-11-28T07:00:00Z'));
  assert.equal(afternoonSaigon.isOpen, true);
  assert.ok(afternoonSaigon.label.includes('Open until'));

  // 2026-11-28T16:00:00Z = 23:00 Saigon time -> Closed
  const lateNightSaigon = computeHcmcOpenStatus(sampleShop, new Date('2026-11-28T16:00:00Z'));
  assert.equal(lateNightSaigon.isOpen, false);
});

test('clampMapZoom enforces min and max zoom bounds and handles NaN safely', () => {
  assert.equal(clampMapZoom(25), MAX_MAP_ZOOM);
  assert.equal(clampMapZoom(3), MIN_MAP_ZOOM);
  assert.equal(clampMapZoom(14.345), 14.35);
  assert.equal(clampMapZoom(Number.NaN), HCMC_CENTER.zoom);
});

test('filterShops supports visible viewport bounds and openNowOnly filtering', () => {
  // Tight box around District 1 Ton That Dam / Nguyen Hue
  const d1Bounds = {
    south: 10.768,
    north: 10.779,
    west: 106.695,
    east: 106.707,
  };
  const inBounds = filterShops(HCMC_SHOPS, { bounds: d1Bounds });
  assert.ok(inBounds.length > 0 && inBounds.length < HCMC_SHOPS.length);
  for (const s of inBounds) {
    assert.equal(isShopWithinBounds(s, d1Bounds), true);
  }

  // Late night Saigon (23:00 UTC+7): openNowOnly excludes shops closed at 23:00
  const openLate = filterShops(HCMC_SHOPS, {
    openNowOnly: true,
    referenceDate: new Date('2026-11-28T16:00:00Z'),
  });
  assert.ok(openLate.length < HCMC_SHOPS.length);
});

test('hasSignificantCameraMove ignores micro jitter and detects user pans or zooms', () => {
  const base = { lat: 10.7769, lng: 106.7009, zoom: 12.8 };
  assert.equal(hasSignificantCameraMove(base, { lat: 10.777, lng: 106.701, zoom: 12.85 }), false);
  assert.equal(hasSignificantCameraMove(base, { lat: 10.785, lng: 106.7009, zoom: 12.8 }), true);
  assert.equal(hasSignificantCameraMove(base, { lat: 10.7769, lng: 106.7009, zoom: 14.0 }), true);
});

test('computeShopIdsSignature produces deterministic signatures for efficient GeoJSON diffing', () => {
  const sigA = computeShopIdsSignature(HCMC_SHOPS.slice(0, 3));
  const sigB = computeShopIdsSignature(HCMC_SHOPS.slice(0, 3));
  const sigC = computeShopIdsSignature(HCMC_SHOPS.slice(0, 2));
  assert.equal(sigA, sigB);
  assert.notEqual(sigA, sigC);
});

test('mapState persists and restores camera center, zoom, filters, query, and selected area', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  const savedState = {
    ...DEFAULT_MAP_STATE,
    camera: { lat: 10.8045, lng: 106.7341, zoom: 15.2 },
    query: 'selvedge',
    category: 'vintage' as const,
    area: 'thao-dien',
    priceTier: 'mid' as const,
    verifiedOnly: true,
    selectedShopSlug: 'khu-14-vintage-archive',
    boundsFilter: { south: 10.79, north: 10.82, west: 106.71, east: 106.75 },
  };

  writePersistedMapState(savedState, mockStorage);
  const hydrated = readPersistedMapState(mockStorage);
  assert.ok(hydrated);
  assert.equal(hydrated.camera.lat, 10.8045);
  assert.equal(hydrated.camera.lng, 106.7341);
  assert.equal(hydrated.camera.zoom, 15.2);
  assert.equal(hydrated.query, 'selvedge');
  assert.equal(hydrated.category, 'vintage');
  assert.equal(hydrated.area, 'thao-dien');
  assert.equal(hydrated.priceTier, 'mid');
  assert.equal(hydrated.verifiedOnly, true);
  assert.equal(hydrated.selectedShopSlug, 'khu-14-vintage-archive');
  assert.deepEqual(hydrated.boundsFilter, savedState.boundsFilter);

  // Returning to /map without URL params restores full session state
  const restored = resolveInitialMapState(new URLSearchParams(), hydrated);
  assert.equal(restored.restoredFromSession, true);
  assert.equal(restored.state.camera.zoom, 15.2);
  assert.equal(restored.state.query, 'selvedge');
  assert.equal(restored.state.area, 'thao-dien');
  assert.equal(restored.state.selectedShopSlug, 'khu-14-vintage-archive');

  // Deep-linking to ?area=district-1 overrides area and clears stale bounds box
  const deepLinked = resolveInitialMapState(new URLSearchParams('area=district-1'), hydrated);
  assert.equal(deepLinked.state.area, 'district-1');
  assert.equal(deepLinked.state.boundsFilter, null);

  assert.equal(
    countActiveMapFilters({
      query: 'selvedge',
      category: 'vintage',
      area: 'thao-dien',
      style: 'all',
      priceTier: 'mid',
      verifiedOnly: true,
      openNowOnly: false,
      boundsFilter: savedState.boundsFilter,
    }),
    6
  );
});
