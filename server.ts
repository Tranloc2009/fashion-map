import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createScoutInbox } from './server/scoutInbox';
import {
  RepositoryError,
  createCoreRepository,
  paginate,
  parsePagination,
} from './server/repositories';
import { FixedWindowRateLimiter, createRateLimitMiddleware } from './server/rateLimit';
import {
  getSafePublicConfig,
  getServerEnv,
  isServerExternalIntegrationsEnabled,
} from './server/env';
import {
  authenticateOptional,
  authorizeRequest,
  canManageClaimedShop,
  hasAnyRole,
  type AuthPrincipal,
} from './server/auth';
import {
  HCMC_AREAS,
  HCMC_CAMPAIGNS,
  HCMC_CATEGORIES,
  HCMC_CHECKINS,
  HCMC_COLLECTIONS,
  HCMC_DEALS,
  HCMC_LOCAL_GEOCODE_PLACES,
  HCMC_REVIEWS,
  HCMC_ROUTES,
  HCMC_SHOPS,
  HCMC_STYLES,
  HCMC_TASKS,
  INITIAL_INVITATIONS,
  INITIAL_POINTS_LEDGER,
  INITIAL_REWARD_LEDGER,
  INITIAL_SUBMISSIONS,
} from './server/data/hcmcSeed';
import {
  INITIAL_ADMIN_USERS,
  INITIAL_APPLICATIONS,
  INITIAL_CONTRIBUTORS,
  INITIAL_DATA_QUALITY_ISSUES,
  INITIAL_FINANCIAL_AUDIT_LOG,
  INITIAL_MODERATION_REPORTS,
  INITIAL_PAYOUT_BATCHES,
} from './server/data/adminSeed';
import {
  INITIAL_OWNER_ACTIVITY,
  INITIAL_OWNER_DEALS,
  INITIAL_SHOP_CLAIMS,
} from './server/data/businessSeed';
import {
  adminCampaignFormSchema,
  adminFinancialActionSchema,
  adminInvitationCreateSchema,
  adminShopFormSchema,
  buildDataQualityAudit,
  computeAdminDashboardMetrics,
} from './src/lib/adminEngine';
import {
  computeOwnerAnalytics,
  isDealVisiblePublicly,
  ownerClaimSchema,
  ownerDealSchema,
  ownerProfileUpdateSchema,
} from './src/lib/businessEngine';
import { filterShops, haversineDistanceKm } from './src/lib/mapEngine';
import { matchesVietnameseQuery, type PriceFilterValue } from './src/lib/searchEngine';
import { selectSimilarShops } from './src/lib/shopDetailEngine';
import {
  checkinCommentSchema,
  checkinReportSchema,
  createCheckinPostSchema,
  sanitizePublicCheckin,
} from './src/lib/checkinEngine';
import {
  contributorApplicationSchema,
  evaluateInvitationToken,
  invitationRegistrationSchema,
  taskEvidenceSchema,
} from './src/lib/contributorEngine';
import {
  canReviewSubmission,
  reviewSchema,
  shopEditSuggestionSchema,
  shopReportSchema,
  shopSubmissionSchema,
} from './src/lib/validators';
import type {
  AdminUserRecord,
  Campaign,
  Checkin,
  CheckinComment,
  ContributorApplication,
  ContributorInvitation,
  ContributorProfile,
  ContributorTask,
  Deal,
  DemoPayoutBatch,
  FinancialAuditEntry,
  GeocodeResult,
  ModerationReport,
  OwnerActivityItem,
  OwnerDeal,
  PointsLedgerEntry,
  Review,
  RewardLedgerEntry,
  Shop,
  ShopCategorySlug,
  ShopClaimRecord,
  ShopSubmission,
  UserRoleName,
} from './src/types/domain';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface CreateAppOptions {
  rawEnv?: NodeJS.ProcessEnv;
  disableVite?: boolean;
}

