import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { HCMC_AREAS, HCMC_CATEGORIES } from './data/hcmcSeed';
import { normalizeVietnameseSearch } from '../src/lib/searchEngine';
import type { Shop } from '../src/types/domain';
import {
  buildPublishedPhotos,
  computeDraftContentHash,
  derivePriceTier,
  detectDuplicateShop,
  findExistingDraftMatch,
  hashStaffPassword,
  isHttpsRequest,
  isRequestOnTrustedEndpoint,
  isValidPersistentImageUrl,
  migrateLegacyStoreFile,
  resolveScoutConfig,
  scoutBulkSyncPayloadSchema,
  scoutDraftEditSchema,
  scoutDraftPayloadSchema,
  scoutMediaUploadSchema,
  timingSafeSecretMatch,
  verifyMagicBytes,
  verifyStaffPassword,
  type DuplicateMatch,
  type ScoutConfig,
  type ScoutDraftData,
  type ScoutDraftRecord,
  type ScoutInboxStoreFile,
  type ScoutIntegrationMode,
  type ScoutSyncHistoryEntry,
  type ScoutSyncType,
} from './scoutProtocol';

interface StaffSession {
  token: string;
  email: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_HISTORY_ENTRIES = 120;
const MAX_MEDIA_BYTES = 2 * 1024 * 1024; // 2 MB compressed image cap

const desktopDraftFields = z.object({
  photos: z.array(z.object({
    content: z.string().min(20).max(640_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    source: z.string().max(1600),
    alt: z.string().max(180).optional(),
    attribution: z.string().max(180).optional(),
  })).max(4).default([]),
  price: z.object({
    minVnd: z.number().int().min(1).max(100_000_000),
    maxVnd: z.number().int().min(1).max(100_000_000),
    source: z.string().max(1600),
  }).optional(),
});

function prepareDesktopPhotos(photos: z.infer<typeof desktopDraftFields>['photos'], shopName: unknown) {
  const result = new Map<string, { bytes: Buffer; image: NonNullable<ScoutDraftData['images']>[number] }>();
  for (const photo of photos) {
    const bytes = Buffer.from(photo.content, 'base64');
    if (bytes.toString('base64') !== photo.content || bytes.length < 20 || bytes.length > 480_000 ||
        !verifyMagicBytes(bytes, 'image/webp') || bytes.readUInt32LE(4) + 8 !== bytes.length) return null;
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (result.has(sha256)) continue;
    const id = [sha256.slice(0, 8), sha256.slice(8, 12), sha256.slice(12, 16),
      sha256.slice(16, 20), sha256.slice(20, 32)].join('-');
    const alt = photo.alt?.trim() || '';
    result.set(sha256, { bytes, image: {
      id, url: '/api/scout/media/' + id + '.webp',
      alt: alt.length >= 2 ? alt : String(shopName || 'Scout shop'),
      caption: photo.attribution, sourceUrl: photo.source, usageRights: 'scout_reviewed',
      sha256, isPrimary: result.size === 0,
    } });
  }
  return [...result.values()];
}

const MIME_TO_EXT: Record<'image/jpeg' | 'image/png' | 'image/webp', string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const staffLoginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(160),
});

const rejectSchema = z.object({
  updatedAt: z.string().min(4),
  reason: z.string().trim().min(3).max(400),
});

const bulkPublishSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        updatedAt: z.string().min(4),
      })
    )
    .min(1)
    .max(50),
});

export interface ScoutInboxHandle {
  router: Router;
  publishedSlugs: Set<string>;
  mode: ScoutIntegrationMode;
  bindHost: '127.0.0.1' | '0.0.0.0';
  syncPublishedShopUpdate: (shop: Shop) => void;
}

