import { z } from 'zod';
import { sanitizeExternalUrl } from './validators';
import type {
  Checkin,
  OwnerDeal,
  OwnerDealStatus,
  OwnerShopAnalytics,
  Review,
  Shop,
  ShopClaimStatus,
} from '../types/domain';

export const ALL_CLAIM_STATUSES: ShopClaimStatus[] = [
  'draft',
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'needs_more_info',
];

export function getClaimStatusMeta(status: ShopClaimStatus): {
  label: string;
  tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
  nextStep: string;
} {
  switch (status) {
    case 'draft':
      return {
        label: 'Draft',
        tone: 'neutral',
        nextStep: 'Complete proof of ownership and submit for manual verification.',
      };
    case 'submitted':
      return {
        label: 'Submitted',
        tone: 'info',
        nextStep: 'Queued for Ho Chi Minh City operations verification (24–48 hours).',
      };
    case 'under_review':
      return {
        label: 'Under Review',
        tone: 'info',
        nextStep: 'Reviewer is cross-checking your storefront handle, phone, and ownership proof.',
      };
    case 'approved':
      return {
        label: 'Approved',
        tone: 'success',
        nextStep: 'Storefront verified — you can update hours, photos, price observations, and deals.',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        tone: 'danger',
        nextStep: 'Ownership could not be confirmed. Review the note and submit updated evidence.',
      };
    case 'needs_more_info':
      return {
        label: 'Needs More Information',
        tone: 'warning',
        nextStep: 'Upload additional storefront proof or reply with official Instagram/business contact.',
      };
  }
}

export const ownerClaimSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Select the Ho Chi Minh City shop you represent.'),
  ownerName: z.string().trim().min(2, 'Enter the owner or store manager name.').max(100),
  workEmail: z.string().trim().email('Enter a valid work or store email address.'),
  phone: z
    .string()
    .trim()
    .min(8, 'Enter a valid Vietnamese phone number (at least 8 characters).')
    .max(24),
  proofOfOwnership: z
    .string()
    .trim()
    .min(10, 'Provide ownership proof (official Instagram, business license note, or storefront link).')
    .max(600),
  proofFileName: z.string().trim().max(160).optional().or(z.literal('')),
  saveAsDraft: z.boolean().optional().default(false),
});

export type OwnerClaimInput = z.infer<typeof ownerClaimSchema>;

const openingHourEntrySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  dayLabel: z.string().trim().min(2).max(16),
  openTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
  isClosed: z.boolean(),
});

const priceObservationInputSchema = z
  .object({
    id: z.string().trim().min(1),
    itemType: z.string().trim().min(2, 'Enter an item category (e.g. Vintage denim).').max(80),
    minVnd: z.coerce.number().int().min(10_000, 'Minimum price must be at least 10,000 VND.'),
    maxVnd: z.coerce.number().int().min(10_000, 'Maximum price must be at least 10,000 VND.'),
    observedAt: z.string().trim().min(8),
    source: z.enum(['contributor', 'community', 'owner']),
  })
  .refine((d) => d.maxVnd >= d.minVnd, {
    path: ['maxVnd'],
    message: 'Maximum price must be greater than or equal to minimum price.',
  });

const safePhotoUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (val) =>
      val.startsWith('/src/assets/') ||
      val.startsWith('data:image/jpeg;base64,') ||
      val.startsWith('data:image/png;base64,') ||
      val.startsWith('data:image/webp;base64,') ||
      sanitizeExternalUrl(val) !== null,
    'Photo must be a valid JPEG/PNG/WebP upload or safe HTTPS asset.'
  );

export const ownerProfileUpdateSchema = z.object({
  description: z
    .string()
    .trim()
    .min(20, 'Storefront description should be at least 20 characters.')
    .max(1200),
  tagline: z.string().trim().min(5, 'Tagline must be at least 5 characters.').max(160),
  instagramHandle: z
    .string()
    .trim()
    .max(60)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? v.replace(/^@/, '') : '')),
  websiteUrl: z
    .string()
    .trim()
    .max(240)
    .optional()
    .or(z.literal(''))
    .refine(
      (v) => !v || sanitizeExternalUrl(v) !== null,
      'Website must be a valid http:// or https:// URL.'
    ),
  phone: z.string().trim().max(24).optional().or(z.literal('')),
  openingHours: z.array(openingHourEntrySchema).min(1, 'At least one opening hour row is required.'),
  photos: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        url: safePhotoUrlSchema,
        alt: z.string().trim().min(2).max(160),
        caption: z.string().trim().max(200).optional(),
        isPrimary: z.boolean(),
      })
    )
    .min(1, 'Keep at least one storefront photo.'),
  priceObservations: z
    .array(priceObservationInputSchema)
    .min(1, 'Include at least one realistic VND price observation.'),
});

export type OwnerProfileUpdateInput = z.infer<typeof ownerProfileUpdateSchema>;

export const ownerDealSchema = z
  .object({
    shopSlug: z.string().trim().min(2, 'Select a managed shop.'),
    title: z.string().trim().min(4, 'Deal headline must be at least 4 characters.').max(120),
    summary: z.string().trim().min(12, 'Describe the drop or perk in at least 12 characters.').max(400),
    terms: z.string().trim().min(5, 'State walk-in terms or exclusions.').max(240),
    bannerUrl: safePhotoUrlSchema.optional().or(z.literal('')),
    startsAt: z.string().trim().min(8, 'Start date is required.'),
    endsAt: z.string().trim().min(8, 'End date is required.'),
  })
  .refine((d) => d.endsAt >= d.startsAt, {
    path: ['endsAt'],
    message: 'End date must be on or after the start date.',
  });

