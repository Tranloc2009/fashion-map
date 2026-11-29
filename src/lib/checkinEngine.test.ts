import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkinCommentSchema,
  checkinReportSchema,
  clearCheckinDraft,
  createCheckinPostSchema,
  evaluateGpsEligibility,
  filterAndSortCheckins,
  getCheckinVerificationLabel,
  hasUnsavedCheckinChanges,
  loadCheckinDraft,
  sanitizePublicCheckin,
  saveCheckinDraft,
  searchShopsForCheckin,
} from './checkinEngine';
import type { Checkin, Shop } from '../types/domain';

const SAMPLE_SHOPS: Shop[] = [
  {
    id: 'shop-1',
    slug: 'khu-14-vintage-archive',
    name: 'Khu 14 Vintage Archive',
    tagline: 'Vintage denim',
    description: 'Denim room',
    categorySlug: 'vintage',
    categoryName: 'Vintage',
    styleSlugs: ['workwear'],
    areaSlug: 'district-1',
    district: 'District 1',
    city: 'Ho Chi Minh City',
    address: '14 Ton That Dam, District 1',
    lat: 10.7709,
    lng: 106.7032,
    priceTier: 'mid',
    priceMinVnd: 250000,
    priceMaxVnd: 1200000,
    isVerified: true,
    isClaimed: false,
    status: 'published',
    ratingAvg: 4.8,
    reviewCount: 12,
    checkinCount: 25,
    saveCount: 80,
    photos: [],
    openingHours: [],
    priceObservations: [],
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-11-20T00:00:00Z',
  },
  {
    id: 'shop-2',
    slug: 'saigon-concrete-supply',
    name: 'Saigon Concrete Supply',
    tagline: 'Skate streetwear',
    description: 'Streetwear hub',
    categorySlug: 'streetwear',
    categoryName: 'Streetwear',
    styleSlugs: ['skate'],
    areaSlug: 'district-1',
    district: 'District 1',
    city: 'Ho Chi Minh City',
    address: '89 Ho Tung Mau, District 1',
    lat: 10.7735,
    lng: 106.7041,
    priceTier: 'mid',
    priceMinVnd: 320000,
    priceMaxVnd: 1400000,
    isVerified: true,
    isClaimed: true,
    status: 'published',
    ratingAvg: 4.7,
    reviewCount: 18,
    checkinCount: 30,
    saveCount: 92,
    photos: [],
    openingHours: [],
    priceObservations: [],
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-11-22T00:00:00Z',
  },
  {
    id: 'shop-3',
    slug: 'tinh-tram-studio',
    name: 'Tinh Tram Studio',
    tagline: 'Local pattern studio',
    description: 'Vietnamese cut-and-sew',
    categorySlug: 'local-brand',
    categoryName: 'Local Brand',
    styleSlugs: ['minimalism'],
    areaSlug: 'thao-dien',
    district: 'Thu Duc City',
    city: 'Ho Chi Minh City',
    address: '22 Xuan Thuy, Thao Dien',
    lat: 10.8038,
    lng: 106.7335,
    priceTier: 'premium',
    priceMinVnd: 650000,
    priceMaxVnd: 2600000,
    isVerified: true,
    isClaimed: true,
    status: 'published',
    ratingAvg: 4.9,
    reviewCount: 20,
    checkinCount: 40,
    saveCount: 150,
    photos: [],
    openingHours: [],
    priceObservations: [],
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
];

const SAMPLE_CHECKINS: Checkin[] = [
  {
    id: 'chk-a',
    shopSlug: 'khu-14-vintage-archive',
    shopName: 'Khu 14 Vintage Archive',
    categorySlug: 'vintage',
    district: 'District 1',
    userId: 'u-1',
    userName: 'Minh Khanh',
    method: 'gps',
    verificationStatus: 'gps_simulated',
    visibility: 'public',
    note: 'Fresh Japanese denim jackets landed.',
    likesCount: 4,
    comments: [],
    createdAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'chk-b',
    shopSlug: 'saigon-concrete-supply',
    shopName: 'Saigon Concrete Supply',
    categorySlug: 'streetwear',
    district: 'District 1',
    userId: 'u-2',
    userName: 'Linh Pham',
    method: 'community',
    verificationStatus: 'community_unverified',
    visibility: 'public',
    note: 'Heavyweight tees restocked in sizes M and L.',
    likesCount: 19,
    comments: [{ id: 'cm-1', checkinId: 'chk-b', userName: 'An', body: 'Nice find!', createdAt: '2026-11-28T11:00:00Z' }],
    createdAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 'chk-c',
    shopSlug: 'tinh-tram-studio',
    shopName: 'Tinh Tram Studio',
    categorySlug: 'local-brand',
    district: 'Thu Duc City',
    userId: 'u-3',
    userName: 'Bao Tran',
    method: 'community',
    verificationStatus: 'community_unverified',
    visibility: 'public',
    note: 'Linen overshirt archive sample rack is open.',
    likesCount: 8,
    comments: [],
    createdAt: '2026-11-26T10:00:00Z',
  },
  {
    id: 'chk-private',
    shopSlug: 'khu-14-vintage-archive',
    shopName: 'Khu 14 Vintage Archive',
    categorySlug: 'vintage',
    district: 'District 1',
    userId: 'u-1',
    userName: 'Minh Khanh',
    method: 'community',
    verificationStatus: 'community_unverified',
    visibility: 'private',
    note: 'Private size reminder for myself.',
    likesCount: 0,
    comments: [],
    createdAt: '2026-11-29T00:00:00Z',
  },
];

test('evaluateGpsEligibility enforces simulated radius, accuracy check, and never issues a real Verified badge', () => {
  const shop = SAMPLE_SHOPS[0];

  const eligible = evaluateGpsEligibility(
    { lat: 10.7712, lng: 106.7033, accuracyMeters: 24, capturedAt: '2026-11-29T01:00:00Z', isSimulatedFix: false },
    shop
  );
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.status, 'simulated_eligible');
  assert.equal(eligible.issuesRealVerifiedBadge, false);

  const farAway = evaluateGpsEligibility(
    { lat: 10.8038, lng: 106.7335, accuracyMeters: 22, capturedAt: '2026-11-29T01:00:00Z', isSimulatedFix: false },
    shop
  );
  assert.equal(farAway.eligible, false);
  assert.equal(farAway.status, 'simulated_out_of_range');
  assert.equal(farAway.issuesRealVerifiedBadge, false);

  const poorSignal = evaluateGpsEligibility(
    { lat: 10.7709, lng: 106.7032, accuracyMeters: 320, capturedAt: '2026-11-29T01:00:00Z', isSimulatedFix: false },
    shop
  );
  assert.equal(poorSignal.eligible, false);
  assert.equal(poorSignal.status, 'simulated_low_accuracy');
});