function extractBearerToken(req: Request): string {
  const header = req.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

export function createScoutInbox(
  shops: Shop[],
  rawEnv: NodeJS.ProcessEnv = process.env
): ScoutInboxHandle | null {
  const config: ScoutConfig | null = resolveScoutConfig(rawEnv);
  if (!config) return null;

  const targetFile = path.resolve(config.dataFile);
  const mediaDir = path.resolve(
    config.mediaDir || path.join(path.dirname(targetFile), 'scout-media')
  );
  const desktopMediaDir = path.join(mediaDir, 'desktop');
  mkdirSync(path.dirname(targetFile), { recursive: true });
  mkdirSync(mediaDir, { recursive: true });

  // Load & migrate existing store (preserving 100% of legacy pilot data)
  let store: ScoutInboxStoreFile = existsSync(targetFile)
    ? migrateLegacyStoreFile(JSON.parse(readFileSync(targetFile, 'utf8')))
    : { version: 2, drafts: [], syncHistory: [], retryQueue: [] };

  const publishedSlugs = new Set<string>();
  const existingShopIds = new Set(shops.map((s) => s.id));
  const existingShopSlugs = new Set(shops.map((s) => s.slug));

  for (const entry of store.drafts) {
    if (entry.published) {
      publishedSlugs.add(entry.published.slug);
      if (!existingShopIds.has(entry.published.id) && !existingShopSlugs.has(entry.published.slug)) {
        shops.unshift(entry.published);
        existingShopIds.add(entry.published.id);
        existingShopSlugs.add(entry.published.slug);
      }
    }
  }

  // Track uploaded media hashes so duplicate compressed images reuse existing persistent file
  const mediaHashIndex = new Map<string, string>();
  const sessions = new Map<string, StaffSession>();

  function persist(next: ScoutInboxStoreFile) {
    mkdirSync(path.dirname(targetFile), { recursive: true });
    const temporary = `${targetFile}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(next, null, 2), { flag: 'wx', mode: 0o600 });
      renameSync(temporary, targetFile);
    } finally {
      rmSync(temporary, { force: true });
    }
    store = next;
  }

  function pruneExpiredSessions() {
    const now = Date.now();
    for (const [token, session] of sessions.entries()) {
      if (session.expiresAt <= now) {
        sessions.delete(token);
      }
    }
  }

  function hasConfiguredStaffAuth(): boolean {
    return Boolean(config!.staffAdminPassword || store.staffAdmin);
  }

  function createSession(email: string): StaffSession {
    pruneExpiredSessions();
    const now = Date.now();
    const token = `stf_${randomBytes(32).toString('hex')}`;
    const session: StaffSession = {
      token,
      email,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    sessions.set(token, session);
    return session;
  }

  function verifyScoutTransport(req: Request, res: Response): boolean {
    if (config!.requireHttps && !isHttpsRequest(req)) {
      res.status(403).json({
        error: 'Production Scout synchronization requires HTTPS transport.',
      });
      return false;
    }
    if (!isRequestOnTrustedEndpoint(req, config!.trustedEndpoints)) {
      res.status(403).json({
        error: 'Request host is not an explicitly configured trusted LOCALFIT endpoint.',
      });
      return false;
    }
    return true;
  }

  function verifyScoutImportCredential(req: Request, res: Response): boolean {
    if (!verifyScoutTransport(req, res)) return false;
    const token = extractBearerToken(req);
    if (!timingSafeSecretMatch(token, config!.importKey)) {
      res.status(401).json({ error: 'Invalid or missing Scout import credential.' });
      return false;
    }
    return true;
  }

  function authenticateStaff(
    req: Request
  ): { ok: true; actor: string; authMethod: 'staff_session' | 'local_review_key' } | { ok: false } {
    pruneExpiredSessions();
    const token = extractBearerToken(req);
    if (!token) return { ok: false };

    const session = sessions.get(token);
    if (session && session.expiresAt > Date.now()) {
      return { ok: true, actor: session.email, authMethod: 'staff_session' };
    }

    // Local pilot review key is ONLY allowed in local mode (strictly disabled in production)
    if (config!.mode === 'local' && config!.reviewKey && timingSafeSecretMatch(token, config!.reviewKey)) {
      return { ok: true, actor: 'local-pilot-reviewer', authMethod: 'local_review_key' };
    }

    return { ok: false };
  }

  function requireStaff(req: Request, res: Response): { actor: string; authMethod: string } | null {
    const auth = authenticateStaff(req);
    if (!auth.ok) {
      res.status(401).json({
        error:
          config!.mode === 'production'
            ? 'Authenticated staff session is required.'
            : 'Invalid staff session or local review key.',
      });
      return null;
    }
    return auth;
  }

  function validateImagesForMode(data: ScoutDraftData): string | null {
    for (const img of data.images || []) {
      const check = isValidPersistentImageUrl(img.url, {
        mode: config!.mode,
        trustedMediaHosts: config!.trustedMediaHosts,
      });
      if (!check.ok) {
        return `Image "${img.alt}" rejected: ${check.reason}`;
      }
    }
    return null;
  }

  function computeCounts() {
    let pending = 0;
    let published = 0;
    let rejected = 0;
    for (const d of store.drafts) {
      if (d.status === 'published' || d.published) published += 1;
      else if (d.status === 'rejected') rejected += 1;
      else pending += 1;
    }
    const retryQueued = store.retryQueue.filter((q) => q.status === 'queued').length;
    return { pending, published, rejected, retryQueued };
  }

  function computeConnectionStatus(): 'connected' | 'idle' | 'offline_catalog_ready' {
    const latestTs = store.lastScoutHeartbeatAt || store.syncHistory[0]?.receivedAt;
    if (!latestTs) return 'offline_catalog_ready';
    const ageMs = Date.now() - new Date(latestTs).getTime();
    if (ageMs < 5 * 60 * 1000) return 'connected';
    if (ageMs < 60 * 60 * 1000) return 'idle';
    return 'offline_catalog_ready';
  }

  function ingestValidatedDraft(
    data: ScoutDraftData,
    nowIso: string
  ): {
    outcome: 'created' | 'updated' | 'unchanged' | 'duplicate_published';
    draft: ScoutDraftRecord;
    slug?: string;
    message?: string;
  } {
    const computedHash = data.contentHash || computeDraftContentHash(data);
    const existing = findExistingDraftMatch(data, store.drafts);

    if (existing) {
      if (existing.published || existing.status === 'published') {
        return {
          outcome: 'duplicate_published',
          draft: existing,
          slug: existing.published?.slug,
          message: 'Store is already published; incremental update skipped to protect live catalog.',
        };
      }

      if (existing.contentHash === computedHash && existing.status === 'pending') {
        const untouched: ScoutDraftRecord = {
          ...existing,
          lastSyncedAt: nowIso,
          syncCount: existing.syncCount + 1,
        };
        store.drafts = [untouched, ...store.drafts.filter((d) => d.id !== existing.id)];
        return {
          outcome: 'unchanged',
          draft: untouched,
          message: 'No field changes detected since previous sync.',
        };
      }

      const updated: ScoutDraftRecord = {
        ...existing,
        status: 'pending',
        data,
        contentHash: computedHash,
        syncCount: existing.syncCount + 1,
        updatedAt: nowIso,
        lastSyncedAt: nowIso,
        rejectedAt: undefined,
        rejectedBy: undefined,
        rejectionReason: undefined,
      };
      store.drafts = [updated, ...store.drafts.filter((d) => d.id !== existing.id)];
      return {
        outcome: 'updated',
        draft: updated,
        message: 'Existing pending draft updated incrementally.',
      };
    }

    // Check if an identical shop already exists in the published catalog
    const catalogDup = detectDuplicateShop(data, shops);
    const created: ScoutDraftRecord = {
      id: randomUUID(),
      status: 'pending',
      data,
      contentHash: computedHash,
      syncCount: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSyncedAt: nowIso,
    };
    store.drafts = [created, ...store.drafts];
    return {
      outcome: 'created',
      draft: created,
      message: catalogDup
        ? `Draft queued for manual review (possible duplicate of ${catalogDup.shopName}).`
        : 'Draft queued for staff review.',
    };
  }

  function resolveRetryQueueForScoutId(scoutId: string, nowIso: string) {
    for (const item of store.retryQueue) {
      if (item.scoutId === scoutId && item.status === 'queued') {
        item.status = 'resolved';
        item.updatedAt = nowIso;
      }
    }
  }

  function enqueueRetryItem(batchId: string, scoutId: string, reason: string, nowIso: string) {
    const existing = store.retryQueue.find(
      (item) => item.scoutId === scoutId && item.status === 'queued'
    );
    if (existing) {
      existing.attempts += 1;
      existing.reason = reason;
      existing.batchId = batchId;
      existing.updatedAt = nowIso;
    } else {
      store.retryQueue.unshift({
        id: `retry-${randomUUID().slice(0, 8)}`,
        batchId,
        scoutId,
        reason,
        attempts: 1,
        status: 'queued',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    store.retryQueue = store.retryQueue.slice(0, 200);
  }

  function publishDraftRecord(
    entry: ScoutDraftRecord,
    actor: string
  ): { ok: true; shop: Shop } | { ok: false; status: number; error: string } {
    if (entry.published) {
      return { ok: true, shop: entry.published };
    }
    const input = entry.data;
    const dup = detectDuplicateShop(input, shops);
    if (dup) {
      return {
        ok: false,
        status: 409,
        error: `Possible duplicate of existing shop "${dup.shopName}" (${dup.reason}). Review manually before publishing.`,
      };
    }

    const imgErr = validateImagesForMode(input);
    if (imgErr) {
      return { ok: false, status: 400, error: imgErr };
    }

    const now = new Date().toISOString();
    const nameSlug = normalizeVietnameseSearch(input.name)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const category = HCMC_CATEGORIES.find((item) => item.slug === input.categorySlug);
    const district = input.location.district || 'Ho Chi Minh City';
    const area = HCMC_AREAS.find(
      (item) => normalizeVietnameseSearch(item.district) === normalizeVietnameseSearch(district)
    );

    const priceMinVnd = input.priceMinVnd ?? 0;
    const priceMaxVnd = input.priceMaxVnd ?? 0;
    const priceUnknown =
      input.priceUnknown !== undefined ? input.priceUnknown : priceMinVnd === 0 && priceMaxVnd === 0;

    const shop: Shop = {
      id: entry.id,
      slug: `${nameSlug || 'localfit-shop'}-${entry.id.slice(0, 8)}`,
      name: input.branchLabel && !input.name.toLowerCase().includes(input.branchLabel.toLowerCase())
        ? `${input.name} — ${input.branchLabel}`
        : input.name,
      tagline: input.tagline || (input.branchLabel ? `${input.branchLabel} branch` : ''),
      description: input.description || '',
      categorySlug: input.categorySlug,
      categoryName: category?.name || input.categorySlug,
      styleSlugs: input.styleSlugs || [],
      areaSlug: area?.slug || normalizeVietnameseSearch(district).replace(/[^a-z0-9]+/g, '-'),
      district,
      city: 'Ho Chi Minh City',
      address: input.location.address,
      lat: input.location.lat,
      lng: input.location.lng,
      phone: input.phone,
      websiteUrl: input.website,
      instagramHandle: input.instagramHandle,
      socialLinks: input.socials.map(({ platform, url }) => ({ platform, url })),
      isVerified: input.location.precision === 'exact_storefront',
      isClaimed: false,
      status: 'published',
      priceTier: derivePriceTier(priceMinVnd, priceMaxVnd, priceUnknown),
      priceMinVnd,
      priceMaxVnd,
      priceUnknown,
      photos: buildPublishedPhotos(input.images, input.name),
      openingHours: [],
      openingHoursRaw: input.openingHoursRaw,
      priceObservations: [],
      ratingAvg: 0,
      reviewCount: 0,
      checkinCount: 0,
      saveCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    store.drafts = store.drafts.map((draft) =>
      draft.id === entry.id
        ? {
            ...entry,
            status: 'published',
            published: shop,
            publishedAt: now,
            publishedBy: actor,
            updatedAt: now,
          }
        : draft
    );
    persist(store);
    shops.unshift(shop);
    publishedSlugs.add(shop.slug);
    return { ok: true, shop };
  }

  function decorateDraft(entry: ScoutDraftRecord): ScoutDraftRecord & {
    duplicate: string | null;
    duplicateInfo: DuplicateMatch | null;
  } {
    const dup = entry.published || entry.status === 'published' ? null : detectDuplicateShop(entry.data, shops);
    return {
      ...entry,
      duplicate: dup?.slug || null,
      duplicateInfo: dup,
    };
  }

  function syncPublishedShopUpdate(updatedShop: Shop) {
    if (!publishedSlugs.has(updatedShop.slug)) return;
    let changed = false;
    const nextDrafts = store.drafts.map((draft) => {
      if (draft.published?.slug === updatedShop.slug) {
        changed = true;
        return { ...draft, published: { ...updatedShop } };
      }
      return draft;
    });
    if (changed) {
      persist({ ...store, drafts: nextDrafts });
    }
  }

  const router = Router();

  // =========================================================================
  // 1. PUBLIC NON-SECRET STATUS & PERSISTENT MEDIA SERVING
  // =========================================================================

  router.get('/status', (req, res) => {
    const counts = computeCounts();
    res.set('Cache-Control', 'no-store');
    return res.json({
      enabled: true,
      importAuthorized: timingSafeSecretMatch(extractBearerToken(req), config.importKey) &&
        (!config.requireHttps || isHttpsRequest(req)) && isRequestOnTrustedEndpoint(req, config.trustedEndpoints),
      mode: config.mode,
      requireHttps: config.requireHttps,
      trustedEndpointsConfigured: config.trustedEndpoints.length > 0,
      trustedMediaHostsConfigured: config.trustedMediaHosts.length > 0,
      localKeyAllowed: config.mode === 'local',
      staffSetupRequired: config.mode === 'local' && !hasConfiguredStaffAuth(),
      connectionStatus: computeConnectionStatus(),
      lastScoutHeartbeatAt: store.lastScoutHeartbeatAt || null,
      lastSyncAt: store.syncHistory[0]?.receivedAt || null,
      counts,
    });
  });

  // Public persistent media asset endpoint (works 100% when Scout is offline)
  router.get('/media/:filename', (req, res) => {
    const filename = req.params.filename || '';
    if (!/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/i.test(filename)) {
      return res.status(400).json({ error: 'Invalid media asset identifier.' });
    }
    const desktopPhoto = path.join(desktopMediaDir, filename);
    if (existsSync(desktopPhoto)) {
      const url = '/api/scout/media/' + filename;
      const isPublished = store.drafts.some((entry) => entry.published?.photos.some((photo) => photo.url === url));
      if (!isPublished && !authenticateStaff(req).ok) return res.sendStatus(404);
      res.set({ 'Cache-Control': isPublished ? 'public, max-age=31536000, immutable' : 'private, no-store',
        'X-Content-Type-Options': 'nosniff' });
      return res.type('image/webp').sendFile(desktopPhoto);
    }
    const resolved = path.resolve(mediaDir, filename);
    if (!resolved.startsWith(mediaDir + path.sep) || !existsSync(resolved)) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }
    const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolved);
  });

  // =========================================================================
  // 2. REAL STAFF AUTHENTICATION (Production-ready + Local Pilot fallback)
  // =========================================================================

  router.get('/staff/session', (req, res) => {
    const auth = authenticateStaff(req);
    return res.json({
      mode: config.mode,
      authenticated: auth.ok,
      staffEmail: auth.ok ? auth.actor : null,
      authMethod: auth.ok ? auth.authMethod : null,
      needsFirstRunSetup: !hasConfiguredStaffAuth(),
      localKeyAllowed: config.mode === 'local',
    });
  });

  router.post('/staff/setup', (req, res) => {
    if (config.mode === 'production') return res.status(403).json({ error: 'Configure staff credentials on the server.' });
    if (hasConfiguredStaffAuth()) {
      return res.status(409).json({
        error: 'Staff admin account is already configured. Please sign in instead.',
      });
    }
    const parsed = staffLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Provide a valid staff email and password (min 8 characters).',
      });
    }
    const email = parsed.data.email.toLowerCase();
    const { salt, hash } = hashStaffPassword(parsed.data.password);
    const now = new Date().toISOString();
    persist({
      ...store,
      staffAdmin: {
        email,
        salt,
        passwordHash: hash,
        createdAt: now,
      },
    });
    const session = createSession(email);
    return res.status(201).json({
      token: session.token,
      email: session.email,
      expiresAt: new Date(session.expiresAt).toISOString(),
    });
  });

  router.post('/staff/login', (req, res) => {
    const parsed = staffLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }
    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    // Configured process.env password always overrides any claimed fallback hash
    if (config.staffAdminPassword) {
      const expectedEmail = config.staffAdminEmail || 'admin@localfit.vn';
      const emailMatches = timingSafeSecretMatch(email, expectedEmail);
      const passMatches = timingSafeSecretMatch(password, config.staffAdminPassword);
      if (!emailMatches || !passMatches) {
        return res.status(401).json({ error: 'Invalid staff credentials.' });
      }
      const session = createSession(expectedEmail);
      return res.json({
        token: session.token,
        email: session.email,
        expiresAt: new Date(session.expiresAt).toISOString(),
      });
    }

    if (!store.staffAdmin) {
      return res.status(412).json({
        error: 'First-run staff admin setup is required before signing in.',
        needsFirstRunSetup: true,
      });
    }

    const emailMatches = timingSafeSecretMatch(email, store.staffAdmin.email.toLowerCase());
    const passMatches = verifyStaffPassword(password, store.staffAdmin.salt, store.staffAdmin.passwordHash);
    if (!emailMatches || !passMatches) {
      return res.status(401).json({ error: 'Invalid staff credentials.' });
    }

    const session = createSession(store.staffAdmin.email);
    return res.json({
      token: session.token,
      email: session.email,
      expiresAt: new Date(session.expiresAt).toISOString(),
    });
  });

  router.post('/staff/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) sessions.delete(token);
    return res.json({ ok: true });
  });

  // =========================================================================
  // 3. SERVER-TO-SERVER SCOUT SYNCHRONIZATION ENDPOINTS (Import Key Only)
  // =========================================================================

  router.post('/sync/heartbeat', (req, res) => {
    if (!verifyScoutImportCredential(req, res)) return;
    const now = new Date().toISOString();
    persist({ ...store, lastScoutHeartbeatAt: now });
    return res.json({
      ok: true,
      mode: config.mode,
      serverTime: now,
      acceptedMediaEndpoint: '/api/scout/media',
      counts: computeCounts(),
    });
  });

  router.post('/media', (req, res) => {
    if (!verifyScoutImportCredential(req, res)) return;
    const parsed = scoutMediaUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return res.status(400).json({
        error: `Invalid media upload (${issue?.path.join('.') || 'body'}): ${issue?.message}`,
      });
    }

    const buffer = Buffer.from(parsed.data.base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_MEDIA_BYTES) {
      return res.status(400).json({
        error: `Compressed image size must be between 1 byte and ${MAX_MEDIA_BYTES} bytes.`,
      });
    }

    if (!verifyMagicBytes(buffer, parsed.data.mimeType)) {
      return res.status(400).json({
        error: 'Image binary header does not match declared MIME type.',
      });
    }

    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const existingFilename = mediaHashIndex.get(sha256);
    if (existingFilename && existsSync(path.resolve(mediaDir, existingFilename))) {
      return res.status(200).json({
        assetId: existingFilename.split('.')[0],
        url: `/api/scout/media/${existingFilename}`,
        sha256,
        sizeBytes: buffer.length,
        mimeType: parsed.data.mimeType,
        usageRights: parsed.data.usageRights,
        deduplicated: true,
      });
    }

    const assetId = randomUUID();
    const ext = MIME_TO_EXT[parsed.data.mimeType];
    const filename = `${assetId}.${ext}`;
    const targetPath = path.resolve(mediaDir, filename);
    if (!targetPath.startsWith(mediaDir + path.sep)) {
      return res.status(400).json({ error: 'Unsafe media storage path rejected.' });
    }

    writeFileSync(targetPath, buffer, { mode: 0o644 });
    mediaHashIndex.set(sha256, filename);

    return res.status(201).json({
      assetId,
      url: `/api/scout/media/${filename}`,
      sha256,
      sizeBytes: buffer.length,
      mimeType: parsed.data.mimeType,
      usageRights: parsed.data.usageRights,
      deduplicated: false,
    });
  });

  // Single-shop synchronization (backward compatible + upgraded)
  router.post('/drafts', (req, res) => {
    if (!verifyScoutImportCredential(req, res)) return;
    const now = new Date().toISOString();
    const batchId = req.get('x-scout-idempotency-key')?.trim() || `single-${randomUUID().slice(0, 8)}`;

    const desktop = desktopDraftFields.safeParse(req.body);
    if (!desktop.success) return res.status(400).json({ error: 'Invalid Scout Desktop photo or price data.' });
    const desktopPhotos = prepareDesktopPhotos(desktop.data.photos, req.body?.name);
    if (!desktopPhotos) return res.status(400).json({ error: 'Scout Desktop photos must contain valid WebP data.' });
    if (desktopPhotos.length && req.body.images?.length) {
      return res.status(400).json({ error: 'Send either Scout Desktop photos or persistent images.' });
    }
    const price = desktop.data.price;
    const parsed = scoutDraftPayloadSchema.safeParse({ ...req.body,
      ...(price && { priceMinVnd: price.minVnd, priceMaxVnd: price.maxVnd, priceSource: price.source }),
      ...(desktopPhotos.length && { images: desktopPhotos.map((item) => item.image) }),
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const errMsg = `Invalid draft payload (${issue?.path.join('.') || 'body'}): ${issue?.message}`;
      const rawScoutId = typeof req.body?.scoutId === 'string' ? req.body.scoutId : 'unknown';
      enqueueRetryItem(batchId, rawScoutId, errMsg, now);
      store.syncHistory.unshift({
        id: randomUUID(),
        batchId,
        syncType: 'single',
        receivedAt: now,
        retryAttempt: 0,
        totalItems: 1,
        createdCount: 0,
        updatedCount: 0,
        unchangedCount: 0,
        duplicateCount: 0,
        failedCount: 1,
        status: 'failed',
        itemResults: [{ scoutId: rawScoutId, outcome: 'failed', retryable: false, message: errMsg }],
      });
      store.syncHistory = store.syncHistory.slice(0, MAX_HISTORY_ENTRIES);
      persist(store);
      return res.status(400).json({ error: errMsg });
    }

    const imgErr = validateImagesForMode(parsed.data);
    if (imgErr) {
      enqueueRetryItem(batchId, parsed.data.scoutId, imgErr, now);
      persist(store);
      return res.status(400).json({ error: imgErr });
    }

    const previous = findExistingDraftMatch(parsed.data, store.drafts);
    if (desktopPhotos.length && !previous?.published) {
      mkdirSync(desktopMediaDir, { recursive: true });
      for (const { image, bytes } of desktopPhotos) {
        const target = path.join(desktopMediaDir, image.id + '.webp');
        if (existsSync(target)) continue;
        const temporary = target + '.' + randomUUID() + '.tmp';
        try {
          writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 });
          renameSync(temporary, target);
        } finally { rmSync(temporary, { force: true }); }
      }
    }
    const result = ingestValidatedDraft(parsed.data, now);
    resolveRetryQueueForScoutId(parsed.data.scoutId, now);

    const historyEntry: ScoutSyncHistoryEntry = {
      id: randomUUID(),
      batchId,
      syncType: parsed.data.brandGroupId ? 'multi_branch' : 'single',
      receivedAt: now,
      scoutVersion: req.get('x-scout-version')?.trim() || undefined,
      retryAttempt: Number(req.get('x-scout-retry-attempt') || 0) || 0,
      totalItems: 1,
      createdCount: result.outcome === 'created' ? 1 : 0,
      updatedCount: result.outcome === 'updated' ? 1 : 0,
      unchangedCount: result.outcome === 'unchanged' ? 1 : 0,
      duplicateCount: result.outcome === 'duplicate_published' ? 1 : 0,
      failedCount: 0,
      status: 'completed',
      itemResults: [
        {
          scoutId: parsed.data.scoutId,
          name: parsed.data.name,
          outcome: result.outcome,
          draftId: result.draft.id,
          slug: result.slug,
          message: result.message,
        },
      ],
    };

    store.syncHistory.unshift(historyEntry);
    store.syncHistory = store.syncHistory.slice(0, MAX_HISTORY_ENTRIES);
    store.lastScoutHeartbeatAt = now;
    persist(store);

    if (result.outcome === 'duplicate_published') {
      return res.status(200).json({
        id: result.draft.id,
        status: 'published',
        outcome: result.outcome,
        slug: result.slug,
        batchId,
      });
    }

    return res.status(result.outcome === 'created' ? 201 : 200).json({
      id: result.draft.id,
      status: 'draft',
      outcome: result.outcome,
      contentHash: result.draft.contentHash,
      batchId,
    });
  });

  // Bulk / Multi-Branch / Incremental synchronization
  router.post('/sync/bulk', (req, res) => {
    if (!verifyScoutImportCredential(req, res)) return;
    const parsedBatch = scoutBulkSyncPayloadSchema.safeParse(req.body);
    if (!parsedBatch.success) {
      const issue = parsedBatch.error.issues[0];
      return res.status(400).json({
        error: `Invalid bulk sync batch (${issue?.path.join('.') || 'body'}): ${issue?.message}`,
      });
    }

    const now = new Date().toISOString();
    const batchId =
      parsedBatch.data.batchId ||
      req.get('x-scout-idempotency-key')?.trim() ||
      `batch-${randomUUID().slice(0, 8)}`;

    const itemResults: ScoutSyncHistoryEntry['itemResults'] = [];
    let createdCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;

    for (const rawItem of parsedBatch.data.items) {
      const rawScoutId =
        rawItem && typeof rawItem === 'object' && typeof (rawItem as Record<string, unknown>).scoutId === 'string'
          ? String((rawItem as Record<string, unknown>).scoutId)
          : 'unknown';

      const parsedItem = scoutDraftPayloadSchema.safeParse(rawItem);
      if (!parsedItem.success) {
        const issue = parsedItem.error.issues[0];
        const msg = `Validation failed (${issue?.path.join('.') || 'item'}): ${issue?.message}`;
        failedCount += 1;
        enqueueRetryItem(batchId, rawScoutId, msg, now);
        itemResults.push({
          scoutId: rawScoutId,
          outcome: 'failed',
          retryable: false,
          message: msg,
        });
        continue;
      }

      const imgErr = validateImagesForMode(parsedItem.data);
      if (imgErr) {
        failedCount += 1;
        enqueueRetryItem(batchId, parsedItem.data.scoutId, imgErr, now);
        itemResults.push({
          scoutId: parsedItem.data.scoutId,
          name: parsedItem.data.name,
          outcome: 'failed',
          retryable: true,
          message: imgErr,
        });
        continue;
      }

      const ingested = ingestValidatedDraft(parsedItem.data, now);
      resolveRetryQueueForScoutId(parsedItem.data.scoutId, now);

      if (ingested.outcome === 'created') createdCount += 1;
      else if (ingested.outcome === 'updated') updatedCount += 1;
      else if (ingested.outcome === 'unchanged') unchangedCount += 1;
      else if (ingested.outcome === 'duplicate_published') duplicateCount += 1;

      itemResults.push({
        scoutId: parsedItem.data.scoutId,
        name: parsedItem.data.name,
        outcome: ingested.outcome,
        draftId: ingested.draft.id,
        slug: ingested.slug,
        message: ingested.message,
      });
    }

    const syncType: ScoutSyncType = parsedBatch.data.syncType;
    const status: ScoutSyncHistoryEntry['status'] =
      failedCount === 0 ? 'completed' : failedCount === parsedBatch.data.items.length ? 'failed' : 'partial';

    const historyEntry: ScoutSyncHistoryEntry = {
      id: randomUUID(),
      batchId,
      syncType,
      receivedAt: now,
      scoutVersion: parsedBatch.data.scoutVersion || req.get('x-scout-version')?.trim() || undefined,
      retryAttempt: parsedBatch.data.retryAttempt,
      totalItems: parsedBatch.data.items.length,
      createdCount,
      updatedCount,
      unchangedCount,
      duplicateCount,
      failedCount,
      status,
      itemResults,
    };

    store.syncHistory.unshift(historyEntry);
    store.syncHistory = store.syncHistory.slice(0, MAX_HISTORY_ENTRIES);
    store.lastScoutHeartbeatAt = now;
    persist(store);

    return res.status(failedCount === parsedBatch.data.items.length ? 400 : 200).json({
      batchId,
      status,
      syncType,
      summary: {
        totalItems: historyEntry.totalItems,
        createdCount,
        updatedCount,
        unchangedCount,
        duplicateCount,
        failedCount,
      },
      results: itemResults,
    });
  });

  // =========================================================================
  // 4. STAFF ADMIN REVIEW ENDPOINTS (Staff Session in Prod; Key also in Local)
  // =========================================================================

  router.get('/drafts', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    return res.json({
      mode: config.mode,
      actor: auth.actor,
      authMethod: auth.authMethod,
      connectionStatus: computeConnectionStatus(),
      lastScoutHeartbeatAt: store.lastScoutHeartbeatAt || null,
      counts: computeCounts(),
      drafts: store.drafts.map(decorateDraft),
      syncHistory: store.syncHistory.slice(0, 40),
      retryQueue: store.retryQueue.slice(0, 40),
    });
  });

  router.get('/sync/history', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    return res.json({
      mode: config.mode,
      connectionStatus: computeConnectionStatus(),
      lastScoutHeartbeatAt: store.lastScoutHeartbeatAt || null,
      counts: computeCounts(),
      syncHistory: store.syncHistory,
      retryQueue: store.retryQueue,
    });
  });

  router.patch('/drafts/:id', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    const entry = store.drafts.find((d) => d.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Draft not found.' });
    if (entry.published || entry.status === 'published') {
      return res.status(409).json({ error: 'Published shops must be edited in the main catalog.' });
    }
    const parsed = scoutDraftEditSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid draft edits.' });
    }
    if (parsed.data.updatedAt !== entry.updatedAt) {
      return res.status(409).json({ error: 'Draft changed since you loaded it. Reload before saving.' });
    }

    const approvedSet = parsed.data.approvedImageUrls ? new Set(parsed.data.approvedImageUrls) : null;
    const filteredImages = approvedSet
      ? (entry.data.images || []).filter((img) => approvedSet.has(img.url))
      : entry.data.images || [];

    const nextData: ScoutDraftData = {
      ...entry.data,
      name: parsed.data.name,
      tagline: parsed.data.tagline || undefined,
      description: parsed.data.description || undefined,
      categorySlug: parsed.data.categorySlug,
      branchLabel: parsed.data.branchLabel || undefined,
      priceMinVnd: parsed.data.priceMinVnd,
      priceMaxVnd: parsed.data.priceMaxVnd,
      priceSource: parsed.data.priceMinVnd === entry.data.priceMinVnd && parsed.data.priceMaxVnd === entry.data.priceMaxVnd
        ? entry.data.priceSource : undefined,
      priceUnknown:
        parsed.data.priceMinVnd === undefined && parsed.data.priceMaxVnd === undefined
          ? entry.data.priceUnknown
          : false,
      phone: parsed.data.phone || undefined,
      website: parsed.data.website || undefined,
      instagramHandle: parsed.data.instagramHandle || undefined,
      location: {
        ...entry.data.location,
        district: parsed.data.district,
        address: parsed.data.address,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
      },
      images: filteredImages,
    };

    const now = new Date().toISOString();
    const updatedEntry: ScoutDraftRecord = {
      ...entry,
      data: nextData,
      contentHash: computeDraftContentHash(nextData),
      updatedAt: now,
    };
    store.drafts = store.drafts.map((d) => (d.id === entry.id ? updatedEntry : d));
    persist(store);
    return res.json({ draft: decorateDraft(updatedEntry) });
  });

  router.post('/drafts/:id/publish', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    const entry = store.drafts.find((draft) => draft.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Draft not found.' });
    if (entry.published) return res.json({ shop: entry.published });
    if (req.body?.updatedAt !== entry.updatedAt) {
      return res.status(409).json({ error: 'Draft has changed. Reload before approving.' });
    }

    const result = publishDraftRecord(entry, auth.actor);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ shop: result.shop });
  });

  router.post('/drafts/:id/reject', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    const entry = store.drafts.find((draft) => draft.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Draft not found.' });
    if (entry.published || entry.status === 'published') {
      return res.status(409).json({ error: 'Cannot reject an already published shop.' });
    }
    const parsed = rejectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Rejection reason is required.' });
    }
    if (parsed.data.updatedAt !== entry.updatedAt) {
      return res.status(409).json({ error: 'Draft has changed. Reload before rejecting.' });
    }

    const now = new Date().toISOString();
    const updated: ScoutDraftRecord = {
      ...entry,
      status: 'rejected',
      rejectedAt: now,
      rejectedBy: auth.actor,
      rejectionReason: parsed.data.reason,
      updatedAt: now,
    };
    store.drafts = store.drafts.map((d) => (d.id === entry.id ? updated : d));
    persist(store);
    return res.json({ draft: decorateDraft(updated) });
  });

  router.post('/drafts/bulk-publish', (req, res) => {
    const auth = requireStaff(req, res);
    if (!auth) return;
    const parsed = bulkPublishSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide at least one pending draft to approve.' });
    }

    const published: Shop[] = [];
    const skipped: Array<{ id: string; reason: string }> = [];

    for (const item of parsed.data.items) {
      const entry = store.drafts.find((d) => d.id === item.id);
      if (!entry) {
        skipped.push({ id: item.id, reason: 'Draft not found.' });
        continue;
      }
      if (entry.published || entry.status === 'published') {
        skipped.push({ id: item.id, reason: 'Already published.' });
        continue;
      }
      if (entry.status === 'rejected') {
        skipped.push({ id: item.id, reason: 'Draft is rejected.' });
        continue;
      }
      if (entry.updatedAt !== item.updatedAt) {
        skipped.push({ id: item.id, reason: 'Draft changed; reload required.' });
        continue;
      }
      const resPub = publishDraftRecord(entry, auth.actor);
      if (resPub.ok) {
        published.push(resPub.shop);
      } else {
        skipped.push({ id: item.id, reason: resPub.error });
      }
    }

    return res.json({
      publishedCount: published.length,
      skippedCount: skipped.length,
      published,
      skipped,
    });
  });

  return {
    router,
    publishedSlugs,
    mode: config.mode,
    bindHost: config.mode === 'local' ? '127.0.0.1' : '0.0.0.0',
    syncPublishedShopUpdate,
  };
}
