import type {
  Area,
  Campaign,
  Category,
  Checkin,
  CheckinComment,
  Collection,
  ContributorTask,
  Deal,
  GeocodeResult,
  PointsLedgerEntry,
  Review,
  RewardLedgerEntry,
  Shop,
  ShopSubmission,
  ShoppingRoute,
  StyleTag,
} from '../types/domain';
import type {
  CheckinCommentInput,
  CheckinReportInput,
  CreateCheckinPostInput,
} from '../lib/checkinEngine';
import type {
  ReviewInput,
  ShopEditSuggestionInput,
  ShopReportInput,
  ShopSubmissionInput,
} from '../lib/validators';

export interface HealthStatus {
  status: 'ok';
  environment: string;
  externalIntegrationsPaused: boolean;
  demoRoleSimulationAllowed: boolean;
  supabaseConfigured: boolean;
  geoapifyConfigured: boolean;
  mapProvider: string;
  shopCount: number;
}

export interface TaxonomyResponse {
  categories: Category[];
  styles: StyleTag[];
  areas: Area[];
}

export interface ShopDetailResponse {
  shop: Shop;
  reviews: Review[];
  checkins: Checkin[];
  relatedShops: Shop[];
  activeDeal?: Deal | null;
}

export interface ContributorOverviewResponse {
  campaigns: Campaign[];
  tasks: ContributorTask[];
  submissions: ShopSubmission[];
  pointsLedger: PointsLedgerEntry[];
  rewardLedger: RewardLedgerEntry[];
}

export interface AdminOverviewResponse {
  metrics: {
    totalShops: number;
    verifiedShops: number;
    pendingSubmissions: number;
    activeCampaigns: number;
    totalCheckins: number;
  };
  submissions: ShopSubmission[];
  campaigns: Campaign[];
  dataQualityIssues: Array<{
    id: string;
    shopSlug: string;
    shopName: string;
    severity: 'high' | 'medium' | 'low';
    issue: string;
    lastChecked: string;
  }>;
  pointsLedger: PointsLedgerEntry[];
  rewardLedger: RewardLedgerEntry[];
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

export const api = {
  getHealth: () => requestJson<HealthStatus>('/api/health'),

  getTaxonomy: () => requestJson<TaxonomyResponse>('/api/taxonomy'),

  getShops: (params?: {
    q?: string;
    category?: string;
    style?: string;
    area?: string;
    priceTier?: string;
  }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.category && params.category !== 'all') search.set('category', params.category);
    if (params?.style && params.style !== 'all') search.set('style', params.style);
    if (params?.area && params.area !== 'all') search.set('area', params.area);
    if (params?.priceTier && params.priceTier !== 'all') search.set('priceTier', params.priceTier);
    const qs = search.toString();
    return requestJson<{ shops: Shop[]; total: number }>(`/api/shops${qs ? `?${qs}` : ''}`);
  },

  getShopBySlug: (slug: string) =>
    requestJson<ShopDetailResponse>(`/api/shops/${encodeURIComponent(slug)}`),

  getRoutes: () => requestJson<{ routes: ShoppingRoute[] }>('/api/routes'),

  getCollections: () => requestJson<{ collections: Collection[] }>('/api/collections'),

  getDeals: () => requestJson<{ deals: Deal[] }>('/api/deals'),

  getCheckins: () => requestJson<{ checkins: Checkin[] }>('/api/checkins'),

  createCheckin: (
    input: Partial<CreateCheckinPostInput> & {
      shopSlug: string;
      method: 'gps' | 'community';
      note: string;
    },
    user: { id: string; displayName: string }
  ) =>
    requestJson<{ checkin: Checkin }>('/api/checkins', {
      method: 'POST',
      body: JSON.stringify({
        shopSlug: input.shopSlug,
        method: input.method,
        visibility: input.visibility ?? 'public',
        note: input.note,
        photoUrl: input.photoUrl,
        photoExifStripped: input.photoExifStripped,
        userId: user.id,
        userName: user.displayName,
      }),
    }),

  toggleCheckinLike: (checkinId: string, liked: boolean) =>
    requestJson<{ checkin: Checkin }>(`/api/checkins/${encodeURIComponent(checkinId)}/like`, {
      method: 'POST',
      body: JSON.stringify({ liked }),
    }),

  addCheckinComment: (
    checkinId: string,
    input: CheckinCommentInput,
    user: { displayName: string }
  ) =>
    requestJson<{ comment: CheckinComment; checkin: Checkin }>(
      `/api/checkins/${encodeURIComponent(checkinId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ ...input, userName: user.displayName }),
      }
    ),

  reportCheckin: (
    checkinId: string,
    input: CheckinReportInput,
    user: { displayName: string }
  ) =>
    requestJson<{
      report: { id: string; checkinId: string; reason: string; details: string; createdAt: string };
    }>(`/api/checkins/${encodeURIComponent(checkinId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ ...input, reportedBy: user.displayName }),
    }),

  createReview: (input: ReviewInput, user: { displayName: string }) =>
    requestJson<{ review: Review }>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({ ...input, userName: user.displayName }),
    }),

  submitShopReport: (input: ShopReportInput, user: { displayName: string }) =>
    requestJson<{
      report: { id: string; shopSlug: string; reason: string; details: string; createdAt: string };
    }>(`/api/shops/${encodeURIComponent(input.shopSlug)}/report`, {
      method: 'POST',
      body: JSON.stringify({ ...input, reportedBy: user.displayName }),
    }),

  submitShopEditSuggestion: (input: ShopEditSuggestionInput, user: { displayName: string }) =>
    requestJson<{
      editSuggestion: {
        id: string;
        shopSlug: string;
        field: string;
        proposedValue: string;
        note: string;
        createdAt: string;
      };
    }>(`/api/shops/${encodeURIComponent(input.shopSlug)}/suggest-edit`, {
      method: 'POST',
      body: JSON.stringify({ ...input, submittedBy: user.displayName }),
    }),

  getSubmissions: () => requestJson<{ submissions: ShopSubmission[] }>('/api/submissions'),

  createSubmission: (input: ShopSubmissionInput, user: { id: string; displayName: string }) =>
    requestJson<{ submission: ShopSubmission }>('/api/submissions', {
      method: 'POST',
      body: JSON.stringify({ ...input, submittedBy: user.id, submittedByName: user.displayName }),
    }),

  reviewSubmission: (
    submissionId: string,
    payload: {
      decision: 'approved' | 'rejected' | 'needs_changes';
      reviewNote: string;
      reviewerId: string;
      reviewerRole: string;
    }
  ) =>
    requestJson<{ submission: ShopSubmission }>(
      `/api/admin/submissions/${encodeURIComponent(submissionId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  geocode: (q: string) =>
    requestJson<{ results: GeocodeResult[] }>(`/api/geocode?q=${encodeURIComponent(q)}`),

  reverseGeocode: (lat: number, lng: number) =>
    requestJson<{ result: GeocodeResult }>(
      `/api/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
    ),

  getContributorOverview: () =>
    requestJson<ContributorOverviewResponse>('/api/contributor/overview'),

  getAdminOverview: () => requestJson<AdminOverviewResponse>('/api/admin/overview'),
};
