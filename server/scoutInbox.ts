import { randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { HCMC_AREAS, HCMC_CATEGORIES } from './data/hcmcSeed';
import { haversineDistanceKm, HCMC_BOUNDS } from '../src/lib/mapEngine';
import { normalizeVietnameseSearch } from '../src/lib/searchEngine';
import type { Shop } from '../src/types/domain';

const webUrl = z.string().max(1600).url().refine((value) => /^https?:\/\//i.test(value));
const point = z.object({
  address: z.string().trim().min(6).max(240),
  lat: z.number().min(HCMC_BOUNDS.minLat).max(HCMC_BOUNDS.maxLat),
  lng: z.number().min(HCMC_BOUNDS.minLng).max(HCMC_BOUNDS.maxLng),
  district: z.string().trim().max(100).optional(),
  city: z.literal('Ho Chi Minh City'),
  source: webUrl,
  precision: z.enum(['exact_storefront', 'approximate_area']),
});
const payload = z.object({
  scoutId: z.string().min(3).max(100).regex(/^[\w:-]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(4000).optional(),
  categorySlug: z.enum(['vintage','thrift','secondhand','streetwear','local-brand','avant-garde']),
  location: point,
  website: webUrl.optional(),
  phone: z.string().regex(/^\+\d{8,15}$/).optional(),
  instagramHandle: z.string().regex(/^[\w.]{1,60}$/).optional(),
  socials: z.array(z.object({ platform: z.string().max(30), url: webUrl, source: webUrl })).max(20),
  phoneSource: webUrl.optional(),
  sources: z.array(webUrl).min(1).max(20),
}).refine((entry) => Boolean(entry.phone || entry.socials.length), {
  message: 'Cần ít nhất một số điện thoại hoặc liên kết mạng xã hội.',
}).refine((entry) => !entry.phone || Boolean(entry.phoneSource), {
  message: 'Số điện thoại cần có nguồn.',
});

type DraftData = z.infer<typeof payload>;
type Draft = {
  id: string;
  data: DraftData;
  updatedAt: string;
  published?: Shop;
};

function authorized(req: Request, secret: string) {
  const actual = Buffer.from(req.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createScoutInbox(shops: Shop[]) {
  const dataFile = process.env.LOCALFIT_SCOUT_DATA_FILE?.trim();
  const importKey = process.env.LOCALFIT_SCOUT_IMPORT_KEY?.trim();
  const reviewKey = process.env.LOCALFIT_SCOUT_REVIEW_KEY?.trim();
  if (!dataFile && !importKey && !reviewKey) return null;
  if (!dataFile || !importKey || !reviewKey || importKey.length < 24 || reviewKey.length < 24 || importKey === reviewKey) {
    throw new Error('Scout inbox requires a data file and two distinct keys of at least 24 characters.');
  }

  const target = path.resolve(dataFile);
  let drafts: Draft[] = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')) : [];
  const publishedSlugs = new Set<string>();
  for (const entry of drafts) {
    if (entry.published) {
      shops.push(entry.published);
      publishedSlugs.add(entry.published.slug);
    }
  }

  function save(next: Draft[]) {
    mkdirSync(path.dirname(target), { recursive: true });
    const temporary = target + '.' + randomUUID() + '.tmp';
    try {
      writeFileSync(temporary, JSON.stringify(next, null, 2), { flag: 'wx', mode: 0o600 });
      renameSync(temporary, target);
    } finally {
      rmSync(temporary, { force: true });
    }
    drafts = next;
  }

  function duplicate(input: DraftData) {
    const name = normalizeVietnameseSearch(input.name);
    const address = normalizeVietnameseSearch(input.location.address);
    return shops.find((shop) => (
      normalizeVietnameseSearch(shop.address) === address &&
      normalizeVietnameseSearch(shop.name) === name
    ) || (
      haversineDistanceKm(shop, { lat: input.location.lat, lng: input.location.lng }) < 0.15 &&
      (normalizeVietnameseSearch(shop.name) === name ||
        Boolean(input.phone && shop.phone === input.phone) ||
        Boolean(input.instagramHandle && shop.instagramHandle?.toLowerCase() === input.instagramHandle.toLowerCase()))
    ));
  }

  const router = Router();
  router.get('/status', (_req, res) => res.json({ enabled: true }));
  router.post('/drafts', (req, res) => {
    if (!authorized(req, importKey)) return res.status(401).json({ error: 'Khóa gửi Scout không hợp lệ.' });
    const result = payload.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      return res.status(400).json({ error: 'Bản nháp thiếu dữ liệu hợp lệ (' + issue.path.join('.') + '). ' + issue.message });
    }
    const data = result.data;
    const existing = drafts.find((entry) => entry.data.scoutId === data.scoutId || (
      normalizeVietnameseSearch(entry.data.name) === normalizeVietnameseSearch(data.name) &&
      normalizeVietnameseSearch(entry.data.location.address) === normalizeVietnameseSearch(data.location.address)
    ));
    if (existing?.published) return res.json({ id: existing.id, status: 'published', slug: existing.published.slug });
    const entry = { id: existing?.id || randomUUID(), data, updatedAt: new Date().toISOString() };
    save([...drafts.filter((draft) => draft.id !== entry.id), entry]);
    return res.status(existing ? 200 : 201).json({ id: entry.id, status: 'draft' });
  });
  router.get('/drafts', (req, res) => {
    if (!authorized(req, reviewKey)) return res.status(401).json({ error: 'Khóa duyệt không hợp lệ.' });
    return res.json({ drafts: drafts.map((entry) => ({ ...entry, duplicate: entry.published ? null : duplicate(entry.data)?.slug || null })) });
  });
  router.post('/drafts/:id/publish', (req, res) => {
    if (!authorized(req, reviewKey)) return res.status(401).json({ error: 'Khóa duyệt không hợp lệ.' });
    const entry = drafts.find((draft) => draft.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Không tìm thấy bản nháp.' });
    if (entry.published) return res.json({ shop: entry.published });
    if (req.body?.updatedAt !== entry.updatedAt) {
      return res.status(409).json({ error: 'Bản nháp đã thay đổi. Tải lại trước khi duyệt.' });
    }
    const input = entry.data;
    if (duplicate(input)) return res.status(409).json({ error: 'Cửa hàng có thể đã tồn tại. Kiểm tra thủ công trước khi đăng.' });
    const now = new Date().toISOString();
    const nameSlug = normalizeVietnameseSearch(input.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const category = HCMC_CATEGORIES.find((item) => item.slug === input.categorySlug);
    const district = input.location.district || 'TP.HCM';
    const area = HCMC_AREAS.find((item) => normalizeVietnameseSearch(item.district) === normalizeVietnameseSearch(district));
    const shop: Shop = {
      id: entry.id, slug: (nameSlug || 'cua-hang') + '-' + entry.id.slice(0, 8),
      name: input.name, description: input.description || '', tagline: '',
      categorySlug: input.categorySlug, categoryName: category?.name || input.categorySlug,
      district, areaSlug: area?.slug || normalizeVietnameseSearch(district).replace(/[^a-z0-9]+/g, '-'),
      city: 'Ho Chi Minh City', address: input.location.address, lat: input.location.lat, lng: input.location.lng,
      phone: input.phone, websiteUrl: input.website, instagramHandle: input.instagramHandle,
      socialLinks: input.socials.map(({ platform, url }) => ({ platform, url })),
      isVerified: true, isClaimed: false, status: 'published',
      priceTier: 'mid', priceMinVnd: 0, priceMaxVnd: 0, priceUnknown: true,
      styleSlugs: [], photos: [], openingHours: [], priceObservations: [],
      ratingAvg: 0, reviewCount: 0, checkinCount: 0, saveCount: 0, createdAt: now, updatedAt: now,
    };
    save(drafts.map((draft) => draft.id === entry.id ? { ...entry, published: shop } : draft));
    shops.unshift(shop);
    publishedSlugs.add(shop.slug);
    return res.json({ shop });
  });
  return { router, publishedSlugs };
}
