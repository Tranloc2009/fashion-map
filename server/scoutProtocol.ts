import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { z } from 'zod';
import { haversineDistanceKm, HCMC_BOUNDS } from '../src/lib/mapEngine';
import { normalizeVietnameseSearch } from '../src/lib/searchEngine';
import type { Shop, ShopCategorySlug, ShopPhoto } from '../src/types/domain';

export type ScoutIntegrationMode = 'disabled' | 'local' | 'production';

export type ScoutImageRights =
  | 'owner_approved'
  | 'public_storefront'
  | 'creative_commons'
  | 'editorial_licensed';

export type ScoutDraftStatus = 'pending' | 'published' | 'rejected';

export type ScoutSyncType = 'single' | 'bulk' | 'multi_branch' | 'incremental';

export interface ScoutConfig {
  mode: ScoutIntegrationMode;
  dataFile: string;
  mediaDir: string;
  importKey: string;
  reviewKey: string;
  trustedEndpoints: string[];
  trustedMediaHosts: string[];
  staffAdminEmail: string;
  staffAdminPassword: string;
  requireHttps: boolean;
}

const PRIVATE_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;
  if (
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized === '0:0:0:0:0:0:0:1' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true;
  }
  if (normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:')) {
    return true;
  }
  return PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isHttpsRequest(req: Request): boolean {
  return req.secure;
}

function parseCsvEnv(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function normalizeEndpointHost(endpoint: string): string {
  const trimmed = endpoint.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).host.toLowerCase();
    }
    return new URL(`https://${trimmed}`).host.toLowerCase();
  } catch {
    return '';
  }
}

export function isRequestOnTrustedEndpoint(req: Request, trustedEndpoints: string[]): boolean {
  if (trustedEndpoints.length === 0) return true;
  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0]?.trim().toLowerCase();
  if (!rawHost) return false;
  const requestHostNoPort = rawHost.split(':')[0];

  return trustedEndpoints.some((entry) => {
    const allowedHost = normalizeEndpointHost(entry);
    if (!allowedHost) return false;
    return rawHost === allowedHost || requestHostNoPort === allowedHost.split(':')[0];
  });
}

export function isValidPersistentImageUrl(
  rawUrl: string,
  options: { mode: ScoutIntegrationMode; trustedMediaHosts: string[] }
): { ok: boolean; reason?: string } {
  const trimmed = rawUrl.trim();
  // Localfit's own persistent media storage endpoint is always trusted
  if (/^\/api\/scout\/media\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return { ok: true };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Image URL must be a valid absolute URL or persistent LOCALFIT media path.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Image URL must use http(s) protocol.' };
  }

  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      ok: false,
      reason: 'Images must never be served from localhost, private networks, or the Scout machine.',
    };
  }

  if (options.mode === 'production' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Production mode requires HTTPS object-storage or CDN image URLs.' };
  }

  if (options.trustedMediaHosts.length > 0) {
    const host = parsed.hostname.toLowerCase();
    const matched = options.trustedMediaHosts.some((pattern) => {
      if (pattern.startsWith('*.')) {
        const suffix = pattern.slice(1); // '.example.com'
        return host.endsWith(suffix) && host.length > suffix.length;
      }
      return host === pattern || host === normalizeEndpointHost(pattern).split(':')[0];
    });
    if (!matched) {
      return {
        ok: false,
        reason: `Image host "${parsed.hostname}" is not in LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS.`,
      };
    }
  }

  return { ok: true };
}

