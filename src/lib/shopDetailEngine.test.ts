import test from 'node:test';
import assert from 'node:assert/strict';
import { HCMC_CHECKINS, HCMC_REVIEWS, HCMC_SHOPS } from '../../server/data/hcmcSeed';
import {
  buildPriceContext,
  buildRatingSummary,
  buildShopGallery,
  resolveShopTrustSummary,
  selectSimilarShops,
  stepGalleryIndex,
} from './shopDetailEngine';

const REFERENCE_NOW = new Date('2026-11-29T00:00:00Z');

test('resolveShopTrustSummary distinguishes Verified Information, Owner Claimed, Community Submitted, and Needs Update', () => {
  // Verified + Owner Claimed (recent)
  const khu14 = HCMC_SHOPS.find((s) => s.slug === 'khu-14-vintage-archive')!;
  const khu14Trust = resolveShopTrustSummary(khu14, REFERENCE_NOW);
  assert.equal(khu14Trust.primary.kind, 'verified');
  assert.equal(khu14Trust.primary.label, 'Verified Information');
  assert.ok(khu14Trust.signals.some((s) => s.kind === 'owner_claimed' && s.label === 'Owner Claimed'));
  assert.equal(khu14Trust.needsUpdate, false);

  // Community Submitted + Needs Update (PXL Thrift Club updated 2026-10-29 -> 31 days old)
  const pxl = HCMC_SHOPS.find((s) => s.slug === 'phan-xich-long-thrift-club')!;
  const pxlTrust = resolveShopTrustSummary(pxl, REFERENCE_NOW);
  assert.equal(pxlTrust.needsUpdate, true);
  assert.equal(pxlTrust.primary.kind, 'needs_update');
  assert.equal(pxlTrust.primary.label, 'Needs Update');
  assert.ok(
    pxlTrust.signals.some(
      (s) => s.kind === 'community_submitted' && s.label === 'Community Submitted'
    )
  );

  // Fresh Community Submitted (not verified, not claimed, updated 3 days ago)
  const freshCommunity = {
    ...pxl,
    updatedAt: '2026-11-26T10:00:00Z',
    priceObservations: [],
  };
  const freshTrust = resolveShopTrustSummary(freshCommunity, REFERENCE_NOW);
  assert.equal(freshTrust.needsUpdate, false);
  assert.equal(freshTrust.primary.kind, 'community_submitted');
  assert.equal(freshTrust.primary.label, 'Community Submitted');
});

test('buildPriceContext includes VND range, last-updated date, source summary, and non-uniform pricing disclaimer', () => {
  const khu14 = HCMC_SHOPS.find((s) => s.slug === 'khu-14-vintage-archive')!;
  const ctx = buildPriceContext(khu14);
  assert.match(ctx.rangeLabel, /280k/);
  assert.match(ctx.rangeLabel, /1\.5M|1\.4M/);
  assert.ok(ctx.lastUpdatedLabel.length > 0);
  assert.match(ctx.sourceSummary, /Field scout audit/);
  assert.match(ctx.disclaimer, /not all items in-store cost the same/i);
  assert.equal(ctx.observationCount, 2);
});

test('buildRatingSummary computes accurate average, review count, and 5-to-1 breakdown', () => {
  const khu14 = HCMC_SHOPS.find((s) => s.slug === 'khu-14-vintage-archive')!;
  const reviews = HCMC_REVIEWS.filter((r) => r.shopSlug === khu14.slug);
  const summary = buildRatingSummary(khu14, reviews);
  assert.equal(summary.average, 4.8);
  assert.equal(summary.totalReviews, 42);
  assert.equal(summary.decisionLabel, 'Standout Saigon Stop');
  assert.equal(summary.breakdown.length, 5);
  assert.equal(summary.breakdown[0].stars, 5);
  assert.ok(summary.breakdown[0].percent >= 60);
});

test('buildShopGallery combines storefront and community check-in photos and stepGalleryIndex wraps cleanly', () => {
  const khu14 = HCMC_SHOPS.find((s) => s.slug === 'khu-14-vintage-archive')!;
  const checkins = HCMC_CHECKINS.filter((c) => c.shopSlug === khu14.slug);
  const gallery = buildShopGallery(khu14.photos, checkins);

  assert.equal(gallery.storefrontPhotos.length, 2);
  assert.equal(gallery.communityPhotos.length, 1);
  assert.equal(gallery.allPhotos.length, 3);
  assert.equal(gallery.communityPhotos[0].source, 'community');

  assert.equal(stepGalleryIndex(0, 'next', 3), 1);
  assert.equal(stepGalleryIndex(2, 'next', 3), 0);
  assert.equal(stepGalleryIndex(0, 'prev', 3), 2);
  assert.equal(stepGalleryIndex(1, 'prev', 3), 0);
  assert.equal(stepGalleryIndex(0, 'next', 0), 0);
});

test('selectSimilarShops excludes current shop and prioritizes same category and style', () => {
  const khu14 = HCMC_SHOPS.find((s) => s.slug === 'khu-14-vintage-archive')!;
  const similar = selectSimilarShops(khu14, HCMC_SHOPS, 3);
  assert.equal(similar.length, 3);
  assert.ok(similar.every((item) => item.shop.slug !== khu14.slug));
  assert.equal(similar[0].shop.categorySlug, 'vintage');
  assert.ok(similar[0].distanceKm > 0);
});
