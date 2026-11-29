import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalDirectionsUrl,
  clusterShopsByRadius,
  filterShops,
  formatVndRange,
  haversineDistanceKm,
  resolveMapStyle,
  shopsToGeoJson,
  validateHcmcCoordinates,
} from './mapEngine';
import { HCMC_SHOPS } from '../../server/data/hcmcSeed';

test('resolveMapStyle selects Geoapify vector tiles when API key is provided', () => {
  const style = resolveMapStyle({
    preferredProvider: 'geoapify',
    geoapifyApiKey: 'test_geoapify_key_123',
  });
  assert.equal(style.provider, 'geoapify');
  assert.equal(style.usesApiKey, true);
  assert.ok(style.styleUrl.includes('maps.geoapify.com/v1/styles/positron/style.json'));
});

test('resolveMapStyle falls back cleanly to CARTO GL style without hitting public OSM tile servers', () => {
  const style = resolveMapStyle({
    preferredProvider: 'geoapify',
    geoapifyApiKey: '',
  });
  assert.equal(style.provider, 'carto-fallback');
  assert.equal(style.usesApiKey, false);
  assert.ok(!style.styleUrl.includes('tile.openstreetmap.org'));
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
