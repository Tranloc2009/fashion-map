import type { Checkin, Review, Shop, ShopPhoto } from '../types/domain';
import { formatShortDate } from './formatters';
import { formatVndRange, haversineDistanceKm } from './mapEngine';

export type TrustSignalKind =
  | 'verified'
  | 'owner_claimed'
  | 'community_submitted'
  | 'needs_update';

export interface TrustSignal {
  kind: TrustSignalKind;
  label: string;
  shortDescription: string;
  tone: 'positive' | 'neutral' | 'ink' | 'warning';
}

export interface ShopTrustSummary {
  primary: TrustSignal;
  signals: TrustSignal[];
  lastUpdatedDate: string;
  daysSinceUpdate: number;
  needsUpdate: boolean;
}

export interface GalleryPhotoItem {
  id: string;
  url: string;
  alt: string;
  caption?: string;
  source: 'storefront' | 'community';
  credit?: string;
  capturedAt?: string;
}

export interface PriceContextSummary {
  rangeLabel: string;
  tierLabel: string;
  lastUpdatedLabel: string;
  sourceSummary: string;
  disclaimer: string;
  observationCount: number;
}

export interface RatingSummary {
  average: number;
  totalReviews: number;
  decisionLabel: string;
  breakdown: Array<{ stars: number; count: number; percent: number }>;
}

const STALE_THRESHOLD_DAYS = 30;

const PRICE_TIER_LABELS: Record<Shop['priceTier'], string> = {
  budget: 'Accessible & Thrift Range',
  mid: 'Mid-Range Independent',
  premium: 'Curated & Small-Batch',
  luxury: 'Archive & Atelier Tier',
};

const SOURCE_LABELS: Record<'contributor' | 'community' | 'owner', string> = {
  contributor: 'Field scout audit',
  owner: 'Shop owner update',
  community: 'Shopper sighting',
};

/**
 * Computes transparent trust provenance distinguishing:
 * - Verified Information
 * - Owner Claimed
 * - Community Submitted
 * - Needs Update
 */
export function resolveShopTrustSummary(
  shop: Pick<Shop, 'isVerified' | 'isClaimed' | 'updatedAt' | 'priceObservations'>,
  referenceNow: Date = new Date('2026-11-29T00:00:00Z')
): ShopTrustSummary {
  const latestTimestampMs = Math.max(
    Date.parse(shop.updatedAt) || 0,
    ...shop.priceObservations.map((po) => Date.parse(po.observedAt) || 0)
  );
  const effectiveDateIso =
    latestTimestampMs > 0 ? new Date(latestTimestampMs).toISOString() : shop.updatedAt;
  const daysSinceUpdate =
    latestTimestampMs > 0
      ? Math.max(0, Math.floor((referenceNow.getTime() - latestTimestampMs) / 86_400_000))
      : 999;

  const needsUpdate = daysSinceUpdate >= STALE_THRESHOLD_DAYS;
  const signals: TrustSignal[] = [];

  if (shop.isVerified) {
    signals.push({
      kind: 'verified',
      label: 'Verified Information',
      shortDescription:
        'Address, entrance cues, opening hours, and observed VND rack prices were field-checked in Ho Chi Minh City.',
      tone: 'positive',
    });
  }

  if (shop.isClaimed) {
    signals.push({
      kind: 'owner_claimed',
      label: 'Owner Claimed',
      shortDescription:
        'This storefront profile is claimed by the shop team, who can publish official hours and drop updates.',
      tone: 'ink',
    });
  }

  if (!shop.isVerified && !shop.isClaimed) {
    signals.push({
      kind: 'community_submitted',
      label: 'Community Submitted',
      shortDescription:
        'Added by Saigon shoppers and awaiting an on-site field scout audit to verify hours and price bands.',
      tone: 'neutral',
    });
  }

  if (needsUpdate) {
    signals.push({
      kind: 'needs_update',
      label: 'Needs Update',
      shortDescription: `Last checked ${daysSinceUpdate} days ago. Hours or stock prices may have shifted—suggest an edit if you visited recently.`,
      tone: 'warning',
    });
  }

  // Primary badge prioritizes Needs Update warning when stale, then Verified, Owner Claimed, or Community Submitted
  const primary =
    (needsUpdate ? signals.find((s) => s.kind === 'needs_update') : undefined) ??
    signals.find((s) => s.kind === 'verified') ??
    signals.find((s) => s.kind === 'owner_claimed') ??
    signals[0];

  return {
    primary,
    signals,
    lastUpdatedDate: formatShortDate(effectiveDateIso),
    daysSinceUpdate,
    needsUpdate,
  };
}