test('sanitizePublicCheckin strips raw GPS coordinates and never labels prototype posts as backend-verified', () => {
  const dirty = {
    ...SAMPLE_CHECKINS[0],
    lat: 10.7709123,
    lng: 106.7032456,
    coordinates: [106.7032, 10.7709],
  };

  const clean = sanitizePublicCheckin(dirty as Checkin & Record<string, unknown>);
  assert.equal('lat' in clean, false);
  assert.equal('lng' in clean, false);
  assert.equal('coordinates' in clean, false);
  assert.equal(clean.district, 'District 1');
  assert.equal(getCheckinVerificationLabel(clean), 'GPS Check-in (Simulated)');
  assert.equal(getCheckinVerificationLabel(SAMPLE_CHECKINS[1]), 'Community Unverified');
});

test('filterAndSortCheckins supports all 6 feed views and excludes non-public posts from public feed', () => {
  const shopMap = new Map(SAMPLE_SHOPS.map((s) => [s.slug, s]));

  const latest = filterAndSortCheckins(SAMPLE_CHECKINS, { tab: 'latest', shopBySlugMap: shopMap });
  assert.equal(latest.length, 3);
  assert.equal(latest[0].checkin.id, 'chk-a');
  assert.ok(!latest.some((i) => i.checkin.id === 'chk-private'));

  const popular = filterAndSortCheckins(SAMPLE_CHECKINS, { tab: 'popular', shopBySlugMap: shopMap });
  assert.equal(popular[0].checkin.id, 'chk-b');

  const nearbyNoPerm = filterAndSortCheckins(SAMPLE_CHECKINS, {
    tab: 'nearby',
    shopBySlugMap: shopMap,
    userCoords: null,
  });
  assert.equal(nearbyNoPerm.length, 0);

  const nearbyThaoDien = filterAndSortCheckins(SAMPLE_CHECKINS, {
    tab: 'nearby',
    shopBySlugMap: shopMap,
    userCoords: { lat: 10.8035, lng: 106.7332 },
  });
  assert.equal(nearbyThaoDien[0].checkin.id, 'chk-c');

  const vintage = filterAndSortCheckins(SAMPLE_CHECKINS, { tab: 'vintage', shopBySlugMap: shopMap });
  assert.deepEqual(vintage.map((v) => v.checkin.id), ['chk-a']);

  const streetwear = filterAndSortCheckins(SAMPLE_CHECKINS, { tab: 'streetwear', shopBySlugMap: shopMap });
  assert.deepEqual(streetwear.map((v) => v.checkin.id), ['chk-b']);

  const localBrand = filterAndSortCheckins(SAMPLE_CHECKINS, { tab: 'local-brand', shopBySlugMap: shopMap });
  assert.deepEqual(localBrand.map((v) => v.checkin.id), ['chk-c']);
});

