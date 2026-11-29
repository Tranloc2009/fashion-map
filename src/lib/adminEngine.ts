import { z } from 'zod';
import { validateHcmcCoordinates } from './mapEngine';
import type {
  Campaign,
  ContributorProfile,
  DataQualityCategory,
  DataQualityIssue,
  ModerationReport,
  RewardLedgerEntry,
  Shop,
  ShopSubmission,
  UserRoleName,
} from '../types/domain';

export const adminShopFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Shop name must be at least 2 characters.').max(120),
    tagline: z.string().trim().min(5, 'Tagline must be at least 5 characters.').max(160),
    description: z.string().trim().min(15, 'Description must be at least 15 characters.').max(1200),
    categorySlug: z.enum([
      'vintage',
      'thrift',
      'secondhand',
      'streetwear',
      'local-brand',
      'avant-garde',
    ]),
    areaSlug: z.string().trim().min(2, 'Select an area.'),
    district: z.string().trim().min(2, 'Enter a district.'),
    address: z.string().trim().min(6, 'Enter a full street address.').max(220),
    lat: z.coerce.number(),
    lng: z.coerce.number(),
    priceMinVnd: z.coerce.number().int().min(10_000, 'Minimum price must be at least 10,000 VND.'),
    priceMaxVnd: z.coerce.number().int().min(20_000, 'Maximum price must be at least 20,000 VND.'),
    instagramHandle: z.string().trim().max(60).optional().or(z.literal('')),
    isVerified: z.boolean().default(false),
  })
  .refine((data) => data.priceMaxVnd >= data.priceMinVnd, {
    path: ['priceMaxVnd'],
    message: 'Maximum price must be greater than or equal to minimum price.',
  })
  .refine((data) => validateHcmcCoordinates(data.lat, data.lng), {
    path: ['lat'],
    message: 'Coordinates must fall within Ho Chi Minh City bounds.',
  });

export type AdminShopFormInput = z.infer<typeof adminShopFormSchema>;

export const adminCampaignFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Campaign code must be at least 3 characters.')
      .max(24)
      .regex(/^[A-Z0-9-]+$/, 'Use uppercase letters, numbers, and hyphens (e.g. HCMC-D3-Q1).'),
    title: z.string().trim().min(5, 'Campaign title must be at least 5 characters.').max(120),
    district: z.string().trim().min(2, 'Enter target district(s).').max(80),
    description: z.string().trim().min(15, 'Description must be at least 15 characters.').max(600),
    pointsPerApprovedTask: z.coerce.number().int().min(5).max(500),
    rewardVndPerApprovedTask: z.coerce.number().int().min(0).max(500_000),
    budgetCapVnd: z.coerce.number().int().min(50_000, 'Budget cap must be at least 50,000 VND.'),
    targetSubmissions: z.coerce.number().int().min(5).max(1000),
    startsAt: z.string().trim().min(8, 'Start date is required.'),
    endsAt: z.string().trim().min(8, 'End date is required.'),
  })
  .refine((data) => data.endsAt >= data.startsAt, {
    path: ['endsAt'],
    message: 'End date must be on or after start date.',
  });

export type AdminCampaignFormInput = z.infer<typeof adminCampaignFormSchema>;

export const adminInvitationCreateSchema = z.object({
  token: z
    .string()
    .trim()
    .min(6, 'Token must be at least 6 characters.')
    .max(32)
    .regex(/^[A-Z0-9-]+$/, 'Use uppercase letters, numbers, and hyphens.'),
  districtFocus: z.string().trim().min(2, 'Specify district focus.').max(80),
  campaignTitle: z.string().trim().min(3, 'Specify target campaign.').max(120),
  expiresAt: z.string().trim().min(8, 'Select an expiration date.'),
  maxUses: z.coerce.number().int().min(1, 'Usage limit must be at least 1.').max(200),
  note: z.string().trim().max(240).optional().or(z.literal('')),
});