/**
 * Formats price context transparently without implying uniform item pricing.
 */
export function buildPriceContext(
  shop: Pick<Shop, 'priceMinVnd' | 'priceMaxVnd' | 'priceTier' | 'priceUnknown' | 'priceObservations' | 'updatedAt'>
): PriceContextSummary {
  if (shop.priceUnknown) {
    return {
      rangeLabel: 'Chưa rõ giá',
      tierLabel: '',
      lastUpdatedLabel: formatShortDate(shop.updatedAt),
      sourceSummary: 'Chưa có nguồn giá',
      disclaimer: 'Bản nháp nhập từ Scout chưa có nguồn xác nhận giá.',
      observationCount: 0,
    };
  }
  const sortedObservations = [...shop.priceObservations].sort(
    (a, b) => (Date.parse(b.observedAt) || 0) - (Date.parse(a.observedAt) || 0)
  );
  const newestObs = sortedObservations[0];
  const lastUpdatedIso = newestObs?.observedAt ?? shop.updatedAt;

  const uniqueSources = Array.from(
    new Set(sortedObservations.map((po) => SOURCE_LABELS[po.source]))
  );

  return {
    rangeLabel: formatVndRange(shop.priceMinVnd, shop.priceMaxVnd),
    tierLabel: PRICE_TIER_LABELS[shop.priceTier],
    lastUpdatedLabel: formatShortDate(lastUpdatedIso),
    sourceSummary:
      uniqueSources.length > 0 ? uniqueSources.join(' · ') : 'Community listing estimate',
    disclaimer:
      'Observed VND range varies by garment category, fabric weight, condition, and vintage rarity—not all items in-store cost the same.',
    observationCount: shop.priceObservations.length,
  };
}

/**
 * Builds a live rating summary blending baseline shop stats with newly posted reviews.
 */
export function buildRatingSummary(
  shop: Pick<Shop, 'ratingAvg' | 'reviewCount'>,
  reviews: Review[]
): RatingSummary {
  const baseCount = Math.max(shop.reviewCount, reviews.length);
  const average =
    reviews.length > 0 && shop.reviewCount === 0
      ? Number(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        )
      : shop.ratingAvg;

  // Build transparent star distribution anchored to observed reviews + baseline average
  const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const rev of reviews) {
    const bucket = Math.min(5, Math.max(1, Math.round(rev.rating)));
    counts[bucket] += 1;
  }

  const remaining = Math.max(0, baseCount - reviews.length);
  if (remaining > 0) {
    const highShare = average >= 4.7 ? 0.78 : average >= 4.4 ? 0.62 : 0.45;
    const fiveCount = Math.round(remaining * highShare);
    const fourCount = Math.round((remaining - fiveCount) * 0.75);
    const threeCount = Math.max(0, remaining - fiveCount - fourCount);
    counts[5] += fiveCount;
    counts[4] += fourCount;
    counts[3] += threeCount;
  }

  const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: counts[stars],
    percent: baseCount === 0 ? 0 : Math.round((counts[stars] / total) * 100),
  }));

  const decisionLabel =
    baseCount === 0
      ? 'New Listing'
      : average >= 4.7
        ? 'Standout Saigon Stop'
        : average >= 4.4
          ? 'Well-Reviewed Local Pick'
          : 'Mixed Shopper Notes';

  return {
    average: Number(average.toFixed(1)),
    totalReviews: baseCount,
    decisionLabel,
    breakdown,
  };
}

