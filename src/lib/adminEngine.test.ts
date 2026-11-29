import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DATA_QUALITY_CATEGORIES,
  adminCampaignFormSchema,
  adminFinancialActionSchema,
  adminInvitationCreateSchema,
  adminShopFormSchema,
  buildDataQualityAudit,
  computeAdminDashboardMetrics,
  computeCampaignBudgetStatus,
  filterAdminShops,
  getDataQualityCategoryMeta,
} from './adminEngine';
import type { Campaign, ContributorProfile, DataQualityIssue, ModerationReport, Shop } from '../types/domain';

const SAMPLE_SHOP: Shop = {
  id: 'shop-1',
  slug: 'khu-14-vintage-archive',
  name: 'Khu 14 Vintage Archive',
  tagline: 'Upstairs Japanese denim archive',
  description: 'Curated vintage denim and workwear room on the second floor.',
  categorySlug: 'vintage',
  categoryName: 'Vintage',
  styleSlugs: ['japanese-vintage'],
  areaSlug: 'district-1',
  district: 'District 1',
  city: 'Ho Chi Minh City',
  address: '14 Ton That Dam, District 1',
  lat: 10.7708,
  lng: 106.7034,
  priceTier: 'mid',
  priceMinVnd: 380_000,
  priceMaxVnd: 2_400_000,
  isVerified: true,
  isClaimed: false,
  status: 'published',
  ratingAvg: 4.9,
  reviewCount: 12,
  checkinCount: 18,
  saveCount: 34,
  photos: [{ id: 'p1', url: '/img.jpg', alt: 'Store', isPrimary: true }],
  openingHours: [],
  priceObservations: [],
  createdAt: '2026-10-01',
  updatedAt: '2026-11-20',
};

test('adminShopFormSchema validates HCMC coordinates and price range ordering', () => {
  const valid = adminShopFormSchema.safeParse({
    name: 'Hem 42 Denim Room',
    tagline: 'Curated vintage jackets in District 1',
    description: 'Second-floor vintage studio focusing on selvedge denim and military jackets.',
    categorySlug: 'vintage',
    areaSlug: 'district-1',
    district: 'District 1',
    address: '42/4 Nguyen Hue, District 1',
    lat: 10.7745,
    lng: 106.7031,
    priceMinVnd: 250_000,
    priceMaxVnd: 1_200_000,
    isVerified: true,
  });
  assert.equal(valid.success, true);

  const badCoords = adminShopFormSchema.safeParse({
    name: 'Out of Bounds Shop',
    tagline: 'Test shop outside HCMC',
    description: 'Testing coordinates outside Ho Chi Minh City bounding box.',
    categorySlug: 'thrift',
    areaSlug: 'district-1',
    district: 'District 1',
    address: '100 Main St',
    lat: 21.0285,
    lng: 105.8542,
    priceMinVnd: 100_000,
    priceMaxVnd: 300_000,
  });
  assert.equal(badCoords.success, false);
});

test('computeCampaignBudgetStatus flags healthy, warning (>=75%), critical (>=90%), and exceeded (>=100%)', () => {
  const base: Campaign = {
    id: 'c1',
    code: 'HCMC-D1',
    title: 'D1 Audit',
    district: 'District 1',
    description: 'Desc',
    status: 'active',
    pointsPerApprovedTask: 40,
    rewardVndPerApprovedTask: 50_000,
    budgetCapVnd: 1_000_000,
    committedVnd: 500_000,
    targetSubmissions: 20,
    approvedSubmissions: 10,
    startsAt: '2026-11-01',
    endsAt: '2026-12-31',
  };

  assert.equal(computeCampaignBudgetStatus(base).level, 'healthy');
  assert.equal(computeCampaignBudgetStatus({ ...base, committedVnd: 780_000 }).level, 'warning');
  assert.equal(computeCampaignBudgetStatus({ ...base, committedVnd: 920_000 }).level, 'critical');
  assert.equal(computeCampaignBudgetStatus({ ...base, committedVnd: 1_050_000 }).level, 'exceeded');
});

test('adminFinancialActionSchema strictly requires explicit confirmation and audit reason', () => {
  const missingConfirm = adminFinancialActionSchema.safeParse({
    action: 'simulate_payout',
    confirmed: false,
    reason: 'Monthly Saigon campaign settlement demo run.',
  });
  assert.equal(missingConfirm.success, false);

  const shortReason = adminFinancialActionSchema.safeParse({
    action: 'approve',
    confirmed: true,
    reason: 'ok',
  });
  assert.equal(shortReason.success, false);

  const valid = adminFinancialActionSchema.safeParse({
    action: 'simulate_payout',
    confirmed: true,
    reason: 'DEMO monthly batch verification for District 1 approved tasks.',
  });
  assert.equal(valid.success, true);
});

