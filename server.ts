import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getSafePublicConfig,
  getServerEnv,
  isServerDemoAdminAllowed,
  isServerExternalIntegrationsEnabled,
} from './server/env';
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
  INITIAL_POINTS_LEDGER,
  INITIAL_REWARD_LEDGER,
  INITIAL_SUBMISSIONS,
} from './server/data/hcmcSeed';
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
  canReviewSubmission,
  reviewSchema,
  shopEditSuggestionSchema,
  shopReportSchema,
  shopSubmissionSchema,
} from './src/lib/validators';
import type { Checkin, CheckinComment, GeocodeResult, Review, ShopCategorySlug, ShopSubmission } from './src/types/domain';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createApp() {
  const env = getServerEnv();
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // In-memory runtime stores for UI/UX preview while external Supabase is paused
  const submissionsStore: ShopSubmission[] = [...INITIAL_SUBMISSIONS];
  const checkinsStore: Checkin[] = HCMC_CHECKINS.map((c) => sanitizePublicCheckin(c as Checkin & Record<string, unknown>));
  const checkinReportsStore: Array<{
    id: string;
    checkinId: string;
    reason: string;
    details: string;
    reportedBy: string;
    createdAt: string;
  }> = [];
  const reviewsStore: Review[] = [...HCMC_REVIEWS];
  const reportsStore: Array<{
    id: string;
    shopSlug: string;
    reason: string;
    details: string;
    reportedBy: string;
    createdAt: string;
  }> = [];
  const editSuggestionsStore: Array<{
    id: string;
    shopSlug: string;
    field: string;
    proposedValue: string;
    note: string;
    submittedBy: string;
    createdAt: string;
  }> = [];

  // Health & safe config status (never returns keys)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      ...getSafePublicConfig(env),
      shopCount: HCMC_SHOPS.length,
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

  // Public shop directory & spatial filter
  app.get('/api/shops', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const category = typeof req.query.category === 'string' ? (req.query.category as ShopCategorySlug | 'all') : 'all';
    const style = typeof req.query.style === 'string' ? req.query.style : 'all';
    const area = typeof req.query.area === 'string' ? req.query.area : 'all';
    const priceTier = typeof req.query.priceTier === 'string' ? (req.query.priceTier as PriceFilterValue) : 'all';

    const shops = filterShops(HCMC_SHOPS, {
      query: q,
      category,
      style,
      area,
      priceTier,
    });

    res.json({ shops, total: shops.length });
  });

  app.get('/api/shops/:slug', (req, res) => {
    const slug = req.params.slug;
    const shop = HCMC_SHOPS.find((item) => item.slug === slug);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }

    const reviews = reviewsStore.filter((r) => r.shopSlug === shop.slug);
    const checkins = checkinsStore.filter((c) => c.shopSlug === shop.slug);
    const relatedShops = selectSimilarShops(shop, HCMC_SHOPS, 3).map((item) => item.shop);
    const activeDeal = HCMC_DEALS.find((d) => d.shopSlug === shop.slug) ?? null;

    res.json({ shop, reviews, checkins, relatedShops, activeDeal });
  });

  app.post('/api/shops/:slug/report', (req, res) => {
    const slug = req.params.slug;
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

    const reportedBy =
      typeof req.body?.reportedBy === 'string' && req.body.reportedBy.trim()
        ? req.body.reportedBy.trim().slice(0, 60)
        : 'Saigon Explorer';

    const report = {
      id: `rep-${Date.now()}`,
      shopSlug: slug,
      reason: parsed.data.reason,
      details: parsed.data.details,
      reportedBy,
      createdAt: new Date().toISOString(),
    };
    reportsStore.unshift(report);
    res.status(201).json({ report });
  });

  app.post('/api/shops/:slug/suggest-edit', (req, res) => {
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

    const submittedBy =
      typeof req.body?.submittedBy === 'string' && req.body.submittedBy.trim()
        ? req.body.submittedBy.trim().slice(0, 60)
        : 'Saigon Explorer';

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

  app.get('/api/deals', (_req, res) => {
    res.json({ deals: HCMC_DEALS });
  });

  app.get('/api/checkins', (_req, res) => {
    res.json({
      checkins: checkinsStore.map((item) =>
        sanitizePublicCheckin(item as Checkin & Record<string, unknown>)
      ),
    });
  });

  app.post('/api/checkins', (req, res) => {
    const parsed = createCheckinPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid check-in payload.' });
      return;
    }

    const shop = HCMC_SHOPS.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Target shop not found.' });
      return;
    }

    const userId =
      typeof req.body.userId === 'string' && req.body.userId.trim()
        ? req.body.userId.trim().slice(0, 60)
        : 'user-guest';
    const userName =
      typeof req.body.userName === 'string' && req.body.userName.trim()
        ? req.body.userName.trim().slice(0, 60)
        : 'Saigon Explorer';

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

  app.post('/api/checkins/:id/like', (req, res) => {
    const checkin = checkinsStore.find((c) => c.id === req.params.id);
    if (!checkin) {
      res.status(404).json({ error: 'Check-in not found.' });
      return;
    }
    const delta = req.body?.liked === false ? -1 : 1;
    checkin.likesCount = Math.max(0, checkin.likesCount + delta);
    res.json({ checkin: sanitizePublicCheckin(checkin as Checkin & Record<string, unknown>) });
  });

  app.post('/api/checkins/:id/comments', (req, res) => {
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

    const userName =
      typeof req.body?.userName === 'string' && req.body.userName.trim()
        ? req.body.userName.trim().slice(0, 60)
        : 'Saigon Explorer';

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

  app.post('/api/checkins/:id/report', (req, res) => {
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

    const reportedBy =
      typeof req.body?.reportedBy === 'string' && req.body.reportedBy.trim()
        ? req.body.reportedBy.trim().slice(0, 60)
        : 'Saigon Explorer';

    const report = {
      id: `chkrep-${Date.now()}`,
      checkinId: checkin.id,
      reason: parsed.data.reason,
      details: parsed.data.details,
      reportedBy,
      createdAt: new Date().toISOString(),
    };
    checkinReportsStore.unshift(report);
    res.status(201).json({ report });
  });

  app.post('/api/reviews', (req, res) => {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid review payload.' });
      return;
    }

    const shop = HCMC_SHOPS.find((s) => s.slug === parsed.data.shopSlug);
    if (!shop) {
      res.status(404).json({ error: 'Target shop not found.' });
      return;
    }

    const userName =
      typeof req.body.userName === 'string' && req.body.userName.trim()
        ? req.body.userName.trim().slice(0, 60)
        : 'Saigon Explorer';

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
  app.get('/api/submissions', (_req, res) => {
    res.json({ submissions: submissionsStore });
  });

  app.post('/api/submissions', (req, res) => {
    const parsed = shopSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid shop submission.' });
      return;
    }

    const submittedBy =
      typeof req.body.submittedBy === 'string' && req.body.submittedBy.trim()
        ? req.body.submittedBy.trim()
        : 'user-contributor-01';
    const submittedByName =
      typeof req.body.submittedByName === 'string' && req.body.submittedByName.trim()
        ? req.body.submittedByName.trim().slice(0, 60)
        : 'Community Contributor';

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
  app.post('/api/admin/submissions/:id/review', (req, res) => {
    if (!isServerDemoAdminAllowed(env) && !req.headers.authorization?.startsWith('Bearer ')) {
      res.status(403).json({
        error: 'Demo admin simulation is disabled in production. Authenticated staff credentials are required.',
      });
      return;
    }

    const submission = submissionsStore.find((item) => item.id === req.params.id);
    if (!submission) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    const decision = req.body?.decision;
    if (!['approved', 'rejected', 'needs_changes'].includes(decision)) {
      res.status(400).json({ error: 'Invalid review decision.' });
      return;
    }

    const reviewerId = typeof req.body?.reviewerId === 'string' ? req.body.reviewerId.trim() : '';
    const reviewerRole = typeof req.body?.reviewerRole === 'string' ? req.body.reviewerRole.trim() : '';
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

  // Contributor & Admin overview endpoints
  app.get('/api/contributor/overview', (_req, res) => {
    res.json({
      campaigns: HCMC_CAMPAIGNS,
      tasks: HCMC_TASKS,
      submissions: submissionsStore,
      pointsLedger: INITIAL_POINTS_LEDGER,
      rewardLedger: INITIAL_REWARD_LEDGER,
    });
  });

  app.get('/api/admin/overview', (_req, res) => {
    const pendingSubmissions = submissionsStore.filter(
      (s) => s.status === 'pending' || s.status === 'in_review'
    ).length;

    res.json({
      metrics: {
        totalShops: HCMC_SHOPS.length,
        verifiedShops: HCMC_SHOPS.filter((s) => s.isVerified).length,
        pendingSubmissions,
        activeCampaigns: HCMC_CAMPAIGNS.filter((c) => c.status === 'active').length,
        totalCheckins: checkinsStore.length,
      },
      submissions: submissionsStore,
      campaigns: HCMC_CAMPAIGNS,
      dataQualityIssues: [
        {
          id: 'dq-01',
          shopSlug: 'phan-xich-long-thrift-club',
          shopName: 'PXL Thrift Club',
          severity: 'medium',
          issue: 'Unverified listing: missing storefront GPS photo confirmation and price audit older than 30 days.',
          lastChecked: '2026-11-27',
        },
        {
          id: 'dq-02',
          shopSlug: 'hem-vo-van-tan-resale',
          shopName: 'Hem 214 Archive Resale',
          severity: 'low',
          issue: 'Alley entrance cue missing Vietnamese/English stair access note.',
          lastChecked: '2026-11-25',
        },
      ],
      pointsLedger: INITIAL_POINTS_LEDGER,
      rewardLedger: INITIAL_REWARD_LEDGER,
    });
  });

  // Mount Vite middleware in dev or serve static production build
  if (env.NODE_ENV !== 'production') {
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

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`LOCALFIT server listening on http://0.0.0.0:${env.PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start LOCALFIT server:', err);
  process.exit(1);
});
