import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server';

// Minimal valid 1x1 JPEG bytes for compressed storefront photo upload test
const VALID_TINY_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

/**
 * Starts an independent mock LOCALFIT Scout service process on its own port.
 * Simulates Scout holding its own local image assets and pushing sync jobs over HTTP(S).
 */
async function startIndependentScoutService() {
  let scoutServedRequests = 0;
  const server = http.createServer((req, res) => {
    scoutServedRequests += 1;
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ service: 'localfit-scout', status: 'running' }));
      return;
    }
    if (req.url === '/local-raw/storefront.jpg') {
      const buf = Buffer.from(VALID_TINY_JPEG_BASE64, 'base64');
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(buf);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    getRequestCount: () => scoutServedRequests,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      ),
  };
}

test('END-TO-END ACCEPTANCE SUITE (Tests 1-10): Decoupled Scout <-> LOCALFIT Production Mode', async () => {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'localfit-scout-e2e-'));
  const dataFile = path.join(tempDir, 'scout-inbox.json');
  const mediaDir = path.join(tempDir, 'media');
  const importKey = 'prod-scout-import-credential-32-bytes-minimum';
  const staffEmail = 'staff@localfit.vn';
  const staffPassword = 'VerifiedStaffPassword!2026';

  // 1. Start BOTH applications completely independently on separate ports
  const scout1 = await startIndependentScoutService();
  const { app, host } = await createApp({
    disableVite: true,
    rawEnv: {
      NODE_ENV: 'production',
      LOCALFIT_SCOUT_MODE: 'production',
      LOCALFIT_SCOUT_DATA_FILE: dataFile,
      LOCALFIT_SCOUT_MEDIA_DIR: mediaDir,
      LOCALFIT_SCOUT_IMPORT_KEY: importKey,
      LOCALFIT_SCOUT_TRUSTED_ENDPOINTS: 'api.localfit.test',
      LOCALFIT_SCOUT_TRUSTED_MEDIA_HOSTS: 'cdn.localfit.vn',
      LOCALFIT_STAFF_ADMIN_EMAIL: staffEmail,
      LOCALFIT_STAFF_ADMIN_PASSWORD: staffPassword,
    },
  });

  assert.equal(host, '0.0.0.0', 'Production mode must not force 127.0.0.1-only binding');
  const websiteServer = http.createServer(app);
  await new Promise<void>((resolve) => websiteServer.listen(0, '127.0.0.1', () => resolve()));
  const websitePort = (websiteServer.address() as AddressInfo).port;
  const websiteUrl = `http://127.0.0.1:${websitePort}`;

  const prodScoutHeaders = {
    Authorization: `Bearer ${importKey}`,
    'Content-Type': 'application/json',
    'X-Forwarded-Proto': 'https',
    'X-Forwarded-Host': 'api.localfit.test',
    'X-Scout-Version': 'scrawl-2.4.0',
  };

  try {
    // Verify Scout is running independently
    const scoutHealth = await fetch(`${scout1.baseUrl}/health`);
    assert.equal(scoutHealth.status, 200);

    // 10 (early security checks): Unauthorized, plain HTTP, untrusted endpoint, and localhost image URL are ALL rejected
    const unauthRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Forwarded-Host': 'api.localfit.test',
      },
      body: JSON.stringify({}),
    });
    assert.equal(unauthRes.status, 401, 'Missing import credential must return 401');

    const wrongKeyRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: {
        ...prodScoutHeaders,
        Authorization: 'Bearer wrong-import-key-value-that-fails-check',
      },
      body: JSON.stringify({}),
    });
    assert.equal(wrongKeyRes.status, 401, 'Wrong import credential must return 401');

    const plainHttpRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${importKey}`,
        'Content-Type': 'application/json',
        'X-Forwarded-Host': 'api.localfit.test',
      },
      body: JSON.stringify({}),
    });
    assert.equal(plainHttpRes.status, 403, 'Plain HTTP in production mode must be rejected with 403');

    const untrustedHostRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: {
        ...prodScoutHeaders,
        'X-Forwarded-Host': 'untrusted.attacker.invalid',
      },
      body: JSON.stringify({}),
    });
    assert.equal(untrustedHostRes.status, 403, 'Untrusted endpoint host must be rejected with 403');

    // Reject image pointing back to Scout computer (localhost)
    const badImgDraftRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: prodScoutHeaders,
      body: JSON.stringify({
        scoutId: 'scout-bad-img',
        name: 'Bad Image Shop',
        categorySlug: 'vintage',
        location: {
          address: '10 Le Loi, Ben Nghe, District 1',
          lat: 10.7734,
          lng: 106.7011,
          district: 'District 1',
          city: 'Ho Chi Minh City',
          source: 'https://instagram.com/badimgshop',
          precision: 'exact_storefront',
        },
        socials: [{ platform: 'Instagram', url: 'https://instagram.com/badimgshop', source: 'https://instagram.com/badimgshop' }],
        sources: ['https://instagram.com/badimgshop'],
        images: [
          {
            url: `${scout1.baseUrl}/local-raw/storefront.jpg`,
            alt: 'Local scout photo',
            usageRights: 'public_storefront',
            sourceUrl: 'https://instagram.com/badimgshop',
          },
        ],
      }),
    });
    assert.equal(badImgDraftRes.status, 400, 'Images hosted on Scout localhost must be rejected');

    // 2. Synchronize a compressed image + store from Scout to LOCALFIT
    const rawScoutPhotoRes = await fetch(`${scout1.baseUrl}/local-raw/storefront.jpg`);
    const rawPhotoBuf = Buffer.from(await rawScoutPhotoRes.arrayBuffer());

    const mediaUploadRes = await fetch(`${websiteUrl}/api/scout/media`, {
      method: 'POST',
      headers: prodScoutHeaders,
      body: JSON.stringify({
        filename: 'ben-thanh-vintage.jpg',
        mimeType: 'image/jpeg',
        base64Data: rawPhotoBuf.toString('base64'),
        usageRights: 'owner_approved',
        sourceUrl: 'https://instagram.com/benthanhracks',
        alt: 'Ben Thanh Racks storefront',
      }),
    });
    assert.equal(mediaUploadRes.status, 201);
    const uploadedMedia = (await mediaUploadRes.json()) as { url: string; sha256: string };
    assert.match(uploadedMedia.url, /^\/api\/scout\/media\/[a-f0-9-]{36}\.jpg$/);

    const syncRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      method: 'POST',
      headers: { ...prodScoutHeaders, 'X-Scout-Idempotency-Key': 'batch-single-001' },
      body: JSON.stringify({
        scoutId: 'scout-store-001',
        brandGroupId: 'brand-benthanh-racks',
        branchLabel: 'District 1',
        name: 'Ben Thanh Archive Racks',
        tagline: 'Handpicked 90s denim & graphic tees',
        description: 'Upstairs vintage showroom near Ben Thanh market.',
        categorySlug: 'vintage',
        styleSlugs: ['workwear', 'y2k'],
        location: {
          address: '55 Thu Khoa Huan, Ben Thanh, District 1',
          lat: 10.7749,
          lng: 106.6978,
          district: 'District 1',
          city: 'Ho Chi Minh City',
          source: 'https://instagram.com/benthanhracks',
          precision: 'exact_storefront',
        },
        priceMinVnd: 180000,
        priceMaxVnd: 950000,
        phone: '+84909888777',
        phoneSource: 'https://instagram.com/benthanhracks',
        instagramHandle: 'benthanhracks',
        socials: [
          {
            platform: 'Instagram',
            url: 'https://instagram.com/benthanhracks',
            source: 'https://instagram.com/benthanhracks',
          },
        ],
        sources: ['https://instagram.com/benthanhracks'],
        images: [
          {
            url: uploadedMedia.url,
            alt: 'Ben Thanh Archive Racks interior',
            isPrimary: true,
            usageRights: 'owner_approved',
            sourceUrl: 'https://instagram.com/benthanhracks',
            sha256: uploadedMedia.sha256,
          },
        ],
      }),
    });
    assert.equal(syncRes.status, 201);
    const syncedDraft = (await syncRes.json()) as { id: string; status: string };
    assert.equal(syncedDraft.status, 'draft');

    // Confirm NO auto-publication: unpublished draft must NOT appear in public /api/shops
    const prePublishShopsRes = await fetch(`${websiteUrl}/api/shops`);
    const prePublishShops = (await prePublishShopsRes.json()) as { shops: Array<{ name: string }> };
    assert.equal(
      prePublishShops.shops.some((s) => s.name.includes('Ben Thanh Archive Racks')),
      false,
      'Unreviewed Scout drafts must NEVER auto-publish'
    );

    // 3. Authenticate as Staff Admin, review/edit, and publish the store
    const unauthAdminRes = await fetch(`${websiteUrl}/api/scout/drafts`);
    assert.equal(unauthAdminRes.status, 401, 'Admin inbox requires staff authentication');

    const loginRes = await fetch(`${websiteUrl}/api/scout/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: staffEmail, password: staffPassword }),
    });
    assert.equal(loginRes.status, 200);
    const { token: staffToken } = (await loginRes.json()) as { token: string };
    assert.ok(staffToken.startsWith('stf_'));

    const inboxListRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(inboxListRes.status, 200);
    const inboxData = (await inboxListRes.json()) as {
      drafts: Array<{ id: string; updatedAt: string; data: { scoutId: string } }>;
    };
    const draftToPublish = inboxData.drafts.find((d) => d.data.scoutId === 'scout-store-001');
    assert.ok(draftToPublish);

    // Edit draft before publication
    const editRes = await fetch(`${websiteUrl}/api/scout/drafts/${draftToPublish.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${staffToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        updatedAt: draftToPublish.updatedAt,
        name: 'Ben Thanh Archive Racks',
        branchLabel: 'District 1 Flagship',
        tagline: 'Verified 90s workwear & denim racks',
        description: 'Staff-reviewed vintage showroom near Ben Thanh.',
        categorySlug: 'vintage',
        district: 'District 1',
        address: '55 Thu Khoa Huan, Ben Thanh, District 1',
        lat: 10.7749,
        lng: 106.6978,
        priceMinVnd: 200000,
        priceMaxVnd: 950000,
        phone: '+84909888777',
        instagramHandle: 'benthanhracks',
        approvedImageUrls: [uploadedMedia.url],
      }),
    });
    assert.equal(editRes.status, 200);
    const edited = (await editRes.json()) as { draft: { updatedAt: string } };

    // Publish the store
    const publishRes = await fetch(`${websiteUrl}/api/scout/drafts/${draftToPublish.id}/publish`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${staffToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ updatedAt: edited.draft.updatedAt }),
    });
    assert.equal(publishRes.status, 200);
    const { shop: publishedShop } = (await publishRes.json()) as {
      shop: { slug: string; name: string; lat: number; lng: number; photos: Array<{ url: string }> };
    };
    assert.ok(publishedShop.slug);
    assert.equal(publishedShop.photos[0]?.url, uploadedMedia.url);

    // 4. Verify the store appears in the public catalog & map feed (/api/shops)
    const mapFeedRes = await fetch(`${websiteUrl}/api/shops?q=Ben+Thanh+Archive`);
    assert.equal(mapFeedRes.status, 200);
    const mapFeed = (await mapFeedRes.json()) as { shops: Array<{ slug: string; lat: number; lng: number }> };
    const foundOnMap = mapFeed.shops.find((s) => s.slug === publishedShop.slug);
    assert.ok(foundOnMap, 'Published store must appear on /api/shops map feed');
    assert.equal(foundOnMap.lat, 10.7749);

    // 5. Completely shut down Scout
    const scoutReqsBeforeShutdown = scout1.getRequestCount();
    await scout1.close();

    // 6. Verify LOCALFIT Website still works completely while Scout is offline
    const offlineCatalogRes = await fetch(`${websiteUrl}/api/shops`);
    assert.equal(offlineCatalogRes.status, 200);
    const offlineDetailRes = await fetch(`${websiteUrl}/api/shops/${publishedShop.slug}`);
    assert.equal(offlineDetailRes.status, 200);
    const offlineDetail = (await offlineDetailRes.json()) as { shop: { slug: string; photos: Array<{ url: string }> } };
    assert.equal(offlineDetail.shop.slug, publishedShop.slug);
    assert.equal(
      scout1.getRequestCount(),
      scoutReqsBeforeShutdown,
      'Website must NEVER make runtime requests to Scout during user browsing'
    );

    // 7. Verify published images still load while Scout is completely offline
    const imgRes = await fetch(`${websiteUrl}${offlineDetail.shop.photos[0].url}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/jpeg');
    const imgBytes = Buffer.from(await imgRes.arrayBuffer());
    assert.equal(imgBytes.length, rawPhotoBuf.length);

    // 8. Restart Scout (new independent instance) and synchronize additional stores (bulk + multi-branch + duplicate)
    const scout2 = await startIndependentScoutService();
    try {
      const bulkRes = await fetch(`${websiteUrl}/api/scout/sync/bulk`, {
        method: 'POST',
        headers: prodScoutHeaders,
        body: JSON.stringify({
          batchId: 'batch-restart-002',
          syncType: 'multi_branch',
          scoutVersion: 'scrawl-2.4.1',
          items: [
            // A: Duplicate of already published store (same scoutId)
            {
              scoutId: 'scout-store-001',
              brandGroupId: 'brand-benthanh-racks',
              branchLabel: 'District 1',
              name: 'Ben Thanh Archive Racks',
              categorySlug: 'vintage',
              location: {
                address: '55 Thu Khoa Huan, Ben Thanh, District 1',
                lat: 10.7749,
                lng: 106.6978,
                district: 'District 1',
                city: 'Ho Chi Minh City',
                source: 'https://instagram.com/benthanhracks',
                precision: 'exact_storefront',
              },
              socials: [{ platform: 'Instagram', url: 'https://instagram.com/benthanhracks', source: 'https://instagram.com/benthanhracks' }],
              sources: ['https://instagram.com/benthanhracks'],
            },
            // B: Distinct Thao Dien branch of the SAME brand (must succeed without false duplicate!)
            {
              scoutId: 'scout-store-001-branch-td',
              brandGroupId: 'brand-benthanh-racks',
              branchLabel: 'Thao Dien',
              name: 'Ben Thanh Archive Racks',
              categorySlug: 'vintage',
              location: {
                address: '42 Xuan Thuy, Thao Dien, Thu Duc City',
                lat: 10.8054,
                lng: 106.7341,
                district: 'Thao Dien',
                city: 'Ho Chi Minh City',
                source: 'https://instagram.com/benthanhracks',
                precision: 'exact_storefront',
              },
              socials: [{ platform: 'Instagram', url: 'https://instagram.com/benthanhracks', source: 'https://instagram.com/benthanhracks' }],
              sources: ['https://instagram.com/benthanhracks'],
            },
            // C: Second store with same name & address as published store but DIFFERENT scoutId (must be flagged as duplicate on review & blocked from publish!)
            {
              scoutId: 'scout-duplicate-different-id',
              name: 'Ben Thanh Archive Racks — District 1 Flagship',
              categorySlug: 'vintage',
              location: {
                address: '55 Thu Khoa Huan, Ben Thanh, District 1',
                lat: 10.7749,
                lng: 106.6978,
                district: 'District 1',
                city: 'Ho Chi Minh City',
                source: 'https://instagram.com/benthanhracks',
                precision: 'exact_storefront',
              },
              socials: [{ platform: 'Instagram', url: 'https://instagram.com/benthanhracks', source: 'https://instagram.com/benthanhracks' }],
              sources: ['https://instagram.com/benthanhracks'],
            },
          ],
        }),
      });
      assert.equal(bulkRes.status, 200);
      const bulkJson = (await bulkRes.json()) as {
        summary: { createdCount: number; duplicateCount: number; failedCount: number };
      };
      assert.equal(bulkJson.summary.duplicateCount, 1, 'Already published scoutId must be detected as duplicate_published');
      assert.equal(bulkJson.summary.createdCount, 2, 'New Thao Dien branch and separate-ID draft should be queued');
      assert.equal(bulkJson.summary.failedCount, 0);

      // 9. Verify duplicate prevention & multi-branch approval
      const refreshedInboxRes = await fetch(`${websiteUrl}/api/scout/drafts`, {
        headers: { Authorization: `Bearer ${staffToken}` },
      });
      const refreshedInbox = (await refreshedInboxRes.json()) as {
        drafts: Array<{ id: string; updatedAt: string; duplicate: string | null; data: { scoutId: string } }>;
        syncHistory: Array<{ batchId: string }>;
      };

      const tdBranch = refreshedInbox.drafts.find((d) => d.data.scoutId === 'scout-store-001-branch-td');
      const dupDraft = refreshedInbox.drafts.find((d) => d.data.scoutId === 'scout-duplicate-different-id');
      assert.ok(tdBranch);
      assert.ok(dupDraft);
      assert.equal(tdBranch.duplicate, null, 'Distinct Thao Dien branch must NOT be falsely flagged as duplicate');
      assert.equal(dupDraft.duplicate, publishedShop.slug, 'Same-location duplicate must be flagged with existing slug');

      // Attempting to publish flagged duplicate must be rejected with 409
      const blockedPubRes = await fetch(`${websiteUrl}/api/scout/drafts/${dupDraft.id}/publish`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${staffToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ updatedAt: dupDraft.updatedAt }),
      });
      assert.equal(blockedPubRes.status, 409, 'Duplicate draft must be blocked from publishing');

      // Bulk-approving both should publish Thao Dien branch and safely skip the duplicate
      const bulkPubRes = await fetch(`${websiteUrl}/api/scout/drafts/bulk-publish`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${staffToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            { id: tdBranch.id, updatedAt: tdBranch.updatedAt },
            { id: dupDraft.id, updatedAt: dupDraft.updatedAt },
          ],
        }),
      });
      assert.equal(bulkPubRes.status, 200);
      const bulkPubJson = (await bulkPubRes.json()) as { publishedCount: number; skippedCount: number };
      assert.equal(bulkPubJson.publishedCount, 1);
      assert.equal(bulkPubJson.skippedCount, 1);

      // Verify sync history recorded all sync batches
      assert.ok(refreshedInbox.syncHistory.some((h) => h.batchId === 'batch-restart-002'));
    } finally {
      await scout2.close();
    }
  } finally {
    await new Promise<void>((resolve) => websiteServer.close(() => resolve()));
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('LOCAL PILOT MIGRATION: Preserves localhost-only binding & local review key in local mode', async () => {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'localfit-scout-local-'));
  const dataFile = path.join(tempDir, 'pilot.json');
  const importKey = 'local-pilot-import-key-24-chars-aaaa';
  const reviewKey = 'local-pilot-review-key-24-chars-bbbb';

  const { app, host, scoutInbox } = await createApp({
    disableVite: true,
    rawEnv: {
      NODE_ENV: 'development',
      LOCALFIT_SCOUT_MODE: 'local',
      LOCALFIT_SCOUT_DATA_FILE: dataFile,
      LOCALFIT_SCOUT_IMPORT_KEY: importKey,
      LOCALFIT_SCOUT_REVIEW_KEY: reviewKey,
    },
  });

  assert.equal(host, '127.0.0.1', 'Local pilot mode must preserve 127.0.0.1 localhost binding');
  assert.equal(scoutInbox?.mode, 'local');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const url = `http://127.0.0.1:${port}`;

  try {
    // Local mode accepts plain HTTP on localhost + local review key
    const syncRes = await fetch(`${url}/api/scout/drafts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${importKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        scoutId: 'pilot-001',
        name: 'Pilot Alleyway Thrift',
        categorySlug: 'thrift',
        location: {
          address: '12 Nguyen Van Trang, Ben Thanh, District 1',
          lat: 10.7705,
          lng: 106.6924,
          district: 'District 1',
          city: 'Ho Chi Minh City',
          source: 'https://instagram.com/pilotalleythrift',
          precision: 'exact_storefront',
        },
        socials: [{ platform: 'Instagram', url: 'https://instagram.com/pilotalleythrift', source: 'https://instagram.com/pilotalleythrift' }],
        sources: ['https://instagram.com/pilotalleythrift'],
      }),
    });
    assert.equal(syncRes.status, 201);

    const listRes = await fetch(`${url}/api/scout/drafts`, {
      headers: { Authorization: `Bearer ${reviewKey}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { drafts: Array<{ id: string }> };
    assert.equal(listJson.drafts.length, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Windows Scout can verify credentials and send private inline photos with sourced prices and hours', async () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), 'localfit-desktop-'));
  const importKey = 'test-windows-import-key-unique';
  const reviewKey = 'test-windows-review-key-unique';
  const { app } = await createApp({
    disableVite: true,
    rawEnv: { LOCALFIT_SCOUT_MODE: 'local', LOCALFIT_SCOUT_DATA_FILE: path.join(temp, 'drafts.json'),
      LOCALFIT_SCOUT_IMPORT_KEY: importKey, LOCALFIT_SCOUT_REVIEW_KEY: reviewKey },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.on('listening', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const scout = { Authorization: 'Bearer ' + importKey, 'Content-Type': 'application/json' };
  const reviewer = { Authorization: 'Bearer ' + reviewKey, 'Content-Type': 'application/json' };
  try {
    assert.equal((await fetch(base + '/api/scout/status', { headers: scout }).then(r => r.json())).importAuthorized, true);
    assert.equal((await fetch(base + '/api/scout/status', { headers: reviewer }).then(r => r.json())).importAuthorized, false);
    const source = 'https://desktop-scout-test.example.com/shop';
    const body = JSON.stringify({
      scoutId: 'desktop-scout-test:branch',
      name: 'Desktop Scout Integration Fixture',
      categorySlug: 'vintage',
      location: { address: '42 Thu Khoa Huan, Ho Chi Minh City', lat: 10.7759, lng: 106.6975,
        city: 'Ho Chi Minh City', source, precision: 'approximate_area' },
      phone: '+842800011122', phoneSource: source, sources: [source],
      openingHoursRaw: '10:00–20:00',
      price: { minVnd: 150000, maxVnd: 450000, source },
      photos: [{ content: 'UklGRjAAAABXRUJQVlA4ICQAAABQAQCdASoCAAIAAUAmJQBOgCgAAP7cUf3Q99XlT2CtJpJIAAA=', source }],
    });
    const send = () => fetch(base + '/api/scout/drafts', { method: 'POST', headers: scout, body });
    const created = await send();
    assert.equal(created.status, 201);
    const initial = await created.json();
    const repeated = await send().then(r => r.json());
    assert.equal(repeated.id, initial.id);
    assert.equal(repeated.outcome, 'unchanged');
    const { drafts } = await fetch(base + '/api/scout/drafts', { headers: reviewer }).then(r => r.json());
    const [draft] = drafts;
    assert.equal(draft.data.priceSource, source);
    assert.equal(draft.data.priceMinVnd, 150000);
    const photo = base + draft.data.images[0].url;
    assert.equal((await fetch(photo)).status, 404);
    assert.equal((await fetch(photo, { headers: reviewer })).headers.get('content-type'), 'image/webp');
    const published = await fetch(base + '/api/scout/drafts/' + draft.id + '/publish', {
      method: 'POST', headers: reviewer, body: JSON.stringify({ updatedAt: draft.updatedAt }),
    });
    assert.equal(published.status, 200);
    const { shop } = await published.json();
    assert.equal(shop.openingHoursRaw, '10:00–20:00');
    assert.equal(shop.isVerified, false);
    assert.equal((await fetch(photo)).status, 200);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    rmSync(temp, { recursive: true, force: true });
  }
});