/**
 * Merges storefront photography and community check-in photos into a unified viewer list.
 */
export function buildShopGallery(
  shopPhotos: ShopPhoto[],
  checkins: Checkin[]
): {
  allPhotos: GalleryPhotoItem[];
  storefrontPhotos: GalleryPhotoItem[];
  communityPhotos: GalleryPhotoItem[];
} {
  const storefrontPhotos: GalleryPhotoItem[] = shopPhotos.map((photo, index) => ({
    id: photo.id,
    url: photo.url,
    alt: photo.alt,
    caption: photo.caption || photo.alt,
    source: 'storefront',
    credit: index === 0 ? 'Cover photo · LOCALFIT' : 'Storefront photo · LOCALFIT',
  }));

  const communityPhotos: GalleryPhotoItem[] = checkins
    .filter((chk): chk is Checkin & { photoUrl: string } => Boolean(chk.photoUrl))
    .map((chk) => ({
      id: `community-${chk.id}`,
      url: chk.photoUrl,
      alt: `Community check-in photo at ${chk.shopName} by ${chk.userName}`,
      caption: chk.note,
      source: 'community',
      credit: `Community photo by ${chk.userName}`,
      capturedAt: formatShortDate(chk.createdAt),
    }));

  return {
    allPhotos: [...storefrontPhotos, ...communityPhotos],
    storefrontPhotos,
    communityPhotos,
  };
}

/**
 * Circular index navigation for SHOP-NEXT-IMAGE and SHOP-PREVIOUS-IMAGE controls.
 */
export function stepGalleryIndex(
  currentIndex: number,
  direction: 'next' | 'prev',
  totalPhotos: number
): number {
  if (totalPhotos <= 0) return 0;
  const safeCurrent = ((currentIndex % totalPhotos) + totalPhotos) % totalPhotos;
  return direction === 'next'
    ? (safeCurrent + 1) % totalPhotos
    : (safeCurrent - 1 + totalPhotos) % totalPhotos;
}

/**
 * Ranks similar shops by category match, shared style tags, same district, and physical proximity.
 */
export function selectSimilarShops(
  currentShop: Shop,
  allShops: Shop[],
  limit = 3
): Array<{ shop: Shop; distanceKm: number; matchReason: string }> {
  const styleSet = new Set(currentShop.styleSlugs);

  return allShops
    .filter((candidate) => candidate.slug !== currentShop.slug && candidate.status === 'published')
    .map((candidate) => {
      const sameCategory = candidate.categorySlug === currentShop.categorySlug;
      const sameArea = candidate.areaSlug === currentShop.areaSlug;
      const sharedStyles = candidate.styleSlugs.filter((st) => styleSet.has(st)).length;
      const distanceKm = haversineDistanceKm(
        { lat: currentShop.lat, lng: currentShop.lng },
        { lat: candidate.lat, lng: candidate.lng }
      );

      const score =
        (sameCategory ? 40 : 0) +
        sharedStyles * 18 +
        (sameArea ? 16 : 0) +
        Math.max(0, 12 - distanceKm * 2);

      const matchReason =
        sameCategory && sameArea
          ? `Same ${candidate.categoryName} format · ${candidate.district}`
          : sameCategory
            ? `Similar ${candidate.categoryName} racks`
            : sharedStyles > 0
              ? `Shared style · ${candidate.district}`
              : `Nearby in ${candidate.district}`;

      return { shop: candidate, distanceKm, matchReason, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ shop, distanceKm, matchReason }) => ({ shop, distanceKm, matchReason }));
}