export type AdminInvitationCreateInput = z.infer<typeof adminInvitationCreateSchema>;

export const adminFinancialActionSchema = z.object({
  action: z.enum([
    'approve',
    'mark_payable',
    'reject',
    'open_dispute',
    'resolve_dispute_approve',
    'resolve_dispute_reject',
    'simulate_payout',
  ]),
  confirmed: z.literal(true, {
    error: 'Explicit administrator confirmation is required before executing financial actions.',
  }),
  reason: z
    .string()
    .trim()
    .min(10, 'Provide an audit reason (at least 10 characters) for this financial action.')
    .max(400),
});

export type AdminFinancialActionInput = z.infer<typeof adminFinancialActionSchema>;

export interface CampaignBudgetStatus {
  utilizationPct: number;
  remainingVnd: number;
  level: 'healthy' | 'warning' | 'critical' | 'exceeded';
  warningMessage: string | null;
}

export function computeCampaignBudgetStatus(campaign: Campaign): CampaignBudgetStatus {
  const cap = Math.max(1, campaign.budgetCapVnd);
  const rawPct = Math.round((campaign.committedVnd / cap) * 100);
  const remainingVnd = Math.max(0, campaign.budgetCapVnd - campaign.committedVnd);

  if (campaign.committedVnd >= campaign.budgetCapVnd) {
    return {
      utilizationPct: rawPct,
      remainingVnd: 0,
      level: 'exceeded',
      warningMessage:
        'Budget cap reached (100%+ DEMO). Pause or increase cap before approving additional paid tasks.',
    };
  }
  if (rawPct >= 90) {
    return {
      utilizationPct: rawPct,
      remainingVnd,
      level: 'critical',
      warningMessage: `Critical budget warning: ${rawPct}% of DEMO cap committed. Only ${remainingVnd.toLocaleString('en-US')} VND remaining.`,
    };
  }
  if (rawPct >= 75) {
    return {
      utilizationPct: rawPct,
      remainingVnd,
      level: 'warning',
      warningMessage: `Budget notice: ${rawPct}% of DEMO cap committed. Review remaining task slots.`,
    };
  }
  return {
    utilizationPct: rawPct,
    remainingVnd,
    level: 'healthy',
    warningMessage: null,
  };
}

export const ALL_DATA_QUALITY_CATEGORIES: DataQualityCategory[] = [
  'duplicate_shops',
  'missing_information',
  'stale_hours',
  'stale_prices',
  'invalid_coordinates',
  'missing_photos',
];

export function getDataQualityCategoryMeta(category: DataQualityCategory): {
  label: string;
  description: string;
} {
  switch (category) {
    case 'duplicate_shops':
      return {
        label: 'Duplicate Shops',
        description: 'Listings sharing near-identical storefront names, handles, or alley addresses.',
      };
    case 'missing_information':
      return {
        label: 'Missing Information',
        description: 'Missing entrance cues, floor directions, social handles, or descriptions.',
      };
    case 'stale_hours':
      return {
        label: 'Stale Hours',
        description: 'Opening hours not verified within the last 30 days.',
      };
    case 'stale_prices':
      return {
        label: 'Stale Prices',
        description: 'Price observations older than 30 days or missing garment category ranges.',
      };
    case 'invalid_coordinates':
      return {
        label: 'Invalid Coordinates',
        description: 'Map pins outside expected district bounds or lacking storefront GPS check.',
      };
    case 'missing_photos':
      return {
        label: 'Missing Photos',
        description: 'Shops missing daylight exterior signage or interior rack photography.',
      };
  }
}