export function resolveScoutConfig(rawEnv: NodeJS.ProcessEnv = process.env): ScoutConfig | null {
  const explicitMode = rawEnv.LOCALFIT_SCOUT_MODE?.trim().toLowerCase();
  const dataFile = rawEnv.LOCALFIT_SCOUT_DATA_FILE?.trim() || '';
  const mediaDir = rawEnv.LOCALFIT_SCOUT_MEDIA_DIR?.trim() || '';
  const importKey = rawEnv.LOCALFIT_SCOUT_IMPORT_KEY?.trim() || '';
  const reviewKey = rawEnv.LOCALFIT_SCOUT_REVIEW_KEY?.trim() || '';
  const trustedEndpoints = parseCsvEnv(rawEnv.LOCALFIT_SCOUT_TRUSTED_ENDPOINTS);
  const trustedMediaHosts = parseCsvEnv(rawEnv.LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS);
  const staffAdminEmail = rawEnv.LOCALFIT_STAFF_ADMIN_EMAIL?.trim().toLowerCase() || '';
  const staffAdminPassword = rawEnv.LOCALFIT_STAFF_ADMIN_PASSWORD?.trim() || '';

  if (explicitMode === 'disabled') return null;

  const hasAny = Boolean(dataFile || importKey || reviewKey || explicitMode);
  if (!hasAny) return null;

  const mode: ScoutIntegrationMode =
    explicitMode === 'production'
      ? 'production'
      : explicitMode === 'local'
        ? 'local'
        : rawEnv.NODE_ENV === 'production'
          ? 'production'
          : 'local';

  if (!dataFile || !importKey || importKey.length < 24) {
    throw new Error(
      'Scout integration requires LOCALFIT_SCOUT_DATA_FILE and LOCALFIT_SCOUT_IMPORT_KEY (at least 24 characters).'
    );
  }

  if (mode === 'local') {
    if (!reviewKey || reviewKey.length < 24 || importKey === reviewKey) {
      throw new Error(
        'Scout local mode requires a distinct LOCALFIT_SCOUT_REVIEW_KEY of at least 24 characters.'
      );
    }
  } else {
    if (reviewKey && reviewKey === importKey) {
      throw new Error('LOCALFIT_SCOUT_IMPORT_KEY must be distinct from review/staff keys.');
    }
  }

  return {
    mode,
    dataFile,
    mediaDir,
    importKey,
    reviewKey,
    trustedEndpoints,
    trustedMediaHosts,
    staffAdminEmail,
    staffAdminPassword,
    requireHttps: mode === 'production',
  };
}

const safeWebUrl = z
  .string()
  .trim()
  .max(1600)
  .url()
  .refine((value) => /^https?:\/\//i.test(value), { message: 'URL must start with http:// or https://' });

export const scoutImageSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  url: z.string().trim().min(4).max(2000),
  alt: z.string().trim().min(2).max(240),
  caption: z.string().trim().max(240).optional(),
  isPrimary: z.boolean().optional().default(false),
  usageRights: z.enum([
    'owner_approved',
    'public_storefront',
    'creative_commons',
    'editorial_licensed',
    'scout_reviewed',
  ]),
  sourceUrl: safeWebUrl,
  width: z.number().int().min(100).max(6000).optional(),
  height: z.number().int().min(100).max(6000).optional(),
  sizeBytes: z.number().int().min(100).max(5_000_000).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});

export type ScoutSyncedImage = z.infer<typeof scoutImageSchema>;

export const scoutLocationSchema = z.object({
  address: z.string().trim().min(6).max(240),
  lat: z.number().min(HCMC_BOUNDS.minLat).max(HCMC_BOUNDS.maxLat),
  lng: z.number().min(HCMC_BOUNDS.minLng).max(HCMC_BOUNDS.maxLng),
  district: z.string().trim().max(100).optional(),
  city: z.literal('Ho Chi Minh City'),
  source: safeWebUrl,
  precision: z.enum(['exact_storefront', 'approximate_area']),
});

const baseDraftFields = z.object({
  scoutId: z.string().trim().min(3).max(120).regex(/^[\w:.-]+$/),
  brandGroupId: z.string().trim().min(2).max(100).regex(/^[\w:.-]+$/).optional(),
  branchLabel: z.string().trim().min(1).max(80).optional(),
  campaignId: z.string().trim().max(100).optional(),
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(200).optional(),
  description: z.string().trim().max(4000).optional(),
  categorySlug: z.enum([
    'vintage',
    'thrift',
    'secondhand',
    'streetwear',
    'local-brand',
    'avant-garde',
  ]),
  styleSlugs: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
  location: scoutLocationSchema,
  priceMinVnd: z.number().int().min(0).max(100_000_000).optional(),
  priceMaxVnd: z.number().int().min(0).max(100_000_000).optional(),
  priceUnknown: z.boolean().optional(),
  priceSource: safeWebUrl.optional(),
  openingHoursRaw: z.string().trim().max(400).optional(),
  website: safeWebUrl.optional(),
  phone: z.string().regex(/^\+\d{8,15}$/).optional(),
  instagramHandle: z.string().regex(/^[\w.]{1,60}$/).optional(),
  socials: z
    .array(z.object({ platform: z.string().trim().min(1).max(30), url: safeWebUrl, source: safeWebUrl }))
    .max(20)
    .default([]),
  phoneSource: safeWebUrl.optional(),
  sources: z.array(safeWebUrl).min(1).max(25),
  images: z.array(scoutImageSchema).max(12).optional().default([]),
  contentHash: z.string().trim().min(8).max(128).optional(),
  collectedAt: z.string().trim().max(60).optional(),
});

