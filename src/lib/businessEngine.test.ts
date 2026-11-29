import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CLAIM_STATUSES,
  canOwnerRemoveCommunityReview,
  computeOwnerAnalytics,
  computeShopProfileCompleteness,
  getClaimStatusMeta,
  getDealStatusLabel,
  isDealVisiblePublicly,
  ownerClaimSchema,
  ownerDealSchema,
  ownerProfileUpdateSchema,
} from './businessEngine';
import { HCMC_CHECKINS, HCMC_REVIEWS, HCMC_SHOPS } from '../../server/data/hcmcSeed';

test('ALL_CLAIM_STATUSES covers all 6 required shop ownership claim states', () => {
  assert.deepEqual(ALL_CLAIM_STATUSES, [
    'draft',
    'submitted',
    'under_review',
    'approved',
    'rejected',
    'needs_more_info',
  ]);
  for (const status of ALL_CLAIM_STATUSES) {
    const meta = getClaimStatusMeta(status);
    assert.ok(meta.label.length > 0);
    assert.ok(meta.nextStep.length > 10);
  }
});

test('ownerClaimSchema validates shop selection, contact details, and proof of ownership', () => {
  const bad = ownerClaimSchema.safeParse({
    shopSlug: '',
    ownerName: 'A',
    workEmail: 'invalid-email',
    phone: '123',
    proofOfOwnership: 'short',
  });
  assert.equal(bad.success, false);

  const good = ownerClaimSchema.safeParse({
    shopSlug: 'khu-14-vintage-archive',
    ownerName: 'Tran Bao Chau',
    workEmail: 'owner@khu14.vn',
    phone: '+84 909 555 214',
    proofOfOwnership: 'Official Instagram @khu14.vintage and business license #0319283741.',
  });
  assert.equal(good.success, true);
});

test('ownerProfileUpdateSchema blocks javascript: URLs and inverted price observations', () => {
  const sampleShop = HCMC_SHOPS[0];
  const badUrl = ownerProfileUpdateSchema.safeParse({
    description: 'Curated upstairs archive in District 1 with selvedge denim and linen workwear.',
    tagline: 'Upstairs archive boutique',
    instagramHandle: '@tinhtram',
    websiteUrl: 'javascript:alert(1)',
    openingHours: sampleShop.openingHours,
    photos: sampleShop.photos,
    priceObservations: sampleShop.priceObservations,
  });
  assert.equal(badUrl.success, false);

  const badPrice = ownerProfileUpdateSchema.safeParse({
    description: 'Curated upstairs archive in District 1 with selvedge denim and linen workwear.',
    tagline: 'Upstairs archive boutique',
    instagramHandle: '@tinhtram',
    websiteUrl: 'https://tinhtram.vn',
    openingHours: sampleShop.openingHours,
    photos: sampleShop.photos,
    priceObservations: [
      {
        id: 'po-1',
        itemType: 'Outerwear',
        minVnd: 900_000,
        maxVnd: 400_000,
        observedAt: '2026-11-29',
        source: 'owner',
      },
    ],
  });
  assert.equal(badPrice.success, false);

  const valid = ownerProfileUpdateSchema.safeParse({
    description: 'Curated upstairs archive in District 1 with selvedge denim and linen workwear.',
    tagline: 'Upstairs archive boutique',
    instagramHandle: '@tinhtram.studio',
    websiteUrl: 'https://tinhtram.vn',
    openingHours: sampleShop.openingHours,
    photos: sampleShop.photos,
    priceObservations: sampleShop.priceObservations,
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.instagramHandle, 'tinhtram.studio');
  }
});

test('ownerDealSchema enforces date ordering and deal visibility rules', () => {
  const badDates = ownerDealSchema.safeParse({
    shopSlug: 'tinh-tram-studio',
    title: 'Weekend Archive Drop',
    summary: '20% off studio sample jackets for walk-in District 1 shoppers.',
    terms: 'Walk-in only while sizes last.',
    startsAt: '2026-12-20',
    endsAt: '2026-12-10',
  });
  assert.equal(badDates.success, false);

  const ok = ownerDealSchema.safeParse({
    shopSlug: 'tinh-tram-studio',
    title: 'Weekend Archive Drop',
    summary: '20% off studio sample jackets for walk-in District 1 shoppers.',
    terms: 'Walk-in only while sizes last.',
    startsAt: '2026-12-01',
    endsAt: '2026-12-15',
  });
  assert.equal(ok.success, true);

  assert.equal(getDealStatusLabel('published_demo'), 'Published (DEMO)');
  assert.equal(
    isDealVisiblePublicly({
      id: 'd1',
      shopSlug: 'tinh-tram-studio',
      shopName: 'Tinh Tram Studio',
      district: 'District 1',
      title: 'Test',
      summary: 'Test deal summary text',
      terms: 'Walk-in only',
      startsAt: '2026-12-01',
      endsAt: '2026-12-15',
      status: 'paused',
      isDemoDeal: true,
      updatedAt: '2026-11-29',
    }),
    false
  );
});

test('computeShopProfileCompleteness scores storefront fields accurately', () => {
  const shop = HCMC_SHOPS.find((s) => s.isClaimed) ?? HCMC_SHOPS[0];
  const result = computeShopProfileCompleteness(shop);
  assert.equal(result.totalCount, 6);
  assert.ok(result.scorePct >= 50 && result.scorePct <= 100);
});

test('computeOwnerAnalytics labels all prototype statistics explicitly as DEMO', () => {
  const claimed = HCMC_SHOPS.filter((s) => s.isClaimed);
  const analytics = computeOwnerAnalytics(claimed, HCMC_CHECKINS, HCMC_REVIEWS);
  assert.equal(analytics.totals.isDemoMetrics, true);
  assert.ok(analytics.totals.profileViewsDemo > 0);
  assert.ok(analytics.totals.mapImpressionsDemo > analytics.totals.profileViewsDemo);
  assert.ok(analytics.totals.directionClicksDemo > 0);
  assert.equal(analytics.perShop.length, claimed.length);
  for (const row of analytics.perShop) {
    assert.equal(row.isDemoMetrics, true);
  }
});

test('canOwnerRemoveCommunityReview strictly prohibits shop owners from removing legitimate reviews', () => {
  const policy = canOwnerRemoveCommunityReview();
  assert.equal(policy.allowed, false);
  assert.match(policy.reason, /cannot remove legitimate community reviews/i);
});