export async function createApp(options: CreateAppOptions = {}) {
  const rawEnv = options.rawEnv ?? process.env;
  const env = getServerEnv(rawEnv);
  const app = express();

  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production' || rawEnv.LOCALFIT_SCOUT_MODE === 'production') {
    app.set('trust proxy', rawEnv.LOCALFIT_SCOUT_TRUST_PROXY?.trim() || 1);
  }
  app.use(express.json({ limit: '6mb' }));

  // In-memory runtime stores for UI/UX preview while external Supabase is paused
  const shopsStore: Shop[] = HCMC_SHOPS.map((s) => ({
    ...s,
    photos: [...s.photos],
    openingHours: [...s.openingHours],
    priceObservations: [...s.priceObservations],
    styleSlugs: [...s.styleSlugs],
  }));
  const coreRepository = createCoreRepository(env);

  // Abuse controls: per-instance fixed-window limits (distributed limiting
  // is a follow-up for multi-instance production). Limits are configurable
  // via RATE_LIMIT_* env vars; see server/rateLimit.ts.
  const rateLimitEnabled = env.RATE_LIMIT_ENABLED !== 'false';
  const writeLimiter = new FixedWindowRateLimiter({
    limit: env.RATE_LIMIT_WRITE_MAX,
    windowMs: env.RATE_LIMIT_WINDOW_MS,
  });
  const strictLimiter = new FixedWindowRateLimiter({
    limit: env.RATE_LIMIT_STRICT_MAX,
    windowMs: env.RATE_LIMIT_WINDOW_MS,
  });
  const writeLimit = createRateLimitMiddleware({
    bucket: 'write',
    limiter: writeLimiter,
    enabled: rateLimitEnabled,
  });
  const engagementLimit = createRateLimitMiddleware({
    bucket: 'engagement',
    limiter: writeLimiter,
    enabled: rateLimitEnabled,
  });
  const strictLimit = createRateLimitMiddleware({
    bucket: 'strict',
    limiter: strictLimiter,
    enabled: rateLimitEnabled,
  });

  // In-memory engagement state (used only when Supabase is not configured).
  // likedCheckinsByUser enforces one like per user per check-in.
  const likedCheckinsByUser = new Map<string, Set<string>>();
  const savedShopsByUser = new Map<string, Set<string>>();
  const scoutInbox = createScoutInbox(shopsStore, rawEnv);
  if (scoutInbox) {
    app.use('/api/scout', scoutInbox.router);
  } else {
    app.get('/api/scout/status', (_req, res) => {
      res.json({
        enabled: false,
        mode: 'disabled',
        requireHttps: false,
        trustedEndpointsConfigured: false,
        trustedMediaHostsConfigured: false,
        localKeyAllowed: false,
        staffSetupRequired: false,
        connectionStatus: 'offline_catalog_ready',
        lastScoutHeartbeatAt: null,
        lastSyncAt: null,
        counts: { pending: 0, published: 0, rejected: 0, retryQueued: 0 },
      });
    });
    app.all('/api/scout/*', (_req, res) => {
      res.status(503).json({
        error: 'Scout synchronization is not configured on this LOCALFIT instance.',
      });
    });
  }
  const campaignsStore: Campaign[] = [
    ...HCMC_CAMPAIGNS.map((c) => ({ ...c })),
    {
      id: 'camp-03',
      code: 'HCMC-D3-VINTAGE',
      title: 'District 3 Vintage & Alleyway Denim Sprint',
      district: 'District 3',
      description:
        'Audit Vo Van Tan and Le Van Sy vintage boutiques nearing Q4 budget cap for winter rack updates.',
      status: 'active',
      pointsPerApprovedTask: 45,
      rewardVndPerApprovedTask: 55_000,
      budgetCapVnd: 1_500_000,
      committedVnd: 1_265_000, // 84% -> triggers Budget Warning cleanly!
      targetSubmissions: 25,
      approvedSubmissions: 23,
      startsAt: '2026-10-15',
      endsAt: '2026-12-20',
    },
  ];
  const submissionsStore: ShopSubmission[] = [...INITIAL_SUBMISSIONS];
  const checkinsStore: Checkin[] = HCMC_CHECKINS.map((c) =>
    sanitizePublicCheckin(c as Checkin & Record<string, unknown>)
  );
  const hiddenCheckinIds = new Set<string>();
  const hiddenReviewIds = new Set<string>();
  const reviewsStore: Review[] = [...HCMC_REVIEWS];
  const reportsStore: ModerationReport[] = INITIAL_MODERATION_REPORTS.map((r) => ({ ...r }));
  const editSuggestionsStore: Array<{
    id: string;
    shopSlug: string;
    field: string;
    proposedValue: string;
    note: string;
    submittedBy: string;
    createdAt: string;
  }> = [];
  const tasksStore: ContributorTask[] = HCMC_TASKS.map((t) => ({
    ...t,
    requiredEvidence: [...t.requiredEvidence],
    completionCriteria: [...t.completionCriteria],
    evidencePhotos: t.evidencePhotos ? [...t.evidencePhotos] : [],
  }));
  const invitationsStore: ContributorInvitation[] = INITIAL_INVITATIONS.map((inv) => ({ ...inv }));
  const applicationsStore: ContributorApplication[] = INITIAL_APPLICATIONS.map((a) => ({
    ...a,
    districts: [...a.districts],
  }));
  const usersStore: AdminUserRecord[] = INITIAL_ADMIN_USERS.map((u) => ({ ...u }));
  const contributorsStore: ContributorProfile[] = INITIAL_CONTRIBUTORS.map((c) => ({
    ...c,
    districts: [...c.districts],
    assignedCampaignIds: [...c.assignedCampaignIds],
  }));
  const pointsLedgerStore: PointsLedgerEntry[] = [...INITIAL_POINTS_LEDGER];
  const rewardLedgerStore: RewardLedgerEntry[] = [...INITIAL_REWARD_LEDGER];
  const payoutBatchesStore: DemoPayoutBatch[] = INITIAL_PAYOUT_BATCHES.map((b) => ({
    ...b,
    entryIds: [...b.entryIds],
  }));
  const financialAuditStore: FinancialAuditEntry[] = INITIAL_FINANCIAL_AUDIT_LOG.map((e) => ({
    ...e,
  }));
  const shopClaimsStore: ShopClaimRecord[] = INITIAL_SHOP_CLAIMS.map((c) => ({ ...c }));
  const ownerDealsStore: OwnerDeal[] = INITIAL_OWNER_DEALS.map((d) => ({ ...d }));
  const ownerActivityStore: OwnerActivityItem[] = INITIAL_OWNER_ACTIVITY.map((a) => ({ ...a }));

  async function authorizeAdmin(
    req: express.Request,
    res: express.Response,
    allowedRoles: UserRoleName[] = ['admin', 'moderator']
  ): Promise<AuthPrincipal | null> {
    return authorizeRequest(req, res, env, allowedRoles, { demoFallbackRole: 'admin' });
  }

  async function authorizeBusiness(
    req: express.Request,
    res: express.Response
  ): Promise<AuthPrincipal | null> {
    return authorizeRequest(req, res, env, ['shop_owner', 'admin'], {
      demoFallbackRole: 'shop_owner',
    });
  }

  async function authorizeContributor(
    req: express.Request,
    res: express.Response
  ): Promise<AuthPrincipal | null> {
    return authorizeRequest(req, res, env, ['contributor', 'admin'], {
      demoFallbackRole: 'contributor',
    });
  }

  async function authorizeAuthenticated(
    req: express.Request,
    res: express.Response,
    demoFallbackRole: UserRoleName = 'user'
  ): Promise<AuthPrincipal | null> {
    return authorizeRequest(
      req,
      res,
      env,
      ['user', 'contributor', 'shop_owner', 'moderator', 'admin'],
      { demoFallbackRole }
    );
  }

  function sendRepositoryError(res: express.Response, error: unknown) {
    const status = error instanceof RepositoryError ? error.status : 502;
    res.status(status).json({
      error: status === 409 ? 'This record already exists.' : 'Database unavailable.',
    });
  }

  function requireSupabasePrincipal(
    principal: AuthPrincipal,
    res: express.Response
  ): boolean {
    if (!coreRepository || principal.source === 'supabase') return true;
    res.status(401).json({ error: 'Authentication required.' });
    return false;
  }

  // Health & safe config status (never returns keys)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      ...getSafePublicConfig(env),
      shopCount: shopsStore.filter((s) => s.status !== 'archived').length,
    });
  });

  // Public taxonomy
  app.get('/api/taxonomy', (_req, res) => {
    res.json({
      categories: HCMC_CATEGORIES,
      styles: HCMC_STYLES,
      areas: HCMC_AREAS,
    });
  });

  // Public shop directory & spatial filter (excludes archived shops)
  app.get('/api/shops', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const category =
      typeof req.query.category === 'string' ? (req.query.category as ShopCategorySlug | 'all') : 'all';
    const style = typeof req.query.style === 'string' ? req.query.style : 'all';
    const area = typeof req.query.area === 'string' ? req.query.area : 'all';
    const priceTier =
      typeof req.query.priceTier === 'string' ? (req.query.priceTier as PriceFilterValue) : 'all';
    const pagination = parsePagination(req.query as Record<string, unknown>);

    if (coreRepository) {
      try {
        const result = await coreRepository.listShops(
          { q, category, style, area, priceTier },
          pagination
        );
        res.json({
          shops: result.items,
          total: result.total,
          limit: result.limit,
          offset: result.offset,
          hasMore: result.hasMore,
        });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    const publishedShops = shopsStore.filter((s) => s.status === 'published');
    const filtered = filterShops(publishedShops, {
      query: q,
      category,
      style,
      area,
      priceTier,
    });
    const result = paginate(filtered, pagination);
    res.json({
      shops: result.items,
      total: result.total,
      limit: result.limit,
      offset: result.offset,
      hasMore: result.hasMore,
    });
  });

  app.get('/api/shops/:slug', async (req, res) => {
    const slug = req.params.slug;

    if (coreRepository) {
      try {
        const shop = await coreRepository.getShopBySlug(slug);
        if (!shop) {
          res.status(404).json({ error: 'Shop not found.' });
          return;
        }
        const [reviews, allCheckins, catalog] = await Promise.all([
          coreRepository.listReviews(shop.id),
          coreRepository.listCheckins(),
          coreRepository.listShops({}, { limit: 100, offset: 0 }),
        ]);
        const checkins = allCheckins.filter((c) => c.shopSlug === shop.slug);
        const relatedShops = selectSimilarShops(shop, catalog.items, 3).map((item) => item.shop);
        const ownerActiveDeal = ownerDealsStore.find(
          (d) => d.shopSlug === shop.slug && isDealVisiblePublicly(d)
        );
        const activeDeal: Deal | null = ownerActiveDeal
          ? {
              id: ownerActiveDeal.id,
              shopSlug: ownerActiveDeal.shopSlug,
              shopName: ownerActiveDeal.shopName,
              district: ownerActiveDeal.district,
              title: `${ownerActiveDeal.title} (DEMO)`,
              summary: ownerActiveDeal.summary,
              validUntil: ownerActiveDeal.endsAt,
              terms: ownerActiveDeal.terms,
            }
          : (HCMC_DEALS.find((d) => d.shopSlug === shop.slug) ?? null);
        res.json({ shop, reviews, checkins, relatedShops, activeDeal });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    const shop = shopsStore.find((item) => item.slug === slug && item.status === 'published');
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }

    const reviews = reviewsStore.filter((r) => r.shopSlug === shop.slug && !hiddenReviewIds.has(r.id));
    const checkins = checkinsStore.filter(
      (c) => c.shopSlug === shop.slug && !hiddenCheckinIds.has(c.id)
    );
    const relatedShops = selectSimilarShops(
      shop,
      shopsStore.filter((s) => s.status === 'published'),
      3
    ).map((item) => item.shop);
    const ownerActiveDeal = ownerDealsStore.find(
      (d) => d.shopSlug === shop.slug && isDealVisiblePublicly(d)
    );
    const activeDeal: Deal | null = ownerActiveDeal
      ? {
          id: ownerActiveDeal.id,
          shopSlug: ownerActiveDeal.shopSlug,
          shopName: ownerActiveDeal.shopName,
          district: ownerActiveDeal.district,
          title: `${ownerActiveDeal.title} (DEMO)`,
          summary: ownerActiveDeal.summary,
          validUntil: ownerActiveDeal.endsAt,
          terms: ownerActiveDeal.terms,
        }
      : (HCMC_DEALS.find((d) => d.shopSlug === shop.slug) ?? null);

    res.json({ shop, reviews, checkins, relatedShops, activeDeal });
  });

  app.post('/api/shops/:slug/report', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const slug = req.params.slug;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      const parsedDb = shopReportSchema.safeParse({ ...req.body, shopSlug: slug });
      if (!parsedDb.success) {
        res.status(400).json({ error: parsedDb.error.issues[0]?.message ?? 'Invalid report payload.' });
        return;
      }
      try {
        const shopDb = await coreRepository.getShopBySlug(slug);
        if (!shopDb) {
          res.status(404).json({ error: 'Shop not found.' });
          return;
        }
        const report = await coreRepository.createShopReport({
          shop: shopDb,
          userId: principal.id,
          userName: principal.displayName,
          reason: parsedDb.data.reason,
          details: parsedDb.data.details,
        });
        reportsStore.unshift(report);
        res.status(201).json({ report });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    const shop = HCMC_SHOPS.find((item) => item.slug === slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }

    const parsed = shopReportSchema.safeParse({ ...req.body, shopSlug: slug });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report payload.' });
      return;
    }

    const reportedBy = principal.displayName;

    const report: ModerationReport = {
      id: `rep-${Date.now()}`,
      targetType: 'shop',
      targetId: shop.slug,
      targetLabel: shop.name,
      shopSlug: shop.slug,
      reason: parsed.data.reason,
      details: parsed.data.details,
      reportedBy,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    reportsStore.unshift(report);
    res.status(201).json({ report });
  });

  app.post('/api/shops/:slug/suggest-edit', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const slug = req.params.slug;
    const shop = HCMC_SHOPS.find((item) => item.slug === slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }

    const parsed = shopEditSuggestionSchema.safeParse({ ...req.body, shopSlug: slug });
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? 'Invalid edit suggestion payload.' });
      return;
    }

    const submittedBy = principal.displayName;

    const editSuggestion = {
      id: `edit-${Date.now()}`,
      shopSlug: slug,
      field: parsed.data.field,
      proposedValue: parsed.data.proposedValue,
      note: parsed.data.note,
      submittedBy,
      createdAt: new Date().toISOString(),
    };
    editSuggestionsStore.unshift(editSuggestion);
    res.status(201).json({ editSuggestion });
  });

  app.get('/api/routes', (_req, res) => {
    res.json({ routes: HCMC_ROUTES });
  });

  app.get('/api/collections', (_req, res) => {
    res.json({ collections: HCMC_COLLECTIONS });
  });

  app.get('/api/me/saved-shops', async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const savedShopSlugs = await coreRepository.listSavedShopSlugs(principal.id);
        res.json({ savedShopSlugs });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    res.json({ savedShopSlugs: [...(savedShopsByUser.get(principal.id) ?? [])] });
  });

  app.post('/api/shops/:slug/save', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const slug = req.params.slug;
    const saved = req.body?.saved !== false;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const shopDb = await coreRepository.getShopBySlug(slug);
        if (!shopDb) {
          res.status(404).json({ error: 'Shop not found.' });
          return;
        }
        const savedShopSlugs = await coreRepository.setSavedShop({
          userId: principal.id,
          shop: shopDb,
          saved,
        });
        res.json({ savedShopSlugs, saved });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    const shop = HCMC_SHOPS.find((item) => item.slug === slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    const set = savedShopsByUser.get(principal.id) ?? new Set<string>();
    if (saved) set.add(slug);
    else set.delete(slug);
    savedShopsByUser.set(principal.id, set);
    res.json({ savedShopSlugs: [...set], saved });
  });

  app.get('/api/deals', (_req, res) => {
    const publishedOwnerDeals: Deal[] = ownerDealsStore
      .filter(isDealVisiblePublicly)
      .map((d) => ({
        id: d.id,
        shopSlug: d.shopSlug,
        shopName: d.shopName,
        district: d.district,
        title: `${d.title} (DEMO)`,
        summary: d.summary,
        validUntil: d.endsAt,
        terms: d.terms,
      }));
    res.json({ deals: [...publishedOwnerDeals, ...HCMC_DEALS] });
  });

  app.get('/api/checkins', async (_req, res) => {
    if (coreRepository) {
      try {
        const checkins = await coreRepository.listCheckins();
        res.json({
          checkins: checkins.map((item) =>
            sanitizePublicCheckin(item as Checkin & Record<string, unknown>)
          ),
        });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    res.json({
      checkins: checkinsStore.map((item) =>
        sanitizePublicCheckin(item as Checkin & Record<string, unknown>)
      ),
    });
  });

  app.post('/api/checkins', writeLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const parsed = createCheckinPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid check-in payload.' });
      return;
    }

    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const shop = await coreRepository.getShopBySlug(parsed.data.shopSlug);
        if (!shop) {
          res.status(404).json({ error: 'Target shop not found.' });
          return;
        }
        const created = await coreRepository.createCheckin({
          shop,
          userId: principal.id,
          userName: principal.displayName,
          method: parsed.data.method,
          note: parsed.data.note,
          photoUrl: parsed.data.photoUrl,
        });
        const checkin = sanitizePublicCheckin({
          ...created,
          visibility: parsed.data.visibility,
          photoExifStripped: Boolean(parsed.data.photoExifStripped),
        } as Checkin & Record<string, unknown>);
        res.status(201).json({ checkin });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    const shop = HCMC_SHOPS.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Target shop not found.' });
      return;
    }

    const userId = principal.id;
    const userName = principal.displayName;

    // Privacy rule: NEVER store or expose raw GPS coordinates on public check-in records.
    // Prototype rule: GPS check-ins are explicitly marked as simulated ('gps_simulated').
    const checkin = sanitizePublicCheckin({
      id: `chk-${Date.now()}`,
      shopSlug: shop.slug,
      shopName: shop.name,
      categorySlug: shop.categorySlug,
      district: shop.district,
      userId,
      userName,
      method: parsed.data.method,
      verificationStatus: parsed.data.method === 'gps' ? 'gps_simulated' : 'community_unverified',
      visibility: parsed.data.visibility,
      note: parsed.data.note,
      photoUrl: parsed.data.photoUrl,
      photoExifStripped: Boolean(parsed.data.photoExifStripped),
      likesCount: 0,
      comments: [],
      createdAt: new Date().toISOString(),
    });

    checkinsStore.unshift(checkin);
    res.status(201).json({ checkin });
  });

  app.post('/api/checkins/:id/like', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const liked = req.body?.liked !== false;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const updated = await coreRepository.setCheckinLike(req.params.id, principal.id, liked);
        if (!updated) {
          res.status(404).json({ error: 'Check-in not found.' });
          return;
        }
        res.json({
          checkin: sanitizePublicCheckin(updated as Checkin & Record<string, unknown>),
          liked,
        });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    const checkin = checkinsStore.find((c) => c.id === req.params.id);
    if (!checkin) {
      res.status(404).json({ error: 'Check-in not found.' });
      return;
    }
    // One like per user per check-in: repeated requests are idempotent and
    // only an actual state transition changes the count.
    const userLikes = likedCheckinsByUser.get(principal.id) ?? new Set<string>();
    const alreadyLiked = userLikes.has(checkin.id);
    if (liked && !alreadyLiked) {
      userLikes.add(checkin.id);
      checkin.likesCount += 1;
    } else if (!liked && alreadyLiked) {
      userLikes.delete(checkin.id);
      checkin.likesCount = Math.max(0, checkin.likesCount - 1);
    }
    likedCheckinsByUser.set(principal.id, userLikes);
    res.json({
      checkin: sanitizePublicCheckin(checkin as Checkin & Record<string, unknown>),
      liked,
    });
  });

  app.post('/api/checkins/:id/comments', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      const parsedDb = checkinCommentSchema.safeParse(req.body);
      if (!parsedDb.success) {
        res.status(400).json({ error: parsedDb.error.issues[0]?.message ?? 'Invalid comment.' });
        return;
      }
      try {
        const result = await coreRepository.createCheckinComment({
          checkinId: req.params.id,
          userId: principal.id,
          userName: principal.displayName,
          body: parsedDb.data.body,
        });
        if (!result) {
          res.status(404).json({ error: 'Check-in not found.' });
          return;
        }
        res.status(201).json({
          comment: result.comment,
          checkin: sanitizePublicCheckin(result.checkin as Checkin & Record<string, unknown>),
        });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    const checkin = checkinsStore.find((c) => c.id === req.params.id);
    if (!checkin) {
      res.status(404).json({ error: 'Check-in not found.' });
      return;
    }
    const parsed = checkinCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid comment.' });
      return;
    }

    const userName = principal.displayName;

    const comment: CheckinComment = {
      id: `cmt-${Date.now()}`,
      checkinId: checkin.id,
      userName,
      body: parsed.data.body,
      createdAt: new Date().toISOString(),
    };
    checkin.comments = [...(checkin.comments ?? []), comment];
    res.status(201).json({
      comment,
      checkin: sanitizePublicCheckin(checkin as Checkin & Record<string, unknown>),
    });
  });

  app.post('/api/checkins/:id/report', engagementLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      const parsedDb = checkinReportSchema.safeParse(req.body);
      if (!parsedDb.success) {
        res.status(400).json({ error: parsedDb.error.issues[0]?.message ?? 'Invalid report payload.' });
        return;
      }
      try {
        const checkinDb = await coreRepository.getCheckinById(req.params.id);
        if (!checkinDb) {
          res.status(404).json({ error: 'Check-in not found.' });
          return;
        }
        const report = await coreRepository.createCheckinReport({
          checkin: checkinDb,
          userId: principal.id,
          userName: principal.displayName,
          reason: parsedDb.data.reason,
          details: parsedDb.data.details,
        });
        reportsStore.unshift(report);
        res.status(201).json({ report });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    const checkin = checkinsStore.find((c) => c.id === req.params.id);
    if (!checkin) {
      res.status(404).json({ error: 'Check-in not found.' });
      return;
    }
    const parsed = checkinReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report payload.' });
      return;
    }

    const reportedBy = principal.displayName;

    const report: ModerationReport = {
      id: `chkrep-${Date.now()}`,
      targetType: 'checkin',
      targetId: checkin.id,
      targetLabel: `Check-in at ${checkin.shopName}`,
      shopSlug: checkin.shopSlug,
      reason: parsed.data.reason,
      details: parsed.data.details,
      reportedBy,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    reportsStore.unshift(report);
    res.status(201).json({ report });
  });

  app.post('/api/reviews', writeLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res);
    if (!principal) return;
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid review payload.' });
      return;
    }

    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const shop = await coreRepository.getShopBySlug(parsed.data.shopSlug);
        if (!shop) {
          res.status(404).json({ error: 'Target shop not found.' });
          return;
        }
        const review = await coreRepository.createReview({
          shop,
          userId: principal.id,
          userName: principal.displayName,
          rating: parsed.data.rating,
          title: parsed.data.title,
          body: parsed.data.body,
        });
        res.status(201).json({ review });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    const shop = HCMC_SHOPS.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Target shop not found.' });
      return;
    }

    const userName = principal.displayName;

    const review: Review = {
      id: `rev-${Date.now()}`,
      shopSlug: shop.slug,
      userName,
      rating: parsed.data.rating,
      title: parsed.data.title,
      body: parsed.data.body,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    reviewsStore.unshift(review);
    res.status(201).json({ review });
  });

  // Shop Submissions
  app.get('/api/submissions', async (req, res) => {
    const principal = await authorizeRequest(req, res, env, ['contributor', 'moderator', 'admin'], { demoFallbackRole: 'contributor' });
    if (!principal) return;
    if (coreRepository) {
      try {
        const submissions = await coreRepository.listSubmissions();
        const visible =
          principal.source === 'supabase' && !hasAnyRole(principal, ['moderator', 'admin'])
            ? submissions.filter((item) => item.submittedBy === principal.id)
            : submissions;
        res.json({ submissions: visible });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }
    res.json({ submissions: submissionsStore });
  });

  app.post('/api/submissions', writeLimit, async (req, res) => {
    const principal = await authorizeAuthenticated(req, res, 'contributor');
    if (!principal) return;
    const parsed = shopSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid shop submission.' });
      return;
    }

    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        const submission = await coreRepository.createSubmission({
          submittedBy: principal.id,
          submittedByName: principal.displayName,
          shopName: parsed.data.shopName,
          categorySlug: parsed.data.categorySlug,
          areaSlug: parsed.data.areaSlug,
          address: parsed.data.address,
          lat: parsed.data.lat,
          lng: parsed.data.lng,
          priceMinVnd: parsed.data.priceMinVnd,
          priceMaxVnd: parsed.data.priceMaxVnd,
          instagramHandle: parsed.data.instagramHandle,
          notes: parsed.data.notes,
        });
        res.status(201).json({ submission });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    const submittedBy = principal.id;
    const submittedByName = principal.displayName;

    const submission: ShopSubmission = {
      id: `sub-${Date.now()}`,
      submittedBy,
      submittedByName,
      ...parsed.data,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    submissionsStore.unshift(submission);
    res.status(201).json({ submission });
  });

  // Admin submission moderation with strict anti-self-approval and production demo-mode block
  app.post('/api/admin/submissions/:id/review', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;

    let submission = submissionsStore.find((item) => item.id === req.params.id);
    if (coreRepository) {
      if (!requireSupabasePrincipal(principal, res)) return;
      try {
        submission = (await coreRepository.getSubmissionById(req.params.id)) ?? undefined;
      } catch (error) {
        sendRepositoryError(res, error);
        return;
      }
    }
    if (!submission) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    const decision = req.body?.decision;
    if (!['approved', 'rejected', 'needs_changes'].includes(decision)) {
      res.status(400).json({ error: 'Invalid review decision.' });
      return;
    }

    const reviewerId = principal.id;
    const reviewerRole = hasAnyRole(principal, ['admin']) ? 'admin' : 'moderator';
    const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 400) : '';

    const permission = canReviewSubmission({
      reviewerId,
      reviewerRole,
      submittedBy: submission.submittedBy,
    });

    if (!permission.allowed) {
      res.status(403).json({ error: permission.reason });
      return;
    }

    if (coreRepository) {
      try {
        const reviewed = await coreRepository.reviewSubmission({
          submission,
          decision,
          reviewerId,
          reviewNote,
        });
        res.json({ submission: reviewed });
      } catch (error) {
        sendRepositoryError(res, error);
      }
      return;
    }

    submission.status = decision;
    submission.reviewedBy = reviewerId;
    submission.reviewNote = reviewNote || `Marked as ${decision} by moderator.`;

    res.json({ submission });
  });

  // Geoapify Geocoding server proxy (keeps GEOAPIFY_API_KEY server-side) with HCMC fallback
  app.get('/api/geocode', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query || query.length < 2) {
      res.json({ results: HCMC_LOCAL_GEOCODE_PLACES.slice(0, 5) });
      return;
    }

    const externalEnabled = isServerExternalIntegrationsEnabled(env);
    const geoapifyKey = externalEnabled ? env.GEOAPIFY_API_KEY || env.VITE_GEOAPIFY_API_KEY : '';
    if (geoapifyKey) {
      try {
        const url = new URL('https://api.geoapify.com/v1/geocode/search');
        url.searchParams.set('text', `${query}, Ho Chi Minh City, Vietnam`);
        url.searchParams.set('filter', 'countrycode:vn');
        url.searchParams.set('limit', '6');
        url.searchParams.set('apiKey', geoapifyKey);

        const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(4500) });
        if (upstream.ok) {
          const data = (await upstream.json()) as {
            features?: Array<{
              properties?: {
                place_id?: string;
                formatted?: string;
                suburb?: string;
                district?: string;
                city?: string;
                lat?: number;
                lon?: number;
              };
            }>;
          };

          const mapped: GeocodeResult[] = (data.features ?? [])
            .filter((f) => typeof f.properties?.lat === 'number' && typeof f.properties?.lon === 'number')
            .map((f, idx) => ({
              id: f.properties?.place_id ?? `geoapify-${idx}`,
              label: f.properties?.formatted ?? query,
              district: f.properties?.suburb ?? f.properties?.district ?? f.properties?.city ?? 'Ho Chi Minh City',
              lat: f.properties!.lat!,
              lng: f.properties!.lon!,
              source: 'geoapify',
            }));

          if (mapped.length > 0) {
            res.json({ results: mapped });
            return;
          }
        }
      } catch {
        // Gracefully fall back to local HCMC index below
      }
    }

    const localPlaces = HCMC_LOCAL_GEOCODE_PLACES.filter((p) =>
      matchesVietnameseQuery(query, [p.label, p.district])
    );
    const matchingShops: GeocodeResult[] = HCMC_SHOPS.filter((s) =>
      matchesVietnameseQuery(query, [s.name, s.address, s.district, s.areaSlug.replace(/-/g, ' ')])
    )
      .slice(0, 4)
      .map((s) => ({
        id: `shop-geo-${s.id}`,
        label: `${s.name} — ${s.address}`,
        district: s.district,
        lat: s.lat,
        lng: s.lng,
        source: 'hcmc-local',
      }));

    res.json({ results: [...localPlaces, ...matchingShops].slice(0, 6) });
  });

  app.get('/api/reverse-geocode', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Valid numeric lat and lng query parameters are required.' });
      return;
    }

    const externalEnabled = isServerExternalIntegrationsEnabled(env);
    const geoapifyKey = externalEnabled ? env.GEOAPIFY_API_KEY || env.VITE_GEOAPIFY_API_KEY : '';
    if (geoapifyKey) {
      try {
        const url = new URL('https://api.geoapify.com/v1/geocode/reverse');
        url.searchParams.set('lat', String(lat));
        url.searchParams.set('lon', String(lng));
        url.searchParams.set('apiKey', geoapifyKey);

        const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(4500) });
        if (upstream.ok) {
          const data = (await upstream.json()) as {
            features?: Array<{
              properties?: { formatted?: string; suburb?: string; district?: string; city?: string };
            }>;
          };
          const first = data.features?.[0]?.properties;
          if (first?.formatted) {
            res.json({
              result: {
                id: 'geoapify-reverse',
                label: first.formatted,
                district: first.suburb ?? first.district ?? first.city ?? 'Ho Chi Minh City',
                lat,
                lng,
                source: 'geoapify',
              } satisfies GeocodeResult,
            });
            return;
          }
        }
      } catch {
        // Fallback below
      }
    }

    const nearest = [...HCMC_LOCAL_GEOCODE_PLACES].sort(
      (a, b) => haversineDistanceKm({ lat, lng }, a) - haversineDistanceKm({ lat, lng }, b)
    )[0];

    res.json({
      result: {
        id: 'local-reverse',
        label: `Near ${nearest?.label ?? 'Ho Chi Minh City'}`,
        district: nearest?.district ?? 'Ho Chi Minh City',
        lat,
        lng,
        source: 'hcmc-local',
      } satisfies GeocodeResult,
    });
  });

  // Contributor recruitment, invitation flow, and task lifecycle endpoints
  app.post('/api/contributors/applications', strictLimit, (req, res) => {
    const parsed = contributorApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? 'Invalid contributor application.' });
      return;
    }

    const application: ContributorApplication = {
      id: `app-${Date.now()}`,
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone || undefined,
      districts: parsed.data.districts,
      fashionFocus: parsed.data.fashionFocus,
      portfolioOrInstagram: parsed.data.portfolioOrInstagram || undefined,
      motivation: parsed.data.motivation,
      acceptedPolicy: true,
      status: 'received',
      createdAt: new Date().toISOString(),
    };
    applicationsStore.unshift(application);
    res.status(201).json({ application });
  });

  app.get('/api/contributors/invitations/:token', (req, res) => {
    const normalized = req.params.token.trim().toUpperCase();
    const invitation =
      invitationsStore.find((item) => item.token.toUpperCase() === normalized) ?? null;
    const evaluation = evaluateInvitationToken(invitation);
    res.json({ invitation, evaluation });
  });

  app.post('/api/contributors/invitations/:token/register', strictLimit, (req, res) => {
    const normalized = req.params.token.trim().toUpperCase();
    const invitation =
      invitationsStore.find((item) => item.token.toUpperCase() === normalized) ?? null;
    const evaluation = evaluateInvitationToken(invitation);

    if (!invitation || !evaluation.canRegister) {
      res.status(400).json({
        error: evaluation.headline,
        evaluation,
      });
      return;
    }

    const parsed = invitationRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid invitation registration.',
      });
      return;
    }

    // Increment seat usage; NEVER store or echo raw password
    invitation.usedCount += 1;
    if (invitation.usedCount >= invitation.maxUses) {
      invitation.status = 'limit_reached';
    }

    res.status(201).json({
      registered: {
        displayName: parsed.data.displayName,
        username: parsed.data.username.toLowerCase(),
        email: parsed.data.email,
        campaignTitle: invitation.campaignTitle,
        districtFocus: invitation.districtFocus,
        isDemoOnboarding: true,
      },
      invitation,
      evaluation: evaluateInvitationToken(invitation),
    });
  });

  app.post('/api/contributor/tasks/:id/action', async (req, res) => {
    const principal = await authorizeContributor(req, res);
    if (!principal) return;
    const task = tasksStore.find((item) => item.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Contributor task not found.' });
      return;
    }

    const action = req.body?.action;
    if (!['accept', 'start', 'submit', 'edit'].includes(action)) {
      res.status(400).json({ error: 'Unsupported task action.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (action === 'accept') {
      if (task.status !== 'open') {
        res.status(400).json({ error: 'Only open tasks can be accepted.' });
        return;
      }
      task.status = 'accepted';
      task.updatedAt = nowIso;
      res.json({ task });
      return;
    }

    if (action === 'start') {
      if (task.status !== 'accepted' && task.status !== 'open') {
        res.status(400).json({ error: 'Task must be accepted before starting.' });
        return;
      }
      task.status = 'in_progress';
      task.updatedAt = nowIso;
      res.json({ task });
      return;
    }

    if (action === 'edit') {
      if (
        task.status !== 'needs_revision' &&
        task.status !== 'submitted' &&
        task.status !== 'in_progress'
      ) {
        res.status(400).json({ error: 'This task cannot be edited in its current state.' });
        return;
      }
      task.status = 'in_progress';
      task.updatedAt = nowIso;
      res.json({ task });
      return;
    }

    // action === 'submit'
    const parsedEvidence = taskEvidenceSchema.safeParse({
      evidenceNote: req.body?.evidenceNote,
      evidencePhotos: Array.isArray(req.body?.evidencePhotos) ? req.body.evidencePhotos : [],
    });
    if (!parsedEvidence.success) {
      res.status(400).json({
        error: parsedEvidence.error.issues[0]?.message ?? 'Invalid task evidence submission.',
      });
      return;
    }

    task.evidenceNote = parsedEvidence.data.evidenceNote;
    task.evidencePhotos = parsedEvidence.data.evidencePhotos;
    task.status = 'submitted';
    task.reviewerFeedback =
      'Submitted for independent review. A moderator will inspect your notes and evidence photos within 24–48 hours.';
    task.updatedAt = nowIso;

    // Record a pending DEMO monetary ledger entry if this task does not already have one
    const existingReward = rewardLedgerStore.find((r) => r.id === `rwd-task-${task.id}`);
    if (!existingReward && task.monetaryRewardVnd > 0) {
      const campaign = HCMC_CAMPAIGNS.find((c) => c.id === task.campaignId);
      rewardLedgerStore.unshift({
        id: `rwd-task-${task.id}`,
        contributorId: principal.id,
        campaignId: task.campaignId,
        campaignCode: campaign?.code,
        amountVnd: task.monetaryRewardVnd,
        status: 'pending',
        isDemoPayout: true,
        note: `DEMO — Pending moderation review for task "${task.title}".`,
        createdAt: nowIso,
      });
    }

    res.json({ task, rewardLedger: rewardLedgerStore });
  });

  // Contributor & Admin overview endpoints
  app.get('/api/contributor/overview', async (req, res) => {
    const authResult = await authenticateOptional(req, env, {
      demoFallbackRole: 'contributor',
    });
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }
    const principal = authResult.principal;
    const canSeeContributorData = Boolean(
      principal && hasAnyRole(principal, ['contributor', 'admin'])
    );
    res.json({
      campaigns: campaignsStore,
      tasks: tasksStore,
      submissions: canSeeContributorData ? submissionsStore : [],
      pointsLedger: canSeeContributorData ? pointsLedgerStore : [],
      rewardLedger: canSeeContributorData ? rewardLedgerStore : [],
      applicationsCount: applicationsStore.length,
    });
  });

  app.get('/api/admin/overview', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const metrics = computeAdminDashboardMetrics({
      shops: shopsStore,
      submissions: submissionsStore,
      campaigns: campaignsStore,
      contributors: contributorsStore,
      checkinsCount: checkinsStore.length,
      reports: reportsStore,
    });

    const dataQualityIssues = buildDataQualityAudit(shopsStore, INITIAL_DATA_QUALITY_ISSUES);

    res.json({
      metrics,
      shops: shopsStore,
      users: usersStore,
      contributors: contributorsStore,
      applications: applicationsStore,
      invitations: invitationsStore,
      campaigns: campaignsStore,
      tasks: tasksStore,
      submissions: submissionsStore,
      checkins: checkinsStore.map((c) => ({ ...c, isHidden: hiddenCheckinIds.has(c.id) })),
      reviews: reviewsStore.map((r) => ({ ...r, isHidden: hiddenReviewIds.has(r.id) })),
      reports: reportsStore,
      dataQualityIssues,
      pointsLedger: pointsLedgerStore,
      rewardLedger: rewardLedgerStore,
      payoutBatches: payoutBatchesStore,
      financialAuditLog: financialAuditStore,
    });
  });

  // ADMIN SHOP MANAGEMENT (Create, Edit, Archive, Restore)
  app.post('/api/admin/shops', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const parsed = adminShopFormSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid shop payload.' });
      return;
    }

    const baseSlug = parsed.data.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = shopsStore.some((s) => s.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
      : baseSlug;

    const categoryObj = HCMC_CATEGORIES.find((c) => c.slug === parsed.data.categorySlug);
    const nowIso = new Date().toISOString().slice(0, 10);
    const priceTier =
      parsed.data.priceMaxVnd <= 300_000
        ? 'budget'
        : parsed.data.priceMaxVnd <= 1_200_000
          ? 'mid'
          : parsed.data.priceMaxVnd <= 3_000_000
            ? 'premium'
            : 'luxury';

    const newShop: Shop = {
      id: `shop-${Date.now()}`,
      slug,
      name: parsed.data.name,
      tagline: parsed.data.tagline,
      description: parsed.data.description,
      categorySlug: parsed.data.categorySlug,
      categoryName: categoryObj?.name ?? parsed.data.categorySlug,
      styleSlugs: ['minimalist'],
      areaSlug: parsed.data.areaSlug,
      district: parsed.data.district,
      city: 'Ho Chi Minh City',
      address: parsed.data.address,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      priceTier,
      priceMinVnd: parsed.data.priceMinVnd,
      priceMaxVnd: parsed.data.priceMaxVnd,
      instagramHandle: parsed.data.instagramHandle || undefined,
      isVerified: parsed.data.isVerified,
      isClaimed: false,
      status: 'published',
      ratingAvg: 0,
      reviewCount: 0,
      checkinCount: 0,
      saveCount: 0,
      photos: [
        {
          id: `ph-${Date.now()}`,
          url: '/src/assets/images/shop_local_brand_studio_1795928916221.jpg',
          alt: `${parsed.data.name} storefront`,
          isPrimary: true,
        },
      ],
      openingHours: HCMC_SHOPS[0]?.openingHours ?? [],
      priceObservations: [
        {
          id: `po-${Date.now()}`,
          itemType: 'Observed store range',
          minVnd: parsed.data.priceMinVnd,
          maxVnd: parsed.data.priceMaxVnd,
          observedAt: nowIso,
          source: 'contributor',
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    shopsStore.unshift(newShop);
    res.status(201).json({ shop: newShop });
  });

  app.patch('/api/admin/shops/:slug', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const shop = shopsStore.find((s) => s.slug === req.params.slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    const parsed = adminShopFormSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid shop update.' });
      return;
    }
    const categoryObj = HCMC_CATEGORIES.find((c) => c.slug === parsed.data.categorySlug);
    shop.name = parsed.data.name;
    shop.tagline = parsed.data.tagline;
    shop.description = parsed.data.description;
    shop.categorySlug = parsed.data.categorySlug;
    shop.categoryName = categoryObj?.name ?? parsed.data.categorySlug;
    shop.areaSlug = parsed.data.areaSlug;
    shop.district = parsed.data.district;
    shop.address = parsed.data.address;
    shop.lat = parsed.data.lat;
    shop.lng = parsed.data.lng;
    shop.priceMinVnd = parsed.data.priceMinVnd;
    shop.priceMaxVnd = parsed.data.priceMaxVnd;
    shop.instagramHandle = parsed.data.instagramHandle || undefined;
    shop.isVerified = parsed.data.isVerified;
    shop.updatedAt = new Date().toISOString().slice(0, 10);
    scoutInbox?.syncPublishedShopUpdate(shop);

    res.json({ shop });
  });

  app.post('/api/admin/shops/:slug/status', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const shop = shopsStore.find((s) => s.slug === req.params.slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    const nextStatus = req.body?.status;
    if (!['published', 'archived'].includes(nextStatus)) {
      res.status(400).json({ error: 'Status must be published or archived.' });
      return;
    }
    shop.status = nextStatus;
    shop.updatedAt = new Date().toISOString().slice(0, 10);
    scoutInbox?.syncPublishedShopUpdate(shop);
    res.json({ shop });
  });

  // ADMIN CONTRIBUTOR & APPLICATION MANAGEMENT
  app.post('/api/admin/contributors/:id/action', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const contributor = contributorsStore.find((c) => c.id === req.params.id);
    if (!contributor) {
      res.status(404).json({ error: 'Contributor not found.' });
      return;
    }
    const action = req.body?.action;
    if (action === 'approve' || action === 'reactivate') {
      contributor.standing = 'active';
    } else if (action === 'reject') {
      contributor.standing = 'rejected';
    } else if (action === 'suspend') {
      contributor.standing = 'suspended';
    } else if (action === 'assign_campaign') {
      const campaignId = typeof req.body?.campaignId === 'string' ? req.body.campaignId : '';
      if (!campaignsStore.some((c) => c.id === campaignId)) {
        res.status(404).json({ error: 'Target campaign not found.' });
        return;
      }
      if (!contributor.assignedCampaignIds.includes(campaignId)) {
        contributor.assignedCampaignIds.push(campaignId);
      }
    } else {
      res.status(400).json({ error: 'Unsupported contributor action.' });
      return;
    }
    res.json({ contributor });
  });

  app.post('/api/admin/applications/:id/decision', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const idx = applicationsStore.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const decision = req.body?.decision;
    if (!['approve', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }
    const [appRecord] = applicationsStore.splice(idx, 1);
    let createdContributor: ContributorProfile | null = null;
    if (decision === 'approve') {
      createdContributor = {
        id: `user-contributor-${Date.now().toString(36)}`,
        displayName: appRecord.fullName,
        handle: appRecord.email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, ''),
        email: appRecord.email,
        districts: appRecord.districts,
        standing: 'active',
        assignedCampaignIds: ['camp-01'],
        completedTasks: 0,
        approvedSubmissions: 0,
        accuracyRatePct: 100,
        pointsBalance: 0,
        monetaryActiveVnd: 0,
        joinedAt: new Date().toISOString().slice(0, 10),
        notes: `Approved from application ${appRecord.id} (${appRecord.fashionFocus}).`,
      };
      contributorsStore.unshift(createdContributor);
    }
    res.json({ decision, application: appRecord, contributor: createdContributor });
  });

  // ADMIN INVITATIONS (Create, Set expiry, Set usage limit, Revoke)
  app.post('/api/admin/invitations', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const parsed = adminInvitationCreateSchema.safeParse({
      ...req.body,
      token: typeof req.body?.token === 'string' ? req.body.token.trim().toUpperCase() : '',
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid invitation.' });
      return;
    }
    if (invitationsStore.some((i) => i.token.toUpperCase() === parsed.data.token)) {
      res.status(409).json({ error: 'An invitation with this token code already exists.' });
      return;
    }
    const created: ContributorInvitation = {
      token: parsed.data.token,
      status: 'valid',
      invitedBy: principal.displayName,
      districtFocus: parsed.data.districtFocus,
      campaignTitle: parsed.data.campaignTitle,
      expiresAt: `${parsed.data.expiresAt.slice(0, 10)}T23:59:59Z`,
      maxUses: parsed.data.maxUses,
      usedCount: 0,
      note: parsed.data.note || 'Created via Admin Control Center.',
    };
    invitationsStore.unshift(created);
    res.status(201).json({ invitation: created });
  });

  app.patch('/api/admin/invitations/:token', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const inv = invitationsStore.find(
      (i) => i.token.toUpperCase() === req.params.token.trim().toUpperCase()
    );
    if (!inv) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    if (typeof req.body?.expiresAt === 'string' && req.body.expiresAt.trim().length >= 8) {
      inv.expiresAt = `${req.body.expiresAt.trim().slice(0, 10)}T23:59:59Z`;
      if (inv.status === 'expired' && Date.parse(inv.expiresAt) > Date.now()) {
        inv.status = inv.usedCount >= inv.maxUses ? 'limit_reached' : 'valid';
      }
    }
    if (req.body?.maxUses !== undefined) {
      const nextMax = Number(req.body.maxUses);
      if (!Number.isInteger(nextMax) || nextMax < 1 || nextMax > 200) {
        res.status(400).json({ error: 'Usage limit must be an integer between 1 and 200.' });
        return;
      }
      inv.maxUses = nextMax;
      if (inv.status !== 'revoked') {
        inv.status = inv.usedCount >= inv.maxUses ? 'limit_reached' : 'valid';
      }
    }
    res.json({ invitation: inv });
  });

  app.post('/api/admin/invitations/:token/revoke', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const inv = invitationsStore.find(
      (i) => i.token.toUpperCase() === req.params.token.trim().toUpperCase()
    );
    if (!inv) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    inv.status = 'revoked';
    res.json({ invitation: inv });
  });

  // ADMIN CAMPAIGNS (Create, Edit, Pause, Resume, Close, Assign Contributors)
  app.post('/api/admin/campaigns', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const parsed = adminCampaignFormSchema.safeParse({
      ...req.body,
      code: typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '',
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid campaign.' });
      return;
    }
    const created: Campaign = {
      id: `camp-${Date.now()}`,
      ...parsed.data,
      status: 'active',
      committedVnd: 0,
      approvedSubmissions: 0,
    };
    campaignsStore.unshift(created);
    res.status(201).json({ campaign: created });
  });

  app.patch('/api/admin/campaigns/:id', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const camp = campaignsStore.find((c) => c.id === req.params.id);
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const parsed = adminCampaignFormSchema.safeParse({
      ...req.body,
      code: typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : camp.code,
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid campaign update.' });
      return;
    }
    Object.assign(camp, parsed.data);
    res.json({ campaign: camp });
  });

  app.post('/api/admin/campaigns/:id/status', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const camp = campaignsStore.find((c) => c.id === req.params.id);
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const action = req.body?.action;
    if (action === 'pause') camp.status = 'paused';
    else if (action === 'resume') camp.status = 'active';
    else if (action === 'close') camp.status = 'completed';
    else {
      res.status(400).json({ error: 'Action must be pause, resume, or close.' });
      return;
    }
    res.json({ campaign: camp });
  });

  app.post('/api/admin/campaigns/:id/assign', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const camp = campaignsStore.find((c) => c.id === req.params.id);
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const contributorIds = Array.isArray(req.body?.contributorIds)
      ? req.body.contributorIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    for (const c of contributorsStore) {
      const shouldHave = contributorIds.includes(c.id);
      if (shouldHave && !c.assignedCampaignIds.includes(camp.id)) {
        c.assignedCampaignIds.push(camp.id);
      } else if (!shouldHave) {
        c.assignedCampaignIds = c.assignedCampaignIds.filter((id) => id !== camp.id);
      }
    }
    res.json({ campaign: camp, contributors: contributorsStore });
  });

  // ADMIN TASKS CREATE
  app.post('/api/admin/tasks', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const campaign = campaignsStore.find((c) => c.id === req.body?.campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Target campaign not found.' });
      return;
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const assignedArea =
      typeof req.body?.assignedArea === 'string' ? req.body.assignedArea.trim() : '';
    const dueDate = typeof req.body?.dueDate === 'string' ? req.body.dueDate.trim() : '2026-12-31';
    if (title.length < 6 || assignedArea.length < 3) {
      res.status(400).json({ error: 'Provide a clear task title and assigned Saigon area.' });
      return;
    }
    const created: ContributorTask = {
      id: `task-${Date.now().toString(36)}`,
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      title,
      description:
        typeof req.body?.description === 'string' && req.body.description.trim().length >= 10
          ? req.body.description.trim()
          : `Field verification task under ${campaign.title}.`,
      district: campaign.district,
      assignedArea,
      taskType: ['new_shop', 'verify_hours', 'price_audit', 'photo_update'].includes(
        req.body?.taskType
      )
        ? req.body.taskType
        : 'verify_hours',
      status: 'open',
      pointsReward: campaign.pointsPerApprovedTask,
      monetaryRewardVnd: campaign.rewardVndPerApprovedTask,
      dueDate,
      requiredEvidence: [
        'Daylight exterior storefront signage photo',
        'Confirmed weekday & weekend opening hours',
      ],
      completionCriteria: [
        'Log clear wayfinding cue',
        'Verify realistic VND min–max price range',
      ],
      updatedAt: new Date().toISOString(),
    };
    tasksStore.unshift(created);
    res.status(201).json({ task: created });
  });

  // ADMIN MODERATION (Reports, Check-ins, Reviews)
  app.post('/api/admin/reports/:id/action', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const report = reportsStore.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const status = req.body?.status;
    if (!['resolved', 'dismissed', 'open'].includes(status)) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }
    report.status = status;
    report.resolutionNote =
      typeof req.body?.resolutionNote === 'string' ? req.body.resolutionNote.trim().slice(0, 300) : '';
    res.json({ report });
  });

  app.post('/api/admin/moderation/toggle', async (req, res) => {
    const principal = await authorizeAdmin(req, res);
    if (!principal) return;
    const targetType = req.body?.targetType;
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    const hide = Boolean(req.body?.hide);
    if (targetType === 'checkin') {
      if (hide) hiddenCheckinIds.add(id);
      else hiddenCheckinIds.delete(id);
      res.json({ id, isHidden: hide });
      return;
    }
    if (targetType === 'review') {
      if (hide) hiddenReviewIds.add(id);
      else hiddenReviewIds.delete(id);
      res.json({ id, isHidden: hide });
      return;
    }
    res.status(400).json({ error: 'Unsupported moderation target.' });
  });

  // ADMIN FINANCIAL REWARDS & DEMO PAYOUT SIMULATION (Confirmation + Audit Reason Required)
  app.post('/api/admin/rewards/:id/action', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const entry = rewardLedgerStore.find((r) => r.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Reward ledger entry not found.' });
      return;
    }
    const parsed = adminFinancialActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Confirmation and audit reason are required.',
      });
      return;
    }

    const actorName = principal.displayName;

    switch (parsed.data.action) {
      case 'approve':
        entry.status = 'approved';
        break;
      case 'mark_payable':
        entry.status = 'payable';
        break;
      case 'reject':
      case 'resolve_dispute_reject':
        entry.status = 'rejected';
        break;
      case 'open_dispute':
        entry.status = 'disputed';
        break;
      case 'resolve_dispute_approve':
        entry.status = 'payable';
        break;
      default:
        res.status(400).json({ error: 'Unsupported reward entry action.' });
        return;
    }

    entry.isDemoPayout = true;
    entry.note = `DEMO — [${parsed.data.action}] ${parsed.data.reason}`;

    const auditRecord: FinancialAuditEntry = {
      id: `faudit-${Date.now()}`,
      targetType: 'reward_entry',
      targetId: entry.id,
      action: parsed.data.action,
      amountVnd: entry.amountVnd,
      reason: parsed.data.reason,
      actorName,
      isDemoPayout: true,
      createdAt: new Date().toISOString(),
    };
    financialAuditStore.unshift(auditRecord);

    res.json({ entry, auditRecord });
  });

  app.post('/api/admin/payouts/simulate', async (req, res) => {
    const principal = await authorizeAdmin(req, res, ['admin']);
    if (!principal) return;
    const parsed = adminFinancialActionSchema.safeParse({
      action: 'simulate_payout',
      confirmed: req.body?.confirmed,
      reason: req.body?.reason,
    });
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Confirmation and audit reason are required.',
      });
      return;
    }

    const entryIds: string[] = Array.isArray(req.body?.entryIds)
      ? req.body.entryIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const targetEntries = rewardLedgerStore.filter(
      (r) => entryIds.includes(r.id) && r.status === 'payable'
    );
    if (targetEntries.length === 0) {
      res.status(400).json({ error: 'Select at least one Payable (DEMO) entry to simulate.' });
      return;
    }

    const actorName = principal.displayName;
    const nowIso = new Date().toISOString();
    const totalAmountVnd = targetEntries.reduce((sum, e) => sum + e.amountVnd, 0);
    const recipientCount = new Set(targetEntries.map((e) => e.contributorId)).size;

    for (const entry of targetEntries) {
      entry.status = 'paid';
      entry.isDemoPayout = true;
      entry.note = `DEMO — Simulated payout settled (${parsed.data.reason}). No real funds transferred.`;
    }

    const batch: DemoPayoutBatch = {
      id: `batch-demo-${Date.now()}`,
      referenceCode: `DEMO-BATCH-${nowIso.slice(0, 10)}-${Math.floor(100 + Math.random() * 900)}`,
      entryIds: targetEntries.map((e) => e.id),
      totalAmountVnd,
      recipientCount,
      status: 'simulated_paid',
      isDemoPayout: true,
      reason: parsed.data.reason,
      executedBy: actorName,
      createdAt: nowIso,
    };
    payoutBatchesStore.unshift(batch);

    const auditRecord: FinancialAuditEntry = {
      id: `faudit-${Date.now()}`,
      targetType: 'payout_batch',
      targetId: batch.id,
      action: 'simulate_payout',
      amountVnd: totalAmountVnd,
      reason: parsed.data.reason,
      actorName,
      isDemoPayout: true,
      createdAt: nowIso,
    };
    financialAuditStore.unshift(auditRecord);

    res.status(201).json({ batch, auditRecord, rewardLedger: rewardLedgerStore });
  });

  // SHOP OWNER PORTAL (UI-09): Claims, Managed Profile Editor, Deal Manager & DEMO Analytics
  // Strictly NO review removal endpoint for shop owners — community reviews remain independent.
  app.get('/api/business/overview', async (req, res) => {
    const principal = await authorizeBusiness(req, res);
    if (!principal) return;
    const publishedShops = shopsStore.filter((s) => s.status !== 'archived');
    const managedShops = publishedShops.filter((s) => canManageClaimedShop(principal, s, shopClaimsStore));
    const managedSlugs = new Set(managedShops.map((s) => s.slug));

    const managedCheckins = checkinsStore
      .filter((c) => managedSlugs.has(c.shopSlug) && !hiddenCheckinIds.has(c.id))
      .map((c) => sanitizePublicCheckin(c as Checkin & Record<string, unknown>));
    const managedReviews = reviewsStore.filter(
      (r) => managedSlugs.has(r.shopSlug) && !hiddenReviewIds.has(r.id)
    );

    const analytics = computeOwnerAnalytics(managedShops, managedCheckins, managedReviews);

    // Combine live check-ins and reviews with recent owner/demo activity
    const dynamicActivity: OwnerActivityItem[] = [
      ...managedCheckins.slice(0, 3).map((c) => ({
        id: `act-chk-${c.id}`,
        type: 'checkin' as const,
        shopSlug: c.shopSlug,
        shopName: c.shopName,
        summary: `${c.userName} checked in: "${c.note.slice(0, 90)}${c.note.length > 90 ? '…' : ''}"`,
        actor: c.userName,
        createdAt: c.createdAt.slice(0, 10),
      })),
      ...managedReviews.slice(0, 3).map((r) => ({
        id: `act-rev-${r.id}`,
        type: 'review' as const,
        shopSlug: r.shopSlug,
        shopName:
          managedShops.find((s) => s.slug === r.shopSlug)?.name ?? r.shopSlug,
        summary: `${r.userName} left a ${r.rating}/5 review: "${r.title}"`,
        actor: r.userName,
        createdAt: r.createdAt.slice(0, 10),
      })),
    ];

    const recentActivity = [...ownerActivityStore, ...dynamicActivity]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 12);

    res.json({
      managedShops,
      allShops: publishedShops,
      claims: hasAnyRole(principal, ['admin'])
        ? shopClaimsStore
        : shopClaimsStore.filter(
            (claim) =>
              principal.source === 'demo' ||
              claim.workEmail.trim().toLowerCase() === principal.email.trim().toLowerCase()
          ),
      deals: ownerDealsStore.filter((deal) => managedSlugs.has(deal.shopSlug)),
      checkins: managedCheckins,
      reviews: managedReviews,
      recentActivity,
      analytics,
    });
  });

  app.post('/api/business/claims', strictLimit, (req, res) => {
    const saveAsDraft = Boolean(req.body?.saveAsDraft);
    const targetShop = shopsStore.find((s) => s.slug === req.body?.shopSlug);
    if (!targetShop) {
      res.status(404).json({ error: 'Selected shop was not found in the Ho Chi Minh City catalog.' });
      return;
    }

    const nowDate = new Date().toISOString().slice(0, 10);

    if (saveAsDraft) {
      const ownerName =
        typeof req.body?.ownerName === 'string' && req.body.ownerName.trim()
          ? req.body.ownerName.trim().slice(0, 100)
          : 'Store Manager (Draft)';
      const workEmail =
        typeof req.body?.workEmail === 'string' ? req.body.workEmail.trim().slice(0, 120) : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 24) : '';
      const proofOfOwnership =
        typeof req.body?.proofOfOwnership === 'string'
          ? req.body.proofOfOwnership.trim().slice(0, 600)
          : '';
      const proofFileName =
        typeof req.body?.proofFileName === 'string' && req.body.proofFileName.trim()
          ? req.body.proofFileName.trim().slice(0, 160)
          : undefined;

      const draftClaim: ShopClaimRecord = {
        id: `claim-${Date.now()}`,
        shopSlug: targetShop.slug,
        shopName: targetShop.name,
        district: targetShop.district,
        ownerName,
        workEmail,
        phone,
        proofOfOwnership: proofOfOwnership || 'Draft saved — finish ownership proof before submitting.',
        proofFileName,
        status: 'draft',
        createdAt: nowDate,
        updatedAt: nowDate,
      };
      shopClaimsStore.unshift(draftClaim);
      res.status(201).json({ claim: draftClaim });
      return;
    }

    const parsed = ownerClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid shop claim payload.' });
      return;
    }

    const claim: ShopClaimRecord = {
      id: `claim-${Date.now()}`,
      shopSlug: targetShop.slug,
      shopName: targetShop.name,
      district: targetShop.district,
      ownerName: parsed.data.ownerName,
      workEmail: parsed.data.workEmail,
      phone: parsed.data.phone,
      proofOfOwnership: parsed.data.proofOfOwnership,
      proofFileName: parsed.data.proofFileName || undefined,
      status: 'submitted',
      reviewerNote: 'Received and queued for Ho Chi Minh City operations review.',
      createdAt: nowDate,
      updatedAt: nowDate,
    };
    shopClaimsStore.unshift(claim);
    ownerActivityStore.unshift({
      id: `oact-${Date.now()}`,
      type: 'claim',
      shopSlug: targetShop.slug,
      shopName: targetShop.name,
      summary: `Submitted ownership claim for ${targetShop.name}.`,
      actor: parsed.data.ownerName,
      createdAt: nowDate,
    });
    res.status(201).json({ claim });
  });

  app.patch('/api/business/claims/:id', async (req, res) => {
    const principal = await authorizeAuthenticated(req, res, 'shop_owner');
    if (!principal) return;
    const claim = shopClaimsStore.find((c) => c.id === req.params.id);
    if (!claim) {
      res.status(404).json({ error: 'Shop claim not found.' });
      return;
    }
    if (
      principal.source === 'supabase' &&
      !hasAnyRole(principal, ['admin']) &&
      claim.workEmail.trim().toLowerCase() !== principal.email.trim().toLowerCase()
    ) {
      res.status(403).json({ error: 'You can only edit your own shop claim.' });
      return;
    }
    if (!['draft', 'needs_more_info', 'rejected'].includes(claim.status)) {
      res.status(400).json({ error: 'Only Draft, Rejected, or Needs More Information claims can be edited.' });
      return;
    }

    const saveAsDraft = Boolean(req.body?.saveAsDraft);
    const nowDate = new Date().toISOString().slice(0, 10);

    if (saveAsDraft) {
      if (typeof req.body?.ownerName === 'string' && req.body.ownerName.trim()) {
        claim.ownerName = req.body.ownerName.trim().slice(0, 100);
      }
      if (typeof req.body?.workEmail === 'string') {
        claim.workEmail = req.body.workEmail.trim().slice(0, 120);
      }
      if (typeof req.body?.phone === 'string') {
        claim.phone = req.body.phone.trim().slice(0, 24);
      }
      if (typeof req.body?.proofOfOwnership === 'string') {
        claim.proofOfOwnership = req.body.proofOfOwnership.trim().slice(0, 600);
      }
      if (typeof req.body?.proofFileName === 'string') {
        claim.proofFileName = req.body.proofFileName.trim().slice(0, 160) || undefined;
      }
      claim.status = 'draft';
      claim.updatedAt = nowDate;
      res.json({ claim });
      return;
    }

    const parsed = ownerClaimSchema.safeParse({ ...req.body, shopSlug: claim.shopSlug });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid claim update.' });
      return;
    }

    claim.ownerName = parsed.data.ownerName;
    claim.workEmail = parsed.data.workEmail;
    claim.phone = parsed.data.phone;
    claim.proofOfOwnership = parsed.data.proofOfOwnership;
    claim.proofFileName = parsed.data.proofFileName || claim.proofFileName;
    claim.status = 'submitted';
    claim.reviewerNote = 'Updated ownership proof received and re-queued for verification.';
    claim.updatedAt = nowDate;
    res.json({ claim });
  });

  app.patch('/api/business/shops/:slug/profile', async (req, res) => {
    const principal = await authorizeBusiness(req, res);
    if (!principal) return;
    const shop = shopsStore.find((s) => s.slug === req.params.slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    if (!shop.isClaimed && !hasAnyRole(principal, ['admin'])) {
      res.status(403).json({
        error: 'This shop has not been claimed yet. Submit an ownership claim first.',
      });
      return;
    }
    if (shop.isClaimed && !canManageClaimedShop(principal, shop, shopClaimsStore)) {
      res.status(403).json({ error: 'You can only manage shops you own.' });
      return;
    }

    const parsed = ownerProfileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid storefront profile update.',
      });
      return;
    }

    const nowDate = new Date().toISOString().slice(0, 10);
    shop.description = parsed.data.description;
    shop.tagline = parsed.data.tagline;
    shop.instagramHandle = parsed.data.instagramHandle || undefined;
    shop.websiteUrl = parsed.data.websiteUrl || undefined;
    shop.phone = parsed.data.phone || undefined;
    shop.openingHours = parsed.data.openingHours;
    shop.photos = parsed.data.photos;
    shop.priceObservations = parsed.data.priceObservations.map((po) => ({
      ...po,
      observedAt: po.observedAt || nowDate,
    }));

    // Recompute summary VND range from price observations cleanly
    const mins = shop.priceObservations.map((p) => p.minVnd);
    const maxes = shop.priceObservations.map((p) => p.maxVnd);
    if (mins.length > 0 && maxes.length > 0) {
      shop.priceMinVnd = Math.min(...mins);
      shop.priceMaxVnd = Math.max(...maxes);
    }
    shop.updatedAt = nowDate;

    ownerActivityStore.unshift({
      id: `oact-${Date.now()}`,
      type: 'profile_update',
      shopSlug: shop.slug,
      shopName: shop.name,
      summary: `Updated storefront description, opening hours, and ${shop.priceObservations.length} VND price observation(s).`,
      actor: principal.displayName,
      createdAt: nowDate,
    });

    res.json({ shop });
  });

  app.post('/api/business/deals', async (req, res) => {
    const principal = await authorizeBusiness(req, res);
    if (!principal) return;
    const parsed = ownerDealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid deal payload.' });
      return;
    }
    const shop = shopsStore.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Managed shop not found.' });
      return;
    }
    if (!canManageClaimedShop(principal, shop, shopClaimsStore)) {
      res.status(403).json({ error: 'You can only manage shops you own.' });
      return;
    }
    const publishNow = Boolean(req.body?.publishNow);
    const nowDate = new Date().toISOString().slice(0, 10);
    const created: OwnerDeal = {
      id: `odeal-${Date.now()}`,
      shopSlug: shop.slug,
      shopName: shop.name,
      district: shop.district,
      title: parsed.data.title,
      summary: parsed.data.summary,
      terms: parsed.data.terms,
      bannerUrl: parsed.data.bannerUrl || undefined,
      startsAt: parsed.data.startsAt,
      endsAt: parsed.data.endsAt,
      status: publishNow ? 'published_demo' : 'draft',
      isDemoDeal: true,
      updatedAt: nowDate,
    };
    ownerDealsStore.unshift(created);
    ownerActivityStore.unshift({
      id: `oact-${Date.now()}`,
      type: 'deal',
      shopSlug: shop.slug,
      shopName: shop.name,
      summary: publishNow
        ? `Published DEMO deal "${created.title}".`
        : `Saved draft deal "${created.title}".`,
      actor: shop.name,
      createdAt: nowDate,
    });
    res.status(201).json({ deal: created });
  });

  app.patch('/api/business/deals/:id', async (req, res) => {
    const principal = await authorizeBusiness(req, res);
    if (!principal) return;
    const deal = ownerDealsStore.find((d) => d.id === req.params.id);
    if (!deal) {
      res.status(404).json({ error: 'Deal not found.' });
      return;
    }
    const parsed = ownerDealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid deal update.' });
      return;
    }
    const shop = shopsStore.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Managed shop not found.' });
      return;
    }
    const currentShop = shopsStore.find((s) => s.slug === deal.shopSlug);
    if (
      !currentShop ||
      !canManageClaimedShop(principal, currentShop, shopClaimsStore) ||
      !canManageClaimedShop(principal, shop, shopClaimsStore)
    ) {
      res.status(403).json({ error: 'You can only manage shops you own.' });
      return;
    }
    deal.shopSlug = shop.slug;
    deal.shopName = shop.name;
    deal.district = shop.district;
    deal.title = parsed.data.title;
    deal.summary = parsed.data.summary;
    deal.terms = parsed.data.terms;
    deal.bannerUrl = parsed.data.bannerUrl || undefined;
    deal.startsAt = parsed.data.startsAt;
    deal.endsAt = parsed.data.endsAt;
    deal.updatedAt = new Date().toISOString().slice(0, 10);
    res.json({ deal });
  });

  app.post('/api/business/deals/:id/status', async (req, res) => {
    const principal = await authorizeBusiness(req, res);
    if (!principal) return;
    const deal = ownerDealsStore.find((d) => d.id === req.params.id);
    if (!deal) {
      res.status(404).json({ error: 'Deal not found.' });
      return;
    }
    const dealShop = shopsStore.find((s) => s.slug === deal.shopSlug);
    if (!dealShop || !canManageClaimedShop(principal, dealShop, shopClaimsStore)) {
      res.status(403).json({ error: 'You can only manage shops you own.' });
      return;
    }
    const action = req.body?.action;
    if (action === 'publish_demo') deal.status = 'published_demo';
    else if (action === 'pause') deal.status = 'paused';
    else if (action === 'expire') deal.status = 'expired';
    else if (action === 'draft') deal.status = 'draft';
    else {
      res.status(400).json({ error: 'Action must be publish_demo, pause, expire, or draft.' });
      return;
    }
    deal.updatedAt = new Date().toISOString().slice(0, 10);
    ownerActivityStore.unshift({
      id: `oact-${Date.now()}`,
      type: 'deal',
      shopSlug: deal.shopSlug,
      shopName: deal.shopName,
      summary: `Updated deal "${deal.title}" status to ${deal.status.replace('_', ' ').toUpperCase()}.`,
      actor: deal.shopName,
      createdAt: deal.updatedAt,
    });
    res.json({ deal });
  });

  // Mount Vite middleware in dev or serve static production build
  if (!options.disableVite) {
    if (env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(__dirname, 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const host = scoutInbox ? scoutInbox.bindHost : '0.0.0.0';
  return { app, env, host, scoutInbox };
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  createApp()
    .then(({ app, env, host }) => {
      app.listen(env.PORT, host, () => {
        console.log(`LOCALFIT server listening on http://${host}:${env.PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start LOCALFIT server:', err);
      process.exit(1);
    });
}