test('adminCampaignFormSchema and adminInvitationCreateSchema validate codes and date ranges', () => {
  const goodCamp = adminCampaignFormSchema.safeParse({
    code: 'HCMC-D3-DEC',
    title: 'District 3 Vintage Alley Audit',
    district: 'District 3',
    description: 'Verify opening hours and rack pricing across Vo Van Tan and Le Van Sy.',
    pointsPerApprovedTask: 45,
    rewardVndPerApprovedTask: 55_000,
    budgetCapVnd: 2_500_000,
    targetSubmissions: 40,
    startsAt: '2026-12-01',
    endsAt: '2027-01-15',
  });
  assert.equal(goodCamp.success, true);

  const goodInvite = adminInvitationCreateSchema.safeParse({
    token: 'SAIGON-D3-2026',
    districtFocus: 'District 3',
    campaignTitle: 'District 3 Vintage Alley Audit',
    expiresAt: '2027-01-31',
    maxUses: 8,
    note: 'Invite wave 2',
  });
  assert.equal(goodInvite.success, true);
});

test('all 6 Data Quality categories have metadata and buildDataQualityAudit ensures detail links', () => {
  assert.equal(ALL_DATA_QUALITY_CATEGORIES.length, 6);
  for (const cat of ALL_DATA_QUALITY_CATEGORIES) {
    assert.ok(getDataQualityCategoryMeta(cat).label.length > 0);
  }

  const curated: DataQualityIssue[] = [
    {
      id: 'dq-1',
      category: 'stale_hours',
      shopSlug: SAMPLE_SHOP.slug,
      shopName: SAMPLE_SHOP.name,
      severity: 'medium',
      issue: 'Hours older than 30 days',
      detailHref: `/shop/${SAMPLE_SHOP.slug}`,
      adminEditHref: `/admin/shops?edit=${SAMPLE_SHOP.slug}`,
      lastChecked: '2026-11-28',
    },
  ];
  const brokenPhotoShop: Shop = { ...SAMPLE_SHOP, id: 's2', slug: 'no-photo-shop', photos: [] };
  const audit = buildDataQualityAudit([SAMPLE_SHOP, brokenPhotoShop], curated);
  assert.ok(audit.some((i) => i.category === 'missing_photos' && i.shopSlug === 'no-photo-shop'));
  for (const issue of audit) {
    assert.ok(issue.detailHref.startsWith('/shop/'));
    assert.ok(issue.adminEditHref.startsWith('/admin/shops'));
  }
});

test('computeAdminDashboardMetrics and filterAdminShops compute accurate demo counts', () => {
  const archivedShop: Shop = { ...SAMPLE_SHOP, id: 's-arch', slug: 'archived', status: 'archived' };
  const contributors: ContributorProfile[] = [
    {
      id: 'c1',
      displayName: 'Minh Khanh',
      handle: 'minhkhanh',
      email: 'm@localfit.vn',
      districts: ['District 1'],
      standing: 'active',
      assignedCampaignIds: ['camp-01'],
      completedTasks: 4,
      approvedSubmissions: 3,
      accuracyRatePct: 96,
      pointsBalance: 175,
      monetaryActiveVnd: 165_000,
      joinedAt: '2026-06-02',
    },
  ];
  const reports: ModerationReport[] = [
    {
      id: 'r1',
      targetType: 'shop',
      targetId: 'khu-14',
      targetLabel: 'Khu 14',
      shopSlug: 'khu-14-vintage-archive',
      reason: 'Wrong hours',
      details: 'Closes at 21:00',
      reportedBy: 'Linh',
      status: 'open',
      createdAt: '2026-11-28',
    },
  ];

  const metrics = computeAdminDashboardMetrics({
    shops: [SAMPLE_SHOP, archivedShop],
    submissions: [],
    campaigns: [],
    contributors,
    checkinsCount: 4,
    reports,
  });
  assert.equal(metrics.totalShops, 1);
  assert.equal(metrics.verifiedShops, 1);
  assert.equal(metrics.contributorsCount, 1);
  assert.equal(metrics.openReportsCount, 1);
  assert.equal(metrics.isDemoMetrics, true);

  assert.equal(
    filterAdminShops([SAMPLE_SHOP, archivedShop], {
      query: 'khu 14',
      category: 'vintage',
      status: 'published',
      verification: 'verified',
    }).length,
    1
  );
});
