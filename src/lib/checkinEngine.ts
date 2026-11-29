import { z } from 'zod';
import { haversineDistanceKm } from './mapEngine';
import { matchesVietnameseQuery } from './searchEngine';
import type {
  Checkin,
  CheckinVisibility,
  Shop,
  ShopCategorySlug,
} from '../types/domain';

export type CheckinFeedTab =
  | 'latest'
  | 'popular'
  | 'nearby'
  | 'vintage'
  | 'streetwear'
  | 'local-brand';

export type GpsPermissionState =
  | 'idle'
  | 'loading'
  | 'granted'
  | 'denied'
  | 'unavailable';

export interface GpsReading {
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
  isSimulatedFix: boolean;
}

export interface GpsEligibilityResult {
  eligible: boolean;
  status: 'simulated_eligible' | 'simulated_out_of_range' | 'simulated_low_accuracy' | 'missing_shop';
  distanceMeters: number | null;
  accuracyMeters: number;
  accuracyQuality: 'high' | 'moderate' | 'low';
  maxDistanceMeters: number;
  headline: string;
  detail: string;
  /** Explicitly never issues a real backend-verified badge during UI prototype */
  issuesRealVerifiedBadge: false;
}

export interface CheckinDraft {
  shopSlug: string;
  method: 'gps' | 'community';
  note: string;
  visibility: CheckinVisibility;
  photoDataUrl: string | null;
  photoName: string | null;
  photoExifStripped: boolean;
  savedAt: string;
}

export const CHECKIN_DRAFT_STORAGE_KEY = 'localfit:checkin-draft:v1';
export const GPS_SIMULATED_RADIUS_METERS = 250;
export const GPS_MAX_ACCURACY_METERS = 150;
export const MAX_SAFE_PHOTO_DATA_URL_LENGTH = 750_000; // ~550KB base64 JPEG after canvas EXIF strip

const SAFE_PHOTO_URL_REGEX =
  /^(?:\/src\/assets\/[a-zA-Z0-9/_.-]+\.(?:jpg|jpeg|png|webp)|https:\/\/[^\s]+|data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;

export const createCheckinPostSchema = z.object({
  shopSlug: z.string().trim().min(2, 'Please select a Ho Chi Minh City shop first.'),
  method: z.enum(['gps', 'community']),
  visibility: z.enum(['public', 'friends', 'private']).default('public'),
  note: z
    .string()
    .trim()
    .min(6, 'Add a short caption (at least 6 characters) about racks, sizing, or restocks.')
    .max(400, 'Caption must be 400 characters or fewer.'),
  photoUrl: z
    .string()
    .max(MAX_SAFE_PHOTO_DATA_URL_LENGTH, 'Processed photo is too large. Please pick a smaller image.')
    .refine((val) => !val || SAFE_PHOTO_URL_REGEX.test(val), {
      message: 'Only JPEG, PNG, or WebP photos are allowed.',
    })
    .optional(),
  photoExifStripped: z.boolean().optional(),
});

export type CreateCheckinPostInput = z.infer<typeof createCheckinPostSchema>;

export const checkinCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, 'Write at least 2 characters to post a comment.')
    .max(280, 'Comments must be 280 characters or fewer.'),
});

export type CheckinCommentInput = z.infer<typeof checkinCommentSchema>;

export const checkinReportSchema = z.object({
  reason: z.enum([
    'spam_or_promo',
    'inaccurate_shop',
    'privacy_concern',
    'inappropriate_content',
    'other',
  ]),
  details: z
    .string()
    .trim()
    .min(8, 'Share at least 8 characters explaining why this post should be reviewed.')
    .max(400, 'Report details must be 400 characters or fewer.'),
});

export type CheckinReportInput = z.infer<typeof checkinReportSchema>;

/**
 * Evaluates simulated GPS check-in eligibility in the UI prototype.
 * Never grants a real backend-verified badge.
 */
