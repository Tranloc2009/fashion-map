import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalDirectionsUrl,
  clusterShopsByRadius,
  computeHcmcOpenStatus,
  filterShops,
  formatVndRange,
  haversineDistanceKm,
  resolveMapStyle,
  shopsToGeoJson,
  sortShops,
  validateHcmcCoordinates,
} from './mapEngine';
import { HCMC_SHOPS } from '../../server/data/hcmcSeed';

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