export const scoutDraftPayloadSchema = baseDraftFields
  .refine((entry) => Boolean(entry.phone || entry.socials.length > 0), {
    message: 'At least one phone number or verified social profile is required.',
  })
  .refine((entry) => !entry.phone || Boolean(entry.phoneSource), {
    message: 'Phone numbers must include a verified phoneSource URL.',
  })
  .refine(
    (entry) =>
      entry.priceMinVnd === undefined ||
      entry.priceMaxVnd === undefined ||
      entry.priceMaxVnd >= entry.priceMinVnd,
    { message: 'priceMaxVnd must be greater than or equal to priceMinVnd.' }
  );

export type ScoutDraftData = z.infer<typeof scoutDraftPayloadSchema>;

export const scoutBulkSyncPayloadSchema = z.object({
  batchId: z.string().trim().min(3).max(120).optional(),
  syncType: z.enum(['single', 'bulk', 'multi_branch', 'incremental']).default('bulk'),
  scoutVersion: z.string().trim().max(40).optional(),
  retryAttempt: z.number().int().min(0).max(20).optional().default(0),
  items: z.array(z.unknown()).min(1).max(100),
});

export const scoutDraftEditSchema = z
  .object({
    updatedAt: z.string().min(4),
    name: z.string().trim().min(2).max(120),
    tagline: z.string().trim().max(200).optional().default(''),
    description: z.string().trim().max(4000).optional().default(''),
    categorySlug: z.enum([
      'vintage',
      'thrift',
      'secondhand',
      'streetwear',
      'local-brand',
      'avant-garde',
    ]),
    district: z.string().trim().min(2).max(100),
    address: z.string().trim().min(6).max(240),
    lat: z.number().min(HCMC_BOUNDS.minLat).max(HCMC_BOUNDS.maxLat),
    lng: z.number().min(HCMC_BOUNDS.minLng).max(HCMC_BOUNDS.maxLng),
    priceMinVnd: z.number().int().min(0).max(50_000_000).optional(),
    priceMaxVnd: z.number().int().min(0).max(100_000_000).optional(),
    phone: z.string().regex(/^\+\d{8,15}$/).or(z.literal('')).optional(),
    website: safeWebUrl.or(z.literal('')).optional(),
    instagramHandle: z.string().regex(/^[\w.]{1,60}$/).or(z.literal('')).optional(),
    branchLabel: z.string().trim().max(80).optional(),
    approvedImageUrls: z.array(z.string().trim()).max(12).optional(),
  })
  .refine(
    (entry) =>
      entry.priceMinVnd === undefined ||
      entry.priceMaxVnd === undefined ||
      entry.priceMaxVnd >= entry.priceMinVnd,
    { message: 'Maximum VND price must be greater than or equal to minimum VND price.' }
  );

export const scoutMediaUploadSchema = z.object({
  filename: z.string().trim().min(3).max(140),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(16).max(3_200_000),
  usageRights: z.enum([
    'owner_approved',
    'public_storefront',
    'creative_commons',
    'editorial_licensed',
  ]),
  sourceUrl: safeWebUrl,
  alt: z.string().trim().min(2).max(240).optional(),
  width: z.number().int().min(100).max(6000).optional(),
  height: z.number().int().min(100).max(6000).optional(),
});

export interface ScoutDraftRecord {
  id: string;
  status: ScoutDraftStatus;
  data: ScoutDraftData;
  contentHash: string;
  syncCount: number;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt: string;
  published?: Shop;
  publishedAt?: string;
  publishedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
}

export interface ScoutSyncHistoryEntry {
  id: string;
  batchId: string;
  syncType: ScoutSyncType;
  receivedAt: string;
  scoutVersion?: string;
  retryAttempt: number;
  totalItems: number;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  duplicateCount: number;
  failedCount: number;
  status: 'completed' | 'partial' | 'failed';
  itemResults: Array<{
    scoutId: string;
    name?: string;
    outcome: 'created' | 'updated' | 'unchanged' | 'duplicate_published' | 'failed';
    draftId?: string;
    slug?: string;
    retryable?: boolean;
    message?: string;
  }>;
}