test('check-in composer, comment, and report schemas validate inputs and reject unsafe photo URLs', () => {
  const okPost = createCheckinPostSchema.safeParse({
    shopSlug: 'khu-14-vintage-archive',
    method: 'community',
    visibility: 'friends',
    note: 'Great denim selection upstairs today.',
    photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    photoExifStripped: true,
  });
  assert.equal(okPost.success, true);

  const badSvg = createCheckinPostSchema.safeParse({
    shopSlug: 'khu-14-vintage-archive',
    method: 'community',
    visibility: 'public',
    note: 'Great denim selection upstairs today.',
    photoUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
  });
  assert.equal(badSvg.success, false);

  assert.equal(checkinCommentSchema.safeParse({ body: 'Thanks for the sizing note!' }).success, true);
  assert.equal(checkinCommentSchema.safeParse({ body: 'a' }).success, false);
  assert.equal(
    checkinReportSchema.safeParse({ reason: 'privacy_concern', details: 'Contains license plate in background' }).success,
    true
  );
  assert.equal(checkinReportSchema.safeParse({ reason: 'spam_or_promo', details: 'short' }).success, false);
});

test('draft persistence, unsaved-change detection, and Vietnamese shop search work deterministically', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  } as unknown as Storage;

  assert.equal(
    hasUnsavedCheckinChanges({ shopSlug: '', note: '', photoDataUrl: null, visibility: 'public' }),
    false
  );
  assert.equal(
    hasUnsavedCheckinChanges({ shopSlug: 'khu-14-vintage-archive', note: 'Testing', photoDataUrl: null, visibility: 'public' }),
    true
  );

  saveCheckinDraft(
    {
      shopSlug: 'tinh-tram-studio',
      method: 'community',
      note: 'Saved draft note',
      visibility: 'friends',
      photoDataUrl: null,
      photoName: null,
      photoExifStripped: false,
      savedAt: '2026-11-29T01:00:00Z',
    },
    mockStorage
  );

  const restored = loadCheckinDraft(mockStorage);
  assert.equal(restored?.shopSlug, 'tinh-tram-studio');
  assert.equal(restored?.visibility, 'friends');

  clearCheckinDraft(mockStorage);
  assert.equal(loadCheckinDraft(mockStorage), null);

  const thaoDienMatch = searchShopsForCheckin(SAMPLE_SHOPS, 'Thảo Điền');
  assert.equal(thaoDienMatch.length, 1);
  assert.equal(thaoDienMatch[0].slug, 'tinh-tram-studio');
});
