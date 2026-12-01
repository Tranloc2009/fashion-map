import type {
  AdminUserRecord,
  Area,
  Campaign,
  Category,
  Checkin,
  CheckinComment,
  Collection,
  ContributorApplication,
  ContributorInvitation,
  ContributorProfile,
  ContributorTask,
  DataQualityIssue,
  Deal,
  DemoPayoutBatch,
  FinancialAuditEntry,
  GeocodeResult,
  ModerationReport,
  OwnerActivityItem,
  OwnerDeal,
  OwnerShopAnalytics,
  PointsLedgerEntry,
  Review,
  RewardLedgerEntry,
  Shop,
  ShopClaimRecord,
  ShopSubmission,
  ShoppingRoute,
  StyleTag,
} from '../types/domain';
import type {
  AdminCampaignFormInput,
  AdminFinancialActionInput,
  AdminInvitationCreateInput,
  AdminShopFormInput,
} from '../lib/adminEngine';
import type {
  OwnerClaimInput,
  OwnerDealInput,
  OwnerProfileUpdateInput,
} from '../lib/businessEngine';
import type {
  CheckinCommentInput,
  CheckinReportInput,
  CreateCheckinPostInput,
} from '../lib/checkinEngine';
import type {
  ContributorApplicationInput,
  InvitationEvaluation,
  InvitationRegistrationInput,
} from '../lib/contributorEngine';
import type {
  ReviewInput,
  ShopEditSuggestionInput,
  ShopReportInput,
  ShopSubmissionInput,
} from '../lib/validators';
import { getSupabaseAccessToken } from '../lib/supabase';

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
  applicationsCount?: number;
}

export interface AdminOverviewResponse {
  metrics: {
    totalShops: number;
    verifiedShops: number;
    pendingSubmissions: number;
    activeCampaigns: number;
    contributorsCount: number;
    totalCheckins: number;
    openReportsCount: number;
    rewardBudgetCommittedVnd: number;
    rewardBudgetCapVnd: number;
    isDemoMetrics: true;
  };
  shops: Shop[];
  users: AdminUserRecord[];
  contributors: ContributorProfile[];
  applications: ContributorApplication[];
  invitations: ContributorInvitation[];
  campaigns: Campaign[];
  tasks: ContributorTask[];
  submissions: ShopSubmission[];
  checkins: Array<Checkin & { isHidden?: boolean }>;
  reviews: Array<Review & { isHidden?: boolean }>;
  reports: ModerationReport[];
  dataQualityIssues: DataQualityIssue[];
  pointsLedger: PointsLedgerEntry[];
  rewardLedger: RewardLedgerEntry[];
  payoutBatches: DemoPayoutBatch[];
  financialAuditLog: FinancialAuditEntry[];
}

