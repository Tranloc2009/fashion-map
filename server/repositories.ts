import { filterShops } from '../src/lib/mapEngine';
import type { PriceFilterValue } from '../src/lib/searchEngine';
import type {
  Checkin,
  OpeningHour,
  PriceObservation,
  Review,
  Shop,
  ShopCategorySlug,
  ShopPhoto,
  ShopSubmission,
  SubmissionStatus,
} from '../src/types/domain';
import { isServerSupabaseConfigured, type ServerEnv } from './env';

export interface Pagination {
  limit: number;
  offset: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ShopListFilters {
  q?: string;
  category?: ShopCategorySlug | 'all';
  style?: string;
  area?: string;
  priceTier?: PriceFilterValue;
}

export class RepositoryError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

type Row = Record<string, unknown>;

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CATEGORY_SLUGS: ShopCategorySlug[] = [
  'vintage',
  'thrift',
  'secondhand',
  'streetwear',
  'local-brand',
  'avant-garde',
];

const SHOP_SELECT =
  '*,categories(slug,name),shop_styles(styles(slug)),shop_photos(*),opening_hours(*),price_observations(*),reviews(rating),checkins(id)';
const SUBMISSION_SELECT = '*,submitter:profiles!submitted_by(display_name)';
const CHECKIN_SELECT =
  '*,shops(slug,name,district,categories(slug)),profiles(display_name),checkin_likes(user_id),checkin_media(storage_path),checkin_comments(id,body,created_at,profiles(display_name))';
const REVIEW_SELECT = '*,shops(slug),profiles(display_name)';

function asRecord(value: unknown): Row {
  return typeof value === 'object' && value !== null ? (value as Row) : {};
}

function asArray(value: unknown): Row[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown): boolean {
  return value === true;
}

export function parsePagination(query: Record<string, unknown>): Pagination {
  const rawLimit = Number(query.limit ?? query.pageSize ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 50;
  const rawOffset = Number(query.offset ?? 0);
  let offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;
  const rawPage = Number(query.page ?? 0);
  if (Number.isFinite(rawPage) && rawPage > 1 && query.offset === undefined) {
    offset = (Math.trunc(rawPage) - 1) * limit;
  }
  return { limit, offset: Math.min(offset, 10000) };
}

export function paginate<T>(items: T[], pagination: Pagination): PaginatedResult<T> {
  const total = items.length;
  const pageItems = items.slice(pagination.offset, pagination.offset + pagination.limit);
  return {
    items: pageItems,
    total,
    limit: pagination.limit,
    offset: pagination.offset,
    hasMore: pagination.offset + pageItems.length < total,
  };
}

export function parseLocation(value: unknown): { lat: number; lng: number } {
  const record = asRecord(value);
  const coordinates = record.coordinates;
  if (Array.isArray(coordinates) && coordinates.length >= 2) {
    return { lng: asNumber(coordinates[0]), lat: asNumber(coordinates[1]) };
  }
  if (typeof record.lat === 'number' && typeof record.lng === 'number') {
    return { lat: record.lat, lng: record.lng };
  }
  if (typeof value === 'string') {
    const match = /POINT\s*\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)/i.exec(value);
    if (match) return { lng: Number(match[1]), lat: Number(match[2]) };
  }
  return { lat: 0, lng: 0 };
}

function toGeoJsonPoint(lat: number, lng: number) {
  return { type: 'Point', coordinates: [lng, lat] };
}

function mapOpeningHours(rows: Row[]): OpeningHour[] {
  return rows
    .map((row) => {
      const dayOfWeek = Math.min(6, Math.max(0, Math.trunc(asNumber(row.day_of_week))));
      return {
        dayOfWeek,
        dayLabel: DAY_LABELS[dayOfWeek],
        openTime: asString(row.open_time).slice(0, 5),
        closeTime: asString(row.close_time).slice(0, 5),
        isClosed: asBoolean(row.is_closed),
      };
    })
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

function mapPhotos(rows: Row[]): ShopPhoto[] {
  return rows.map((row) => ({
    id: asString(row.id),
    url: asString(row.storage_path),
    alt: asString(row.alt_text, 'Shop photo'),
    caption: asString(row.caption) || undefined,
    isPrimary: asBoolean(row.is_primary),
  }));
}

function mapPriceObservations(rows: Row[]): PriceObservation[] {
  return rows.map((row) => ({
    id: asString(row.id),
    itemType: asString(row.item_type),
    minVnd: asNumber(row.min_vnd),
    maxVnd: asNumber(row.max_vnd),
    observedAt: asString(row.observed_at).slice(0, 10),
    source: (['contributor', 'community', 'owner'].includes(asString(row.source))
      ? asString(row.source)
      : 'community') as PriceObservation['source'],
  }));
}

export function mapShopRow(rowInput: unknown): Shop {
  const row = asRecord(rowInput);
  const category = asRecord(row.categories);
  const categorySlugRaw = asString(category.slug, 'local-brand');
  const categorySlug = (CATEGORY_SLUGS.includes(categorySlugRaw as ShopCategorySlug)
    ? categorySlugRaw
    : 'local-brand') as ShopCategorySlug;
  const location = parseLocation(row.location);
  const reviews = asArray(row.reviews);
  const ratingAvg =
    reviews.length > 0
      ? Math.round((reviews.reduce((sum, review) => sum + asNumber(review.rating), 0) / reviews.length) * 10) / 10
      : 0;
  const priceMin = typeof row.price_min_vnd === 'number' ? row.price_min_vnd : null;
  const priceMax = typeof row.price_max_vnd === 'number' ? row.price_max_vnd : null;

  return {
    id: asString(row.id),
    slug: asString(row.slug),
    name: asString(row.name),
    tagline: asString(row.tagline),
    description: asString(row.description),
    categorySlug,
    categoryName: asString(category.name, categorySlug),
    styleSlugs: asArray(row.shop_styles)
      .map((item) => asString(asRecord(item.styles).slug))
      .filter(Boolean),
    areaSlug: asString(row.area_slug),
    district: asString(row.district),
    city: asString(row.city, 'Ho Chi Minh City'),
    address: asString(row.address),
    lat: location.lat,
    lng: location.lng,
    priceTier: (['budget', 'mid', 'premium', 'luxury'].includes(asString(row.price_tier))
      ? asString(row.price_tier)
      : 'mid') as Shop['priceTier'],
    priceMinVnd: priceMin ?? 0,
    priceMaxVnd: priceMax ?? priceMin ?? 0,
    priceUnknown: priceMin === null,
    instagramHandle: asString(row.instagram_handle) || undefined,
    websiteUrl: asString(row.website_url) || undefined,
    phone: asString(row.phone) || undefined,
    isVerified: asBoolean(row.is_verified),
    isClaimed: asBoolean(row.is_claimed),
    status: (['published', 'draft', 'archived'].includes(asString(row.status))
      ? asString(row.status)
      : 'draft') as Shop['status'],
    ratingAvg,
    reviewCount: reviews.length,
    checkinCount: asArray(row.checkins).length,
    saveCount: 0,
    photos: mapPhotos(asArray(row.shop_photos)),
    openingHours: mapOpeningHours(asArray(row.opening_hours)),
    priceObservations: mapPriceObservations(asArray(row.price_observations)),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

export function mapSubmissionRow(rowInput: unknown): ShopSubmission {
  const row = asRecord(rowInput);
  const submitter = asRecord(row.submitter);
  const location = parseLocation(row.location);
  const categorySlugRaw = asString(row.category_slug, 'local-brand');
  return {
    id: asString(row.id),
    submittedBy: asString(row.submitted_by),
    submittedByName: asString(submitter.display_name, 'Community Contributor'),
    shopName: asString(row.shop_name),
    categorySlug: (CATEGORY_SLUGS.includes(categorySlugRaw as ShopCategorySlug)
      ? categorySlugRaw
      : 'local-brand') as ShopCategorySlug,
    areaSlug: asString(row.area_slug),
    address: asString(row.address),
    lat: location.lat,
    lng: location.lng,
    priceMinVnd: asNumber(row.price_min_vnd),
    priceMaxVnd: asNumber(row.price_max_vnd),
    instagramHandle: asString(row.instagram_handle) || undefined,
    notes: asString(row.notes),
    status: (['pending', 'in_review', 'approved', 'rejected', 'needs_changes'].includes(
      asString(row.status)
    )
      ? asString(row.status)
      : 'pending') as SubmissionStatus,
    createdAt: asString(row.created_at),
  };
}

export function mapCheckinRow(rowInput: unknown): Checkin {
  const row = asRecord(rowInput);
  const shop = asRecord(row.shops);
  const profile = asRecord(row.profiles);
  const categorySlugRaw = asString(asRecord(shop.categories).slug);
  const method = asString(row.method) === 'gps' ? 'gps' : 'community';
  const media = asArray(row.checkin_media);
  return {
    id: asString(row.id),
    shopSlug: asString(shop.slug),
    shopName: asString(shop.name),
    categorySlug: CATEGORY_SLUGS.includes(categorySlugRaw as ShopCategorySlug)
      ? (categorySlugRaw as ShopCategorySlug)
      : undefined,
    district: asString(shop.district),
    userId: asString(row.user_id),
    userName: asString(profile.display_name, 'LOCALFIT User'),
    method,
    verificationStatus: method === 'gps' ? 'gps_simulated' : 'community_unverified',
    visibility: 'public',
    note: asString(row.note),
    photoUrl: media.length > 0 ? asString(media[0].storage_path) || undefined : undefined,
    photoExifStripped: media.length > 0,
    likesCount: asArray(row.checkin_likes).length,
    comments: asArray(row.checkin_comments).map((comment) => ({
      id: asString(comment.id),
      checkinId: asString(row.id),
      userName: asString(asRecord(comment.profiles).display_name, 'LOCALFIT User'),
      body: asString(comment.body),
      createdAt: asString(comment.created_at),
    })),
    createdAt: asString(row.created_at),
  };
}

export function mapReviewRow(rowInput: unknown): Review {
  const row = asRecord(rowInput);
  return {
    id: asString(row.id),
    shopSlug: asString(asRecord(row.shops).slug),
    userName: asString(asRecord(row.profiles).display_name, 'LOCALFIT User'),
    rating: asNumber(row.rating),
    title: asString(row.title),
    body: asString(row.body),
    createdAt: asString(row.created_at).slice(0, 10),
  };
}

export class SupabaseCoreRepository {
  private baseUrl: string;
  private apiKey: string;
  private fetchFn: typeof fetch;

  constructor(env: ServerEnv, fetchFn: typeof fetch = fetch) {
    this.baseUrl = env.VITE_SUPABASE_URL.replace(/\/+$/, '');
    this.apiKey = env.SUPABASE_SERVICE_ROLE_KEY.trim() || env.VITE_SUPABASE_ANON_KEY;
    this.fetchFn = fetchFn;
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/rest/v1/${path}`, {
        ...init,
        headers: {
          apikey: this.apiKey,
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
          ...(init.headers ?? {}),
        },
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      throw new RepositoryError('Database unavailable.', 503);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new RepositoryError('Database request failed.', response.status === 409 ? 409 : 502);
    }
    return data;
  }

  async listShops(
    filters: ShopListFilters,
    pagination: Pagination
  ): Promise<PaginatedResult<Shop>> {
    const data = await this.request(
      `shops?select=${encodeURIComponent(SHOP_SELECT)}&status=eq.published&order=name.asc`,
      { headers: { Range: '0-999' } }
    );
    const shops = asArray(data).map(mapShopRow);
    const filtered = filterShops(shops, {
      query: filters.q ?? '',
      category: filters.category ?? 'all',
      style: filters.style ?? 'all',
      area: filters.area ?? 'all',
      priceTier: filters.priceTier ?? 'all',
    });
    return paginate(filtered, pagination);
  }

  async getShopBySlug(slug: string): Promise<Shop | null> {
    const data = await this.request(
      `shops?select=${encodeURIComponent(SHOP_SELECT)}&slug=eq.${encodeURIComponent(slug)}&status=eq.published&limit=1`
    );
    const rows = asArray(data);
    return rows.length > 0 ? mapShopRow(rows[0]) : null;
  }

  async listCheckins(): Promise<Checkin[]> {
    const data = await this.request(
      `checkins?select=${encodeURIComponent(CHECKIN_SELECT)}&is_hidden=eq.false&order=created_at.desc&limit=100`
    );
    return asArray(data).map(mapCheckinRow);
  }

  async createCheckin(input: {
    shop: Shop;
    userId: string;
    userName: string;
    method: 'gps' | 'community';
    note: string;
    photoUrl?: string;
  }): Promise<Checkin> {
    const data = await this.request('checkins', {
      method: 'POST',
      body: JSON.stringify({
        shop_id: input.shop.id,
        user_id: input.userId,
        method: input.method,
        note: input.note,
      }),
    });
    const row = asArray(data)[0] ?? {};
    if (input.photoUrl) {
      await this.request('checkin_media', {
        method: 'POST',
        body: JSON.stringify({
          checkin_id: asString(row.id),
          storage_path: input.photoUrl,
          alt_text: 'Check-in photo',
        }),
      }).catch(() => null);
    }
    return {
      id: asString(row.id),
      shopSlug: input.shop.slug,
      shopName: input.shop.name,
      categorySlug: input.shop.categorySlug,
      district: input.shop.district,
      userId: input.userId,
      userName: input.userName,
      method: input.method,
      verificationStatus: input.method === 'gps' ? 'gps_simulated' : 'community_unverified',
      visibility: 'public',
      note: input.note,
      photoUrl: input.photoUrl,
      photoExifStripped: Boolean(input.photoUrl),
      likesCount: 0,
      comments: [],
      createdAt: asString(row.created_at, new Date().toISOString()),
    };
  }

  async listReviews(shopId: string): Promise<Review[]> {
    const data = await this.request(
      `reviews?select=${encodeURIComponent(REVIEW_SELECT)}&shop_id=eq.${encodeURIComponent(shopId)}&is_hidden=eq.false&order=created_at.desc&limit=100`
    );
    return asArray(data).map(mapReviewRow);
  }

  async createReview(input: {
    shop: Shop;
    userId: string;
    userName: string;
    rating: number;
    title: string;
    body: string;
  }): Promise<Review> {
    const data = await this.request('reviews', {
      method: 'POST',
      body: JSON.stringify({
        shop_id: input.shop.id,
        user_id: input.userId,
        rating: input.rating,
        title: input.title,
        body: input.body,
      }),
    });
    const row = asArray(data)[0] ?? {};
    return {
      id: asString(row.id),
      shopSlug: input.shop.slug,
      userName: input.userName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      createdAt: asString(row.created_at, new Date().toISOString()).slice(0, 10),
    };
  }

  async listSubmissions(): Promise<ShopSubmission[]> {
    const data = await this.request(
      `shop_submissions?select=${encodeURIComponent(SUBMISSION_SELECT)}&order=created_at.desc&limit=100`
    );
    return asArray(data).map(mapSubmissionRow);
  }

  async getSubmissionById(id: string): Promise<ShopSubmission | null> {
    const data = await this.request(
      `shop_submissions?select=${encodeURIComponent(SUBMISSION_SELECT)}&id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const rows = asArray(data);
    return rows.length > 0 ? mapSubmissionRow(rows[0]) : null;
  }

  async createSubmission(input: {
    submittedBy: string;
    submittedByName: string;
    shopName: string;
    categorySlug: ShopCategorySlug;
    areaSlug: string;
    address: string;
    lat: number;
    lng: number;
    priceMinVnd: number;
    priceMaxVnd: number;
    instagramHandle?: string;
    notes: string;
  }): Promise<ShopSubmission> {
    const data = await this.request('shop_submissions', {
      method: 'POST',
      body: JSON.stringify({
        submitted_by: input.submittedBy,
        shop_name: input.shopName,
        category_slug: input.categorySlug,
        area_slug: input.areaSlug,
        address: input.address,
        location: toGeoJsonPoint(input.lat, input.lng),
        price_min_vnd: input.priceMinVnd,
        price_max_vnd: input.priceMaxVnd,
        instagram_handle: input.instagramHandle ?? null,
        notes: input.notes,
        status: 'pending',
      }),
    });
    const row = asArray(data)[0] ?? {};
    return {
      ...mapSubmissionRow(row),
      submittedByName: input.submittedByName,
    };
  }

  async reviewSubmission(input: {
    submission: ShopSubmission;
    decision: 'approved' | 'rejected' | 'needs_changes';
    reviewerId: string;
    reviewNote: string;
  }): Promise<ShopSubmission> {
    await this.request('submission_reviews', {
      method: 'POST',
      body: JSON.stringify({
        submission_id: input.submission.id,
        submitted_by: input.submission.submittedBy,
        reviewer_id: input.reviewerId,
        decision: input.decision,
        review_note: input.reviewNote || `Marked as ${input.decision} by moderator.`,
      }),
    });
    await this.request(`shop_submissions?id=eq.${encodeURIComponent(input.submission.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: input.decision }),
    });
    const updated = await this.getSubmissionById(input.submission.id);
    return {
      ...(updated ?? input.submission),
      status: input.decision,
      reviewedBy: input.reviewerId,
      reviewNote: input.reviewNote || `Marked as ${input.decision} by moderator.`,
    };
  }
}

export function createCoreRepository(
  env: ServerEnv,
  fetchFn: typeof fetch = fetch
): SupabaseCoreRepository | null {
  return isServerSupabaseConfigured(env) ? new SupabaseCoreRepository(env, fetchFn) : null;
}
