import { z } from 'zod';
import { HCMC_BOUNDS } from './mapEngine';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const shopSubmissionSchema = z
  .object({
    shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters.').max(120),
    categorySlug: z.enum([
      'vintage',
      'thrift',
      'secondhand',
      'streetwear',
      'local-brand',
      'avant-garde',
    ]),
    areaSlug: z.string().trim().min(2, 'Please select a district or area.'),
    address: z.string().trim().min(6, 'Please enter a complete street address in Ho Chi Minh City.').max(240),
    lat: z
      .number()
      .min(HCMC_BOUNDS.minLat, 'Latitude must be within Ho Chi Minh City bounds.')
      .max(HCMC_BOUNDS.maxLat, 'Latitude must be within Ho Chi Minh City bounds.'),
    lng: z
      .number()
      .min(HCMC_BOUNDS.minLng, 'Longitude must be within Ho Chi Minh City bounds.')
      .max(HCMC_BOUNDS.maxLng, 'Longitude must be within Ho Chi Minh City bounds.'),
    priceMinVnd: z.number().int().min(20_000, 'Minimum price must be at least 20,000 VND.').max(50_000_000),
    priceMaxVnd: z.number().int().min(50_000, 'Maximum price must be at least 50,000 VND.').max(100_000_000),
    instagramHandle: z
      .string()
      .trim()
      .max(60)
      .optional()
      .transform((v) => (v ? v.replace(/^@/, '') : undefined)),
    notes: z.string().trim().min(10, 'Add a short field note (at least 10 characters) describing stock or entrance cues.').max(600),
  })
  .refine((data) => data.priceMaxVnd >= data.priceMinVnd, {
    message: 'Maximum price must be greater than or equal to minimum price.',
    path: ['priceMaxVnd'],
  });

export type ShopSubmissionInput = z.infer<typeof shopSubmissionSchema>;

export const checkinSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Select a valid shop.'),
  method: z.enum(['gps', 'community']),
  note: z.string().trim().min(4, 'Share a short observation (at least 4 characters).').max(320),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export type CheckinInput = z.infer<typeof checkinSchema>;

export const reviewSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Select a valid shop.'),
  rating: z.number().int().min(1, 'Select a rating from 1 to 5.').max(5),
  title: z.string().trim().min(3, 'Headline must be at least 3 characters.').max(100),
  body: z.string().trim().min(10, 'Share at least 10 characters about fit, stock, or pricing.').max(600),
});

export type ReviewInput = z.infer<typeof reviewSchema>;

export const collectionSchema = z.object({
  title: z.string().trim().min(2, 'Collection name must be at least 2 characters.').max(80),
  description: z.string().trim().max(240).optional().default(''),
});

export type CollectionInput = z.infer<typeof collectionSchema>;

export const businessClaimSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Select the shop you represent.'),
  ownerName: z.string().trim().min(2, 'Enter your full name.').max(100),
  workEmail: z.string().trim().email('Enter a valid contact email.'),
  phone: z.string().trim().min(8, 'Enter a valid Vietnamese phone number.').max(20),
  verificationProof: z
    .string()
    .trim()
    .min(10, 'Provide official Instagram handle, business registration note, or storefront proof link.')
    .max(500),
});

export type BusinessClaimInput = z.infer<typeof businessClaimSchema>;

export const shopReportSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Invalid shop reference.'),
  reason: z.enum([
    'closed_permanently',
    'wrong_location',
    'wrong_hours',
    'inaccurate_prices',
    'duplicate',
    'other',
  ]),
  details: z
    .string()
    .trim()
    .min(8, 'Describe the issue in at least 8 characters so our scouts can verify.')
    .max(500),
});

export type ShopReportInput = z.infer<typeof shopReportSchema>;

export const shopEditSuggestionSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Invalid shop reference.'),
  field: z.enum(['hours', 'address', 'prices', 'social', 'category', 'other']),
  proposedValue: z
    .string()
    .trim()
    .min(3, 'Provide the updated value (at least 3 characters).')
    .max(240),
  note: z.string().trim().max(400).optional().default(''),
});

export type ShopEditSuggestionInput = z.infer<typeof shopEditSuggestionSchema>;

export function validateUploadFile(file: { type: string; size: number; name: string }): {
  valid: boolean;
  error?: string;
} {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, and WebP images are supported.',
    };
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Image must be between 1 byte and 5 MB.',
    };
  }
  return { valid: true };
}

/**
 * Enforces core domain invariant: contributors can NEVER approve or reject their own submissions.
 */
export function canReviewSubmission(params: {
  reviewerId: string;
  reviewerRole: string;
  submittedBy: string;
}): { allowed: boolean; reason?: string } {
  if (!['admin', 'moderator'].includes(params.reviewerRole)) {
    return {
      allowed: false,
      reason: 'Only moderators or administrators can review submissions.',
    };
  }
  if (!params.reviewerId || params.reviewerId === params.submittedBy) {
    return {
      allowed: false,
      reason: 'Self-approval is prohibited: contributors cannot review their own submissions.',
    };
  }
  return { allowed: true };
}

export function sanitizeExternalUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const contributorApplicationSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(100),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().min(8, 'Enter a valid Vietnamese phone number (8–20 digits).').max(20),
  primaryDistrict: z.string().trim().min(2, 'Select your primary Ho Chi Minh City district.').max(80),
  specialties: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one fashion specialty you know well.')
    .max(6),
  experienceNote: z
    .string()
    .trim()
    .min(20, 'Share at least 20 characters about your local Saigon shopping knowledge.')
    .max(700),
  portfolioUrl: z
    .string()
    .trim()
    .max(240)
    .optional()
    .refine((val) => !val || sanitizeExternalUrl(val) !== null, {
      message: 'Portfolio or Instagram URL must start with http:// or https://.',
    }),
});

export type ContributorApplicationInput = z.infer<typeof contributorApplicationSchema>;

export const invitationRegistrationSchema = z.object({
  displayName: z.string().trim().min(2, 'Enter your display name (at least 2 characters).').max(80),
  handle: z
    .string()
    .trim()
    .min(3, 'Handle must be at least 3 characters.')
    .max(32)
    .regex(/^[a-z0-9._-]+$/i, 'Handle may only contain letters, numbers, dots, underscores, or hyphens.'),
  email: z.string().trim().email('Enter a valid email address.'),
  primaryDistrict: z.string().trim().min(2, 'Select your primary district.').max(80),
  agreedToPolicy: z.literal(true, {
    message: 'You must agree to the Field Standards & Dual-Ledger Reward Policy.',
  }),
});

export type InvitationRegistrationInput = z.infer<typeof invitationRegistrationSchema>;

export const taskActionSchema = z.object({
  action: z.enum(['accept', 'start', 'upload_evidence', 'save_draft', 'submit', 'edit']),
  draftNotes: z.string().trim().max(1200).optional(),
  evidenceFile: z
    .object({
      name: z.string().trim().min(1).max(160),
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      sizeBytes: z.number().int().min(1).max(MAX_IMAGE_UPLOAD_BYTES),
      note: z.string().trim().max(180).optional(),
      previewUrl: z.string().max(1_500_000).optional(),
    })
    .optional(),
  removeEvidenceId: z.string().trim().max(80).optional(),
});

export type TaskActionInput = z.infer<typeof taskActionSchema>;

export const rewardDisputeSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(12, 'Explain the dispute in at least 12 characters so operations can audit the record.')
    .max(500),
});

export type RewardDisputeInput = z.infer<typeof rewardDisputeSchema>;