export function evaluateGpsEligibility(
  reading: GpsReading,
  shop: Pick<Shop, 'name' | 'lat' | 'lng'> | null
): GpsEligibilityResult {
  const accuracyMeters = Math.max(1, Math.round(reading.accuracyMeters));
  const accuracyQuality: GpsEligibilityResult['accuracyQuality'] =
    accuracyMeters <= 40 ? 'high' : accuracyMeters <= GPS_MAX_ACCURACY_METERS ? 'moderate' : 'low';

  if (!shop) {
    return {
      eligible: false,
      status: 'missing_shop',
      distanceMeters: null,
      accuracyMeters,
      accuracyQuality,
      maxDistanceMeters: GPS_SIMULATED_RADIUS_METERS,
      headline: 'Select a shop to check simulated GPS proximity',
      detail: `Location received (±${accuracyMeters} m). Pick a Saigon shop above to check whether you are within ${GPS_SIMULATED_RADIUS_METERS} m.`,
      issuesRealVerifiedBadge: false,
    };
  }

  const distanceKm = haversineDistanceKm(
    { lat: reading.lat, lng: reading.lng },
    { lat: shop.lat, lng: shop.lng }
  );
  const distanceMeters = Math.round(distanceKm * 1000);

  if (accuracyMeters > GPS_MAX_ACCURACY_METERS) {
    return {
      eligible: false,
      status: 'simulated_low_accuracy',
      distanceMeters,
      accuracyMeters,
      accuracyQuality,
      maxDistanceMeters: GPS_SIMULATED_RADIUS_METERS,
      headline: 'GPS signal accuracy is too wide',
      detail: `Current browser accuracy is ±${accuracyMeters} m (needs ±${GPS_MAX_ACCURACY_METERS} m or better). Retry outdoors or switch to Community Unverified.`,
      issuesRealVerifiedBadge: false,
    };
  }

  if (distanceMeters <= GPS_SIMULATED_RADIUS_METERS) {
    return {
      eligible: true,
      status: 'simulated_eligible',
      distanceMeters,
      accuracyMeters,
      accuracyQuality,
      maxDistanceMeters: GPS_SIMULATED_RADIUS_METERS,
      headline: 'Eligible for Simulated GPS Check-in',
      detail: `Within ~${distanceMeters} m of ${shop.name} (±${accuracyMeters} m accuracy). Marked as Simulated GPS in prototype — exact coordinates will never be published.`,
      issuesRealVerifiedBadge: false,
    };
  }

  const readableDistance =
    distanceMeters >= 1000
      ? `${(distanceMeters / 1000).toFixed(1)} km`
      : `${distanceMeters} m`;

  return {
    eligible: false,
    status: 'simulated_out_of_range',
    distanceMeters,
    accuracyMeters,
    accuracyQuality,
    maxDistanceMeters: GPS_SIMULATED_RADIUS_METERS,
    headline: 'Outside simulated storefront radius',
    detail: `You appear ~${readableDistance} from ${shop.name} (simulated check-in requires ≤${GPS_SIMULATED_RADIUS_METERS} m). Switch to Community Unverified to post without GPS.`,
    issuesRealVerifiedBadge: false,
  };
}

/**
 * Privacy guard: guarantees exact GPS coordinates are NEVER exposed on public check-in payloads.
 */
export function sanitizePublicCheckin(
  raw: Checkin & Record<string, unknown>
): Checkin {
  return {
    id: raw.id,
    shopSlug: raw.shopSlug,
    shopName: raw.shopName,
    categorySlug: raw.categorySlug,
    district: raw.district,
    userId: raw.userId,
    userName: raw.userName,
    method: raw.method,
    verificationStatus:
      raw.verificationStatus ??
      (raw.method === 'gps' ? 'gps_simulated' : 'community_unverified'),
    visibility: raw.visibility ?? 'public',
    note: raw.note,
    photoUrl:
      typeof raw.photoUrl === 'string' && SAFE_PHOTO_URL_REGEX.test(raw.photoUrl)
        ? raw.photoUrl
        : undefined,
    photoExifStripped: Boolean(raw.photoExifStripped),
    likesCount: Math.max(0, Number(raw.likesCount) || 0),
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    createdAt: raw.createdAt,
  };
}

export function getCheckinVerificationLabel(checkin: Pick<Checkin, 'method' | 'verificationStatus'>): string {
  if (checkin.verificationStatus === 'gps_simulated' || checkin.method === 'gps') {
    return 'GPS Check-in (Simulated)';
  }
  return 'Community Unverified';
}

export function getCheckinVisibilityLabel(visibility?: CheckinVisibility): string {
  if (visibility === 'friends') return 'Friends only';
  if (visibility === 'private') return 'Private';
  return 'Public';
}

export function searchShopsForCheckin(shops: Shop[], query: string): Shop[] {
  const trimmed = query.trim();
  if (!trimmed) return shops;
  return shops.filter((shop) =>
    matchesVietnameseQuery(trimmed, [
      shop.name,
      shop.district,
      shop.areaSlug.replace(/-/g, ' '),
      shop.categoryName,
      shop.address,
      ...shop.styleSlugs,
    ])
  );
}

export interface FeedFilterOptions {
  tab: CheckinFeedTab;
  methodFilter?: 'all' | 'gps' | 'community';
  shopBySlugMap: ReadonlyMap<string, Shop>;
  userCoords?: { lat: number; lng: number } | null;
  activePostId?: string | null;
}

