import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request } from 'express';
import {
  computeDraftContentHash,
  detectDuplicateShop,
  hashStaffPassword,
  isHttpsRequest,
  isPrivateOrLoopbackHost,
  isRequestOnTrustedEndpoint,
  isValidPersistentImageUrl,
  migrateLegacyStoreFile,
  resolveScoutConfig,
  verifyMagicBytes,
  verifyStaffPassword,
  type ScoutDraftData,
} from './scoutProtocol';
import { HCMC_SHOPS } from './data/hcmcSeed';

function mockReq(headers: Record<string, string>, secure = false): Request {
  const lower = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    secure,
    get(name: string) {
      return lower[name.toLowerCase()];
    },
  } as unknown as Request;
}

const SAMPLE_DRAFT: ScoutDraftData = {
  scoutId: 'scout-hcmc-001',
  brandGroupId: 'brand-saigon-denim',
  branchLabel: 'District 1 Flagship',
  name: 'Saigon Indigo House',
  tagline: 'Curated Japanese selvedge & vintage workwear',
  description: 'Second-floor vintage showroom in Ben Nghe.',
  categorySlug: 'vintage',
  styleSlugs: ['workwear', 'americana'],
  location: {
    address: '88 Mac Thi Buoi, Ben Nghe, District 1',
    lat: 10.7755,
    lng: 106.7042,
    district: 'District 1',
    city: 'Ho Chi Minh City',
    source: 'https://instagram.com/saigonindigohouse',
    precision: 'exact_storefront',
  },
  priceMinVnd: 250000,
  priceMaxVnd: 1200000,
  phone: '+84901234567',
  phoneSource: 'https://instagram.com/saigonindigohouse',
  instagramHandle: 'saigonindigohouse',
  socials: [
    {
      platform: 'Instagram',
      url: 'https://instagram.com/saigonindigohouse',
      source: 'https://instagram.com/saigonindigohouse',
    },
  ],
  sources: ['https://instagram.com/saigonindigohouse'],
  images: [],
};

test('resolveScoutConfig supports disabled, local pilot, and strict production modes', () => {
  assert.equal(resolveScoutConfig({}), null);
  assert.equal(resolveScoutConfig({ LOCALFIT_SCOUT_MODE: 'disabled' }), null);

  const localCfg = resolveScoutConfig({
    LOCALFIT_SCOUT_MODE: 'local',
    LOCALFIT_SCOUT_DATA_FILE: '/tmp/scout-local.json',
    LOCALFIT_SCOUT_IMPORT_KEY: 'import-key-local-minimum-24-chars-aaa',
    LOCALFIT_SCOUT_REVIEW_KEY: 'review-key-local-minimum-24-chars-bbb',
  });
  assert.ok(localCfg);
  assert.equal(localCfg.mode, 'local');
  assert.equal(localCfg.requireHttps, false);

  const prodCfg = resolveScoutConfig({
    LOCALFIT_SCOUT_MODE: 'production',
    LOCALFIT_SCOUT_DATA_FILE: '/tmp/scout-prod.json',
    LOCALFIT_SCOUT_IMPORT_KEY: 'import-key-prod-minimum-24-chars-ccc',
    LOCALFIT_SCOUT_TRUSTED_ENDPOINTS: 'https://api.localfit.vn, localfit.vn',
    LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS: 'cdn.localfit.vn, *.supabase.co',
    LOCALFIT_STAFF_ADMIN_EMAIL: 'ops@localfit.vn',
    LOCALFIT_STAFF_ADMIN_PASSWORD: 'StrongStaffPassword!2026',
  });
  assert.ok(prodCfg);
  assert.equal(prodCfg.mode, 'production');
  assert.equal(prodCfg.requireHttps, true);
  assert.deepEqual(prodCfg.trustedEndpoints, ['https://api.localfit.vn', 'localfit.vn']);
  assert.deepEqual(prodCfg.trustedMediaHosts, ['cdn.localfit.vn', '*.supabase.co']);

  assert.throws(() =>
    resolveScoutConfig({
      LOCALFIT_SCOUT_MODE: 'local',
      LOCALFIT_SCOUT_DATA_FILE: '/tmp/scout.json',
      LOCALFIT_SCOUT_IMPORT_KEY: 'same-key-minimum-24-characters-1234',
      LOCALFIT_SCOUT_REVIEW_KEY: 'same-key-minimum-24-characters-1234',
    })
  );
});