export interface BusinessOverviewResponse {
  managedShops: Shop[];
  allShops: Shop[];
  claims: ShopClaimRecord[];
  deals: OwnerDeal[];
  checkins: Checkin[];
  reviews: Review[];
  recentActivity: OwnerActivityItem[];
  analytics: {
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
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const accessToken = await getSupabaseAccessToken().catch(() => null);
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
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
    limit?: number;
    offset?: number;
  }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.category && params.category !== 'all') search.set('category', params.category);
    if (params?.style && params.style !== 'all') search.set('style', params.style);
    if (params?.area && params.area !== 'all') search.set('area', params.area);
    if (params?.priceTier && params.priceTier !== 'all') search.set('priceTier', params.priceTier);
    if (params?.limit !== undefined) search.set('limit', String(params.limit));
    if (params?.offset !== undefined) search.set('offset', String(params.offset));
    const qs = search.toString();
    return requestJson<{
      shops: Shop[];
      total: number;
      limit?: number;
      offset?: number;
      hasMore?: boolean;
    }>(`/api/shops${qs ? `?${qs}` : ''}`);
  },

  getShopBySlug: (slug: string) =>
    requestJson<ShopDetailResponse>(`/api/shops/${encodeURIComponent(slug)}`),

  getRoutes: () => requestJson<{ routes: ShoppingRoute[] }>('/api/routes'),

  getCollections: () => requestJson<{ collections: Collection[] }>('/api/collections'),

  getSavedShops: () => requestJson<{ savedShopSlugs: string[] }>('/api/me/saved-shops'),

  setSavedShop: (slug: string, saved: boolean) =>
    requestJson<{ savedShopSlugs: string[]; saved: boolean }>(
      `/api/shops/${encodeURIComponent(slug)}/save`,
      { method: 'POST', body: JSON.stringify({ saved }) }
    ),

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

  submitContributorApplication: (input: ContributorApplicationInput) =>
    requestJson<{ application: ContributorApplication }>('/api/contributors/applications', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getInvitationByToken: (token: string) =>
    requestJson<{
      invitation: ContributorInvitation | null;
      evaluation: InvitationEvaluation;
    }>(`/api/contributors/invitations/${encodeURIComponent(token.trim())}`),

  registerWithInvitation: (token: string, input: InvitationRegistrationInput) =>
    requestJson<{
      registered: {
        displayName: string;
        username: string;
        email: string;
        campaignTitle: string;
        districtFocus: string;
        isDemoOnboarding: boolean;
      };
      invitation: ContributorInvitation;
      evaluation: InvitationEvaluation;
    }>(`/api/contributors/invitations/${encodeURIComponent(token.trim())}/register`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  performContributorTaskAction: (
    taskId: string,
    payload:
      | { action: 'accept' | 'start' | 'edit' }
      | { action: 'submit'; evidenceNote: string; evidencePhotos: string[] }
  ) =>
    requestJson<{ task: ContributorTask; rewardLedger?: RewardLedgerEntry[] }>(
      `/api/contributor/tasks/${encodeURIComponent(taskId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getAdminOverview: () => requestJson<AdminOverviewResponse>('/api/admin/overview'),

  adminCreateShop: (payload: AdminShopFormInput & { actorRole: string }) =>
    requestJson<{ shop: Shop }>('/api/admin/shops', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateShop: (slug: string, payload: AdminShopFormInput & { actorRole: string }) =>
    requestJson<{ shop: Shop }>(`/api/admin/shops/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminSetShopStatus: (slug: string, status: 'published' | 'archived', actorRole: string) =>
    requestJson<{ shop: Shop }>(`/api/admin/shops/${encodeURIComponent(slug)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, actorRole }),
    }),

  adminContributorAction: (
    contributorId: string,
    payload: {
      action: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'assign_campaign';
      campaignId?: string;
      actorRole: string;
    }
  ) =>
    requestJson<{ contributor: ContributorProfile }>(
      `/api/admin/contributors/${encodeURIComponent(contributorId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  adminDecideApplication: (id: string, decision: 'approve' | 'reject', actorRole: string) =>
    requestJson<{
      decision: string;
      application: ContributorApplication;
      contributor: ContributorProfile | null;
    }>(`/api/admin/applications/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, actorRole }),
    }),

  adminCreateInvitation: (
    payload: AdminInvitationCreateInput & { actorRole: string; actorName: string }
  ) =>
    requestJson<{ invitation: ContributorInvitation }>('/api/admin/invitations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateInvitation: (
    token: string,
    payload: { expiresAt?: string; maxUses?: number; actorRole: string }
  ) =>
    requestJson<{ invitation: ContributorInvitation }>(
      `/api/admin/invitations/${encodeURIComponent(token)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  adminRevokeInvitation: (token: string, actorRole: string) =>
    requestJson<{ invitation: ContributorInvitation }>(
      `/api/admin/invitations/${encodeURIComponent(token)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify({ actorRole }),
      }
    ),

  adminCreateCampaign: (payload: AdminCampaignFormInput & { actorRole: string }) =>
    requestJson<{ campaign: Campaign }>('/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateCampaign: (id: string, payload: AdminCampaignFormInput & { actorRole: string }) =>
    requestJson<{ campaign: Campaign }>(`/api/admin/campaigns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminSetCampaignStatus: (id: string, action: 'pause' | 'resume' | 'close', actorRole: string) =>
    requestJson<{ campaign: Campaign }>(`/api/admin/campaigns/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ action, actorRole }),
    }),

  adminAssignCampaignContributors: (id: string, contributorIds: string[], actorRole: string) =>
    requestJson<{ campaign: Campaign; contributors: ContributorProfile[] }>(
      `/api/admin/campaigns/${encodeURIComponent(id)}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ contributorIds, actorRole }),
      }
    ),

  adminCreateTask: (payload: {
    campaignId: string;
    title: string;
    assignedArea: string;
    description: string;
    taskType: ContributorTask['taskType'];
    dueDate: string;
    actorRole: string;
  }) =>
    requestJson<{ task: ContributorTask }>('/api/admin/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateReport: (
    id: string,
    payload: { status: 'resolved' | 'dismissed' | 'open'; resolutionNote: string; actorRole: string }
  ) =>
    requestJson<{ report: ModerationReport }>(
      `/api/admin/reports/${encodeURIComponent(id)}/action`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  adminToggleContentHidden: (
    targetType: 'checkin' | 'review',
    id: string,
    hide: boolean,
    actorRole: string
  ) =>
    requestJson<{ id: string; isHidden: boolean }>('/api/admin/moderation/toggle', {
      method: 'POST',
      body: JSON.stringify({ targetType, id, hide, actorRole }),
    }),

  adminRewardAction: (
    entryId: string,
    payload: AdminFinancialActionInput & { actorRole: string; actorName: string }
  ) =>
    requestJson<{ entry: RewardLedgerEntry; auditRecord: FinancialAuditEntry }>(
      `/api/admin/rewards/${encodeURIComponent(entryId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  adminSimulatePayoutBatch: (payload: {
    entryIds: string[];
    confirmed: true;
    reason: string;
    actorRole: string;
    actorName: string;
  }) =>
    requestJson<{
      batch: DemoPayoutBatch;
      auditRecord: FinancialAuditEntry;
      rewardLedger: RewardLedgerEntry[];
    }>('/api/admin/payouts/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBusinessOverview: () => requestJson<BusinessOverviewResponse>('/api/business/overview'),

  businessCreateClaim: (payload: Partial<OwnerClaimInput> & { shopSlug: string; saveAsDraft?: boolean }) =>
    requestJson<{ claim: ShopClaimRecord }>('/api/business/claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  businessUpdateClaim: (
    claimId: string,
    payload: Partial<OwnerClaimInput> & { saveAsDraft?: boolean }
  ) =>
    requestJson<{ claim: ShopClaimRecord }>(`/api/business/claims/${encodeURIComponent(claimId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  businessUpdateProfile: (
    slug: string,
    payload: OwnerProfileUpdateInput & { actorRole: string; actorName: string }
  ) =>
    requestJson<{ shop: Shop }>(`/api/business/shops/${encodeURIComponent(slug)}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  businessCreateDeal: (
    payload: OwnerDealInput & { publishNow?: boolean; actorRole: string }
  ) =>
    requestJson<{ deal: OwnerDeal }>('/api/business/deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  businessUpdateDeal: (
    dealId: string,
    payload: OwnerDealInput & { actorRole: string }
  ) =>
    requestJson<{ deal: OwnerDeal }>(`/api/business/deals/${encodeURIComponent(dealId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  businessSetDealStatus: (
    dealId: string,
    action: 'publish_demo' | 'pause' | 'expire' | 'draft',
    actorRole: string
  ) =>
    requestJson<{ deal: OwnerDeal }>(
      `/api/business/deals/${encodeURIComponent(dealId)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ action, actorRole }),
      }
    ),
};