export interface EnrichedCheckinItem {
  checkin: Checkin;
  shop: Shop | undefined;
  categorySlug: ShopCategorySlug | undefined;
  distanceKm: number | null;
}

export function filterAndSortCheckins(
  checkins: Checkin[],
  options: FeedFilterOptions
): EnrichedCheckinItem[] {
  const { tab, methodFilter = 'all', shopBySlugMap, userCoords, activePostId } = options;

  // Public feed strictly excludes non-public posts
  let list: EnrichedCheckinItem[] = checkins
    .filter((c) => (c.visibility ?? 'public') === 'public')
    .filter((c) => (methodFilter === 'all' ? true : c.method === methodFilter))
    .map((checkin) => {
      const shop = shopBySlugMap.get(checkin.shopSlug);
      const categorySlug = checkin.categorySlug ?? shop?.categorySlug;
      const distanceKm =
        userCoords && shop
          ? haversineDistanceKm(userCoords, { lat: shop.lat, lng: shop.lng })
          : null;
      return { checkin, shop, categorySlug, distanceKm };
    });

  if (tab === 'vintage' || tab === 'streetwear' || tab === 'local-brand') {
    list = list.filter((item) => item.categorySlug === tab);
  }

  if (tab === 'popular') {
    list = [...list].sort((a, b) => {
      const scoreA = a.checkin.likesCount + (a.checkin.comments?.length ?? 0) * 2;
      const scoreB = b.checkin.likesCount + (b.checkin.comments?.length ?? 0) * 2;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return Date.parse(b.checkin.createdAt) - Date.parse(a.checkin.createdAt);
    });
  } else if (tab === 'nearby') {
    if (!userCoords) {
      return [];
    }
    list = [...list]
      .filter((item) => item.distanceKm !== null)
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  } else {
    list = [...list].sort(
      (a, b) => Date.parse(b.checkin.createdAt) - Date.parse(a.checkin.createdAt)
    );
  }

  if (activePostId) {
    const pinned = list.filter((item) => item.checkin.id === activePostId);
    const rest = list.filter((item) => item.checkin.id !== activePostId);
    return [...pinned, ...rest];
  }

  return list;
}

export function hasUnsavedCheckinChanges(params: {
  shopSlug: string;
  initialShopSlug?: string;
  note: string;
  photoDataUrl: string | null;
  visibility: CheckinVisibility;
}): boolean {
  if (params.note.trim().length > 0) return true;
  if (params.photoDataUrl) return true;
  if (params.visibility !== 'public') return true;
  if (params.shopSlug && params.shopSlug !== (params.initialShopSlug ?? '')) return true;
  return false;
}

export function saveCheckinDraft(draft: CheckinDraft, storage?: Storage): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    target.setItem(CHECKIN_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    // Fallback without photo if localStorage quota is tight
    try {
      target.setItem(
        CHECKIN_DRAFT_STORAGE_KEY,
        JSON.stringify({ ...draft, photoDataUrl: null, photoName: null })
      );
      return true;
    } catch {
      return false;
    }
  }
}

export function loadCheckinDraft(storage?: Storage): CheckinDraft | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(CHECKIN_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckinDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      shopSlug: typeof parsed.shopSlug === 'string' ? parsed.shopSlug : '',
      method: parsed.method === 'gps' ? 'gps' : 'community',
      note: typeof parsed.note === 'string' ? parsed.note : '',
      visibility:
        parsed.visibility === 'friends' || parsed.visibility === 'private'
          ? parsed.visibility
          : 'public',
      photoDataUrl:
        typeof parsed.photoDataUrl === 'string' && SAFE_PHOTO_URL_REGEX.test(parsed.photoDataUrl)
          ? parsed.photoDataUrl
          : null,
      photoName: typeof parsed.photoName === 'string' ? parsed.photoName : null,
      photoExifStripped: Boolean(parsed.photoExifStripped),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearCheckinDraft(storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.removeItem(CHECKIN_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Re-encodes a browser File through an offscreen HTML canvas to strip all EXIF / GPS / camera
 * metadata and bound output dimensions cleanly for local preview & demo publishing.
 */
export async function stripImageMetadataViaCanvas(file: File): Promise<{
  dataUrl: string;
  exifStripped: true;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Selected image file was empty.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unable to decode image. Please try a JPEG, PNG, or WebP file.'));
      img.onload = () => {
        const maxEdge = 1080;
        const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas image processor is unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Re-encoding to fresh JPEG strips all EXIF, GPS, and camera metadata segments
        let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        if (dataUrl.length > MAX_SAFE_PHOTO_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        resolve({ dataUrl, exifStripped: true });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