export function buildDataQualityAudit(
  shops: Shop[],
  curatedIssues: DataQualityIssue[]
): DataQualityIssue[] {
  const result: DataQualityIssue[] = [...curatedIssues];
  const seenKeys = new Set(result.map((i) => `${i.category}:${i.shopSlug}`));

  for (const shop of shops) {
    if (!validateHcmcCoordinates(shop.lat, shop.lng)) {
      const key = `invalid_coordinates:${shop.slug}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        result.unshift({
          id: `dq-coord-${shop.id}`,
          category: 'invalid_coordinates',
          shopSlug: shop.slug,
          shopName: shop.name,
          severity: 'high',
          issue: `Pin coordinates (${shop.lat.toFixed(4)}, ${shop.lng.toFixed(4)}) fall outside Ho Chi Minh City bounds.`,
          detailHref: `/shop/${shop.slug}`,
          adminEditHref: `/admin/shops?edit=${encodeURIComponent(shop.slug)}`,
          lastChecked: new Date().toISOString().slice(0, 10),
        });
      }
    }

    if (!shop.photos || shop.photos.length === 0) {
      const key = `missing_photos:${shop.slug}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        result.push({
          id: `dq-photo-${shop.id}`,
          category: 'missing_photos',
          shopSlug: shop.slug,
          shopName: shop.name,
          severity: 'medium',
          issue: 'No verified storefront or interior photos attached to this listing.',
          detailHref: `/shop/${shop.slug}`,
          adminEditHref: `/admin/shops?edit=${encodeURIComponent(shop.slug)}`,
          lastChecked: new Date().toISOString().slice(0, 10),
        });
      }
    }
  }

  return result;
}

export interface AdminDashboardMetrics {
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
}

export function computeAdminDashboardMetrics(params: {
  shops: Shop[];
  submissions: ShopSubmission[];
  campaigns: Campaign[];
  contributors: ContributorProfile[];
  checkinsCount: number;
  reports: ModerationReport[];
}): AdminDashboardMetrics {
  const activeShops = params.shops.filter((s) => s.status !== 'archived');
  const rewardBudgetCommittedVnd = params.campaigns.reduce((acc, c) => acc + c.committedVnd, 0);
  const rewardBudgetCapVnd = params.campaigns.reduce((acc, c) => acc + c.budgetCapVnd, 0);

  return {
    totalShops: activeShops.length,
    verifiedShops: activeShops.filter((s) => s.isVerified).length,
    pendingSubmissions: params.submissions.filter(
      (s) => s.status === 'pending' || s.status === 'in_review'
    ).length,
    activeCampaigns: params.campaigns.filter((c) => c.status === 'active').length,
    contributorsCount: params.contributors.filter((c) => c.standing === 'active').length,
    totalCheckins: params.checkinsCount,
    openReportsCount: params.reports.filter((r) => r.status === 'open').length,
    rewardBudgetCommittedVnd,
    rewardBudgetCapVnd,
    isDemoMetrics: true,
  };
}

export function canPerformAdminMutation(role: UserRoleName, demoAllowed: boolean): boolean {
  if (!demoAllowed) return false;
  return role === 'admin' || role === 'moderator';
}

export function filterAdminShops(
  shops: Shop[],
  filters: { query: string; category: string; status: string; verification: string }
): Shop[] {
  const q = filters.query.trim().toLowerCase();
  return shops.filter((shop) => {
    if (filters.category !== 'all' && shop.categorySlug !== filters.category) return false;
    if (filters.status !== 'all' && shop.status !== filters.status) return false;
    if (filters.verification === 'verified' && !shop.isVerified) return false;
    if (filters.verification === 'unverified' && shop.isVerified) return false;
    if (q) {
      const hay = `${shop.name} ${shop.district} ${shop.address} ${shop.categoryName} ${shop.slug}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeRewardQueueSummary(rewardLedger: RewardLedgerEntry[]) {
  return {
    approvalQueue: rewardLedger.filter((r) => r.status === 'pending' || r.status === 'approved'),
    disputes: rewardLedger.filter((r) => r.status === 'disputed'),
    payableQueue: rewardLedger.filter((r) => r.status === 'payable'),
    paidCount: rewardLedger.filter((r) => r.status === 'paid').length,
  };
}