test('image URL validator blocks Scout localhost/private URLs and enforces HTTPS + trusted CDN hosts in production', () => {
  assert.equal(isPrivateOrLoopbackHost('127.0.0.1'), true);
  assert.equal(isPrivateOrLoopbackHost('localhost'), true);
  assert.equal(isPrivateOrLoopbackHost('192.168.1.45'), true);
  assert.equal(isPrivateOrLoopbackHost('10.0.0.12'), true);
  assert.equal(isPrivateOrLoopbackHost('cdn.localfit.vn'), false);

  const localOpts = { mode: 'local' as const, trustedMediaHosts: [] };
  assert.equal(isValidPersistentImageUrl('http://127.0.0.1:4100/photo.jpg', localOpts).ok, false);
  assert.equal(isValidPersistentImageUrl('http://localhost:4100/photo.jpg', localOpts).ok, false);
  assert.equal(isValidPersistentImageUrl('http://192.168.1.10/photo.jpg', localOpts).ok, false);
  assert.equal(
    isValidPersistentImageUrl('/api/scout/media/11111111-2222-3333-4444-555555555555.webp', localOpts).ok,
    true
  );

  const prodOpts = { mode: 'production' as const, trustedMediaHosts: ['cdn.localfit.vn', '*.supabase.co'] };
  assert.equal(isValidPersistentImageUrl('http://cdn.localfit.vn/shop.webp', prodOpts).ok, false);
  assert.equal(isValidPersistentImageUrl('https://untrusted.example.com/shop.webp', prodOpts).ok, false);
  assert.equal(isValidPersistentImageUrl('https://cdn.localfit.vn/shop.webp', prodOpts).ok, true);
  assert.equal(isValidPersistentImageUrl('https://xyz.supabase.co/storage/v1/shop.webp', prodOpts).ok, true);
});

test('HTTPS and trusted endpoint verification blocks untrusted hosts and plain HTTP', () => {
  assert.equal(isHttpsRequest(mockReq({}, false)), false);
  assert.equal(isHttpsRequest(mockReq({ 'x-forwarded-proto': 'https' }, false)), false);
  assert.equal(isHttpsRequest(mockReq({}, true)), true);

  const allowed = ['https://api.localfit.vn'];
  assert.equal(isRequestOnTrustedEndpoint(mockReq({ host: 'api.localfit.vn' }), allowed), true);
  assert.equal(isRequestOnTrustedEndpoint(mockReq({ host: 'evil.example.com' }), allowed), false);
});

test('multi-branch duplicate detection catches exact/nearby duplicates without falsely blocking distant branches', () => {
  const existing = HCMC_SHOPS[0]; // Khu 14 Vintage Archive in District 1
  const exactDup: ScoutDraftData = {
    ...SAMPLE_DRAFT,
    name: existing.name,
    location: {
      ...SAMPLE_DRAFT.location,
      address: existing.address,
      lat: existing.lat,
      lng: existing.lng,
    },
  };
  const match = detectDuplicateShop(exactDup, HCMC_SHOPS);
  assert.ok(match);
  assert.equal(match.slug, existing.slug);

  // Distant branch (>3km away in Thao Dien) with different address is NOT a duplicate
  const distantBranch: ScoutDraftData = {
    ...SAMPLE_DRAFT,
    scoutId: 'scout-khu14-branch-td',
    brandGroupId: 'khu-14-group',
    branchLabel: 'Thao Dien Branch',
    name: existing.name,
    location: {
      ...SAMPLE_DRAFT.location,
      address: '99 Xuan Thuy, Thao Dien, Thu Duc City',
      district: 'Thao Dien',
      lat: 10.8068,
      lng: 106.7361,
    },
  };
  assert.equal(detectDuplicateShop(distantBranch, HCMC_SHOPS), null);
});

test('scrypt password hashing, magic-byte validation, content hash, and legacy pilot migration work cleanly', () => {
  const { salt, hash } = hashStaffPassword('LocalfitAdmin#2026');
  assert.equal(verifyStaffPassword('LocalfitAdmin#2026', salt, hash), true);
  assert.equal(verifyStaffPassword('WrongPassword#2026', salt, hash), false);

  const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const fakeJpeg = Buffer.from('NOT_A_REAL_JPEG_FILE_AT_ALL');
  assert.equal(verifyMagicBytes(validJpeg, 'image/jpeg'), true);
  assert.equal(verifyMagicBytes(fakeJpeg, 'image/jpeg'), false);

  const hashA = computeDraftContentHash(SAMPLE_DRAFT);
  const hashB = computeDraftContentHash({ ...SAMPLE_DRAFT, description: 'Updated showroom hours.' });
  assert.notEqual(hashA, hashB);

  // Legacy array pilot file migrates cleanly without losing existing records
  const migrated = migrateLegacyStoreFile([
    {
      id: 'legacy-1',
      data: SAMPLE_DRAFT,
      updatedAt: '2026-11-20T10:00:00.000Z',
    },
  ]);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.drafts.length, 1);
  assert.equal(migrated.drafts[0].status, 'pending');
  assert.equal(migrated.drafts[0].data.scoutId, 'scout-hcmc-001');
});