export type OwnerDealInput = z.infer<typeof ownerDealSchema>;

export interface ProfileCompletenessCheck {
  id: string;
  label: string;
  complete: boolean;
}

export interface ProfileCompletenessResult {
  scorePct: number;
  completedCount: number;
  totalCount: number;
  checks: ProfileCompletenessCheck[];
}

export function computeShopProfileCompleteness(shop: Shop): ProfileCompletenessResult {
  const checks: ProfileCompletenessCheck[] = [
    {
      id: 'description',
      label: 'Detailed editorial description (40+ chars)',
      complete: shop.description.trim().length >= 40,
    },
    {
      id: 'hours',
      label: 'Full 7-day opening hours configured',
      complete: shop.openingHours.length >= 7,
    },
    {
      id: 'social',
      label: 'Official Instagram or website linked',
      complete: Boolean(shop.instagramHandle?.trim() || shop.websiteUrl?.trim()),
    },
    {
      id: 'photos',
      label: 'At least 2 storefront/interior photos',
      complete: shop.photos.length >= 2,
    },
    {
      id: 'prices',
      label: 'Verified VND price observations published',
      complete: shop.priceObservations.length >= 1,
    },
    {
      id: 'contact',
      label: 'Store contact phone or claimed badge active',
      complete: Boolean(shop.phone?.trim() || shop.isClaimed),
    },
  ];

  const completedCount = checks.filter((c) => c.complete).length;
  const totalCount = checks.length;
  return {
    scorePct: Math.round((completedCount / totalCount) * 100),
    completedCount,
    totalCount,
    checks,
  };
}

export function getDealStatusLabel(status: OwnerDealStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'published_demo':
      return 'Published (DEMO)';
    case 'paused':
      return 'Paused';
    case 'expired':
      return 'Expired';
  }
}

export function computeOwnerAnalytics(
  managedShops: Shop[],
  checkins: Checkin[],
  reviews: Review[]
): {
  totals: {
    profileViewsDemo: number;
    mapImpressionsDemo: number;
    savesCount: number;
    directionClicksDemo: number;
    communityActivityCount: number;
    checkinsCount: number;
    reviewsCount: number;
    isDemoMetrics: true;
  };
  perShop: OwnerShopAnalytics[];
} {
  const perShop: OwnerShopAnalytics[] = managedShops.map((shop) => {
    const liveCheckins = checkins.filter((c) => c.shopSlug === shop.slug).length;
    const liveReviews = reviews.filter((r) => r.shopSlug === shop.slug).length;
    const totalCheckins = Math.max(shop.checkinCount, liveCheckins);
    const totalReviews = Math.max(shop.reviewCount, liveReviews);
    const completeness = computeShopProfileCompleteness(shop);

    // Deterministic demo telemetry multipliers derived strictly from demo catalog counts
    const profileViewsDemo = shop.saveCount * 11 + totalCheckins * 18 + 240;
    const mapImpressionsDemo = profileViewsDemo * 3 + totalReviews * 45;
    const directionClicksDemo = Math.round(shop.saveCount * 1.45 + totalCheckins * 2.2);

    return {
      shopSlug: shop.slug,
      shopName: shop.name,
      district: shop.district,
      profileViewsDemo,
      mapImpressionsDemo,
      savesCount: shop.saveCount,
      directionClicksDemo,
      communityCheckinsCount: totalCheckins,
      communityReviewsCount: totalReviews,
      ratingAvg: shop.ratingAvg,
      profileCompletenessPct: completeness.scorePct,
      isDemoMetrics: true,
    };
  });

  const totals = perShop.reduce(
    (acc, row) => ({
      profileViewsDemo: acc.profileViewsDemo + row.profileViewsDemo,
      mapImpressionsDemo: acc.mapImpressionsDemo + row.mapImpressionsDemo,
      savesCount: acc.savesCount + row.savesCount,
      directionClicksDemo: acc.directionClicksDemo + row.directionClicksDemo,
      communityActivityCount:
        acc.communityActivityCount + row.communityCheckinsCount + row.communityReviewsCount,
      checkinsCount: acc.checkinsCount + row.communityCheckinsCount,
      reviewsCount: acc.reviewsCount + row.communityReviewsCount,
      isDemoMetrics: true as const,
    }),
    {
      profileViewsDemo: 0,
      mapImpressionsDemo: 0,
      savesCount: 0,
      directionClicksDemo: 0,
      communityActivityCount: 0,
      checkinsCount: 0,
      reviewsCount: 0,
      isDemoMetrics: true as const,
    }
  );

  return { totals, perShop };
}

/**
 * Core LOCALFIT Trust Policy:
 * Shop owners can NEVER delete or suppress legitimate community reviews.
 * Only independent LOCALFIT moderators can act on reported policy violations.
 */
export function canOwnerRemoveCommunityReview(): { allowed: false; reason: string } {
  return {
    allowed: false,
    reason:
      'Shop owners cannot remove legitimate community reviews. Use the moderation flag workflow if a review violates community conduct guidelines.',
  };
}

export function isDealVisiblePublicly(deal: OwnerDeal): boolean {
  return deal.status === 'published_demo';
}