export interface ScoutRetryQueueItem {
  id: string;
  batchId: string;
  scoutId: string;
  reason: string;
  attempts: number;
  status: 'queued' | 'resolved';
  createdAt: string;
  updatedAt: string;
}

export interface StaffAdminCredentialRecord {
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface ScoutInboxStoreFile {
  version: 2;
  drafts: ScoutDraftRecord[];
  syncHistory: ScoutSyncHistoryEntry[];
  retryQueue: ScoutRetryQueueItem[];
  lastScoutHeartbeatAt?: string;
  staffAdmin?: StaffAdminCredentialRecord;
}

export interface DuplicateMatch {
  slug: string;
  shopName: string;
  reason: string;
}

export function computeDraftContentHash(data: ScoutDraftData): string {
  const canonical = JSON.stringify({
    scoutId: data.scoutId,
    brandGroupId: data.brandGroupId || '',
    branchLabel: data.branchLabel || '',
    name: data.name,
    tagline: data.tagline || '',
    description: data.description || '',
    categorySlug: data.categorySlug,
    location: {
      address: data.location.address,
      lat: Number(data.location.lat.toFixed(6)),
      lng: Number(data.location.lng.toFixed(6)),
      district: data.location.district || '',
      precision: data.location.precision,
    },
    priceMinVnd: data.priceMinVnd ?? null,
    priceMaxVnd: data.priceMaxVnd ?? null,
    priceSource: data.priceSource || '',
    openingHoursRaw: data.openingHoursRaw || '',
    phone: data.phone || '',
    website: data.website || '',
    instagramHandle: data.instagramHandle || '',
    socials: data.socials.map((s) => `${s.platform}:${s.url}`).sort(),
    images: (data.images || []).map((img) => `${img.url}:${img.usageRights}`).sort(),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Multi-branch-aware duplicate detection against published shops.
 * Distinct branches of the same brand (>150m apart with different addresses) are NOT falsely flagged.
 */
export function detectDuplicateShop(input: ScoutDraftData, shops: Shop[]): DuplicateMatch | null {
  const normName = normalizeVietnameseSearch(input.name);
  const normAddress = normalizeVietnameseSearch(input.location.address);

  for (const shop of shops) {
    if (shop.status === 'archived') continue;
    const shopName = normalizeVietnameseSearch(shop.name);
    const shopAddress = normalizeVietnameseSearch(shop.address);
    const distanceKm = haversineDistanceKm(
      { lat: shop.lat, lng: shop.lng },
      { lat: input.location.lat, lng: input.location.lng }
    );

    if (shopAddress === normAddress && shopName === normName) {
      return {
        slug: shop.slug,
        shopName: shop.name,
        reason: 'Exact match on shop name and street address.',
      };
    }

    if (distanceKm < 0.15) {
      if (shopName === normName) {
        return {
          slug: shop.slug,
          shopName: shop.name,
          reason: `Same shop name within ${Math.round(distanceKm * 1000)}m GPS radius.`,
        };
      }
      if (input.phone && shop.phone && shop.phone === input.phone) {
        return {
          slug: shop.slug,
          shopName: shop.name,
          reason: `Matching phone number within ${Math.round(distanceKm * 1000)}m GPS radius.`,
        };
      }
      if (
        input.instagramHandle &&
        shop.instagramHandle &&
        shop.instagramHandle.toLowerCase() === input.instagramHandle.toLowerCase()
      ) {
        return {
          slug: shop.slug,
          shopName: shop.name,
          reason: `Matching Instagram handle within ${Math.round(distanceKm * 1000)}m GPS radius.`,
        };
      }
    }
  }
  return null;
}

export function findExistingDraftMatch(
  input: ScoutDraftData,
  drafts: ScoutDraftRecord[]
): ScoutDraftRecord | undefined {
  const normName = normalizeVietnameseSearch(input.name);
  const normAddress = normalizeVietnameseSearch(input.location.address);

  return drafts.find((entry) => {
    if (entry.data.scoutId === input.scoutId) return true;
    const entryName = normalizeVietnameseSearch(entry.data.name);
    const entryAddress = normalizeVietnameseSearch(entry.data.location.address);
    if (entryName === normName && entryAddress === normAddress) return true;

    // Distinct branch check: same brandGroupId at different addresses must NOT collide
    if (input.brandGroupId && entry.data.brandGroupId === input.brandGroupId) {
      const dist = haversineDistanceKm(
        { lat: entry.data.location.lat, lng: entry.data.location.lng },
        { lat: input.location.lat, lng: input.location.lng }
      );
      return dist < 0.12 && entryAddress === normAddress;
    }

    return false;
  });
}

export function verifyMagicBytes(buffer: Buffer, mimeType: 'image/jpeg' | 'image/png' | 'image/webp'): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function buildPublishedPhotos(images: ScoutSyncedImage[] | undefined, shopName: string): ShopPhoto[] {
  if (!images || images.length === 0) return [];
  const hasExplicitPrimary = images.some((img) => img.isPrimary);
  return images.map((img, idx) => ({
    id: img.id || `scout-photo-${idx + 1}`,
    url: img.url,
    alt: img.alt || `${shopName} storefront photo ${idx + 1}`,
    caption: img.caption,
    isPrimary: hasExplicitPrimary ? Boolean(img.isPrimary) : idx === 0,
  }));
}

export function derivePriceTier(
  minVnd: number,
  maxVnd: number,
  priceUnknown: boolean
): 'budget' | 'mid' | 'premium' | 'luxury' {
  if (priceUnknown || (minVnd === 0 && maxVnd === 0)) return 'mid';
  const anchor = maxVnd > 0 ? (minVnd + maxVnd) / 2 : minVnd;
  if (anchor <= 300_000) return 'budget';
  if (anchor <= 1_200_000) return 'mid';
  if (anchor <= 3_500_000) return 'premium';
  return 'luxury';
}

export function timingSafeSecretMatch(actual: string, expected: string): boolean {
  if (!actual || !expected) return false;
  const actualBuf = Buffer.from(actual);
  const expectedBuf = Buffer.from(expected);
  return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
}

export function hashStaffPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyStaffPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = scryptSync(password, salt, 64).toString('hex');
  return timingSafeSecretMatch(derived, expectedHash);
}

export function migrateLegacyStoreFile(raw: unknown): ScoutInboxStoreFile {
  if (Array.isArray(raw)) {
    const now = new Date().toISOString();
    const migratedDrafts: ScoutDraftRecord[] = raw.map((legacy: Record<string, unknown>) => {
      const data = legacy.data as ScoutDraftData;
      const updatedAt = typeof legacy.updatedAt === 'string' ? legacy.updatedAt : now;
      const published = legacy.published as Shop | undefined;
      return {
        id: String(legacy.id || randomBytes(8).toString('hex')),
        status: published ? 'published' : 'pending',
        data: {
          ...data,
          styleSlugs: data?.styleSlugs ?? [],
          images: data?.images ?? [],
        },
        contentHash: data ? computeDraftContentHash({ ...data, styleSlugs: data.styleSlugs ?? [], images: data.images ?? [] }) : '',
        syncCount: 1,
        createdAt: updatedAt,
        updatedAt,
        lastSyncedAt: updatedAt,
        published,
        publishedAt: published ? updatedAt : undefined,
      };
    });
    return {
      version: 2,
      drafts: migratedDrafts,
      syncHistory: [],
      retryQueue: [],
    };
  }

  if (raw && typeof raw === 'object' && (raw as Record<string, unknown>).version === 2) {
    const typed = raw as Partial<ScoutInboxStoreFile>;
    return {
      version: 2,
      drafts: Array.isArray(typed.drafts) ? typed.drafts : [],
      syncHistory: Array.isArray(typed.syncHistory) ? typed.syncHistory : [],
      retryQueue: Array.isArray(typed.retryQueue) ? typed.retryQueue : [],
      lastScoutHeartbeatAt: typed.lastScoutHeartbeatAt,
      staffAdmin: typed.staffAdmin,
    };
  }

  return {
    version: 2,
    drafts: [],
    syncHistory: [],
    retryQueue: [],
  };
}

export const CATEGORY_SLUGS: ShopCategorySlug[] = [
  'vintage',
  'thrift',
  'secondhand',
  'streetwear',
  'local-brand',
  'avant-garde',
];
