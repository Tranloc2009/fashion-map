import test from 'node:test';
import assert from 'node:assert/strict';
import { getServerEnv } from './env';
import {
  buildShopListQuery,
  createCoreRepository,
  mapCheckinRow,
  mapReviewRow,
  mapShopRow,
  mapSubmissionRow,
  paginate,
  parsePagination,
} from './repositories';

const shopRow = {
  id: '00000000-0000-4000-8000-000000000010',
  slug: 'khu-14-vintage-archive',
  name: 'Khu 14 Vintage Archive',
  tagline: 'Archive denim',
  description: 'Vintage shop',
  categories: { slug: 'vintage', name: 'Vintage' },
  shop_styles: [{ styles: { slug: 'workwear' } }],
  area_slug: 'district-1',
  district: 'District 1',
  city: 'Ho Chi Minh City',
  address: '14 Ton That Dam',
  location: { type: 'Point', coordinates: [106.7, 10.77] },
  price_tier: 'mid',
  price_min_vnd: 150000,
  price_max_vnd: 450000,
  is_verified: true,
  is_claimed: false,
  status: 'published',
  shop_photos: [
    { id: 'photo-1', storage_path: 'https://example.com/shop.jpg', alt_text: 'Shop', is_primary: true },
  ],
  opening_hours: [
    { day_of_week: 1, open_time: '09:00:00', close_time: '21:00:00', is_closed: false },
  ],
  price_observations: [],
  reviews: [{ rating: 5 }, { rating: 3 }],
  checkins: [{ id: 'checkin-1' }],
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-02T00:00:00Z',
};

test('parsePagination clamps bounds and supports page parameters', () => {
  assert.deepEqual(parsePagination({}), { limit: 50, offset: 0 });
  assert.deepEqual(parsePagination({ limit: '500', offset: '-4' }), { limit: 100, offset: 0 });
  assert.deepEqual(parsePagination({ page: '3', pageSize: '10' }), { limit: 10, offset: 20 });
});

test('paginate reports total and hasMore without changing the source order', () => {
  const result = paginate([1, 2, 3, 4], { limit: 2, offset: 2 });
  assert.deepEqual(result.items, [3, 4]);
  assert.equal(result.total, 4);
  assert.equal(result.hasMore, false);
});

test('mapShopRow maps PostGIS GeoJSON and embedded relations to the domain shop', () => {
  const shop = mapShopRow(shopRow);
  assert.equal(shop.lat, 10.77);
  assert.equal(shop.lng, 106.7);
  assert.equal(shop.categorySlug, 'vintage');
  assert.deepEqual(shop.styleSlugs, ['workwear']);
  assert.equal(shop.ratingAvg, 4);
  assert.equal(shop.reviewCount, 2);
  assert.equal(shop.checkinCount, 1);
  assert.equal(shop.openingHours[0].dayLabel, 'Mon');
});

test('submission, checkin, and review mappers preserve public response shapes', () => {
  const submission = mapSubmissionRow({
    id: 'sub-1',
    submitted_by: 'user-1',
    submitter: { display_name: 'Minh Khanh' },
    shop_name: 'New Shop',
    category_slug: 'thrift',
    area_slug: 'district-3',
    address: '1 Vo Van Tan',
    location: 'POINT(106.69 10.78)',
    price_min_vnd: 100000,
    price_max_vnd: 300000,
    notes: 'Near the alley',
    status: 'pending',
    created_at: '2026-11-03T00:00:00Z',
  });
  assert.equal(submission.submittedByName, 'Minh Khanh');
  assert.equal(submission.lat, 10.78);

  const checkin = mapCheckinRow({
    id: 'checkin-1',
    user_id: 'user-1',
    method: 'community',
    note: 'Great rack',
    created_at: '2026-11-03T00:00:00Z',
    shops: { slug: 'khu-14-vintage-archive', name: 'Khu 14', district: 'District 1', categories: { slug: 'vintage' } },
    profiles: { display_name: 'Linh Pham' },
    checkin_likes: [{ user_id: 'user-2' }],
    checkin_media: [],
    checkin_comments: [],
  });
  assert.equal(checkin.shopSlug, 'khu-14-vintage-archive');
  assert.equal(checkin.likesCount, 1);
  assert.equal(checkin.verificationStatus, 'community_unverified');

  const review = mapReviewRow({
    id: 'review-1',
    rating: 5,
    title: 'Great',
    body: 'Worth visiting',
    created_at: '2026-11-03T00:00:00Z',
    shops: { slug: 'khu-14-vintage-archive' },
    profiles: { display_name: 'Linh Pham' },
  });
  assert.equal(review.shopSlug, 'khu-14-vintage-archive');
  assert.equal(review.createdAt, '2026-11-03');
});

test('createCoreRepository stays in memory mode until Supabase is configured', () => {
  assert.equal(createCoreRepository(getServerEnv({})), null);
  const env = getServerEnv({
    ENABLE_EXTERNAL_INTEGRATIONS: 'true',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  });
  assert.ok(createCoreRepository(env));
});

test('Supabase repository paginates shops and sends GeoJSON for submissions', async () => {
  const env = getServerEnv({
    ENABLE_EXTERNAL_INTEGRATIONS: 'true',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  });
  const requests: Array<{ url: string; body?: string }> = [];
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    requests.push({ url, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url.includes('/shops?')) {
      const all = [shopRow, { ...shopRow, id: 'shop-2', slug: 'second-shop', name: 'Second Shop' }];
      const parsed = new URL(url);
      const limit = Number(parsed.searchParams.get('limit') ?? all.length);
      const offset = Number(parsed.searchParams.get('offset') ?? 0);
      const page = all.slice(offset, offset + limit);
      return new Response(JSON.stringify(page), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Range': `${offset}-${offset + page.length - 1}/${all.length}`,
        },
      });
    }
    return new Response(
      JSON.stringify([
        {
          id: 'sub-1',
          submitted_by: 'user-1',
          shop_name: 'New Shop',
          category_slug: 'thrift',
          area_slug: 'district-3',
          address: '1 Vo Van Tan',
          location: { type: 'Point', coordinates: [106.69, 10.78] },
          price_min_vnd: 100000,
          price_max_vnd: 300000,
          notes: 'Near the alley',
          status: 'pending',
          created_at: '2026-11-03T00:00:00Z',
        },
      ]),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const repository = createCoreRepository(env, fakeFetch);
  assert.ok(repository);
  const page = await repository.listShops({}, { limit: 1, offset: 1 });
  assert.equal(page.total, 2);
  assert.equal(page.items[0].slug, 'second-shop');
  assert.equal(page.hasMore, false);

  const submission = await repository.createSubmission({
    submittedBy: 'user-1',
    submittedByName: 'Minh Khanh',
    shopName: 'New Shop',
    categorySlug: 'thrift',
    areaSlug: 'district-3',
    address: '1 Vo Van Tan',
    lat: 10.78,
    lng: 106.69,
    priceMinVnd: 100000,
    priceMaxVnd: 300000,
    notes: 'Near the alley',
  });
  assert.equal(submission.id, 'sub-1');
  const insertBody = JSON.parse(requests[1].body ?? '{}') as { location?: { coordinates?: number[] } };
  assert.deepEqual(insertBody.location?.coordinates, [106.69, 10.78]);
});


test('buildShopListQuery pushes filters and pagination into PostgREST parameters', () => {
  const query = buildShopListQuery(
    { q: 'vintage, denim', category: 'vintage', style: 'workwear', area: 'district-1', priceTier: 'under-200k' },
    { limit: 10, offset: 20 }
  );
  assert.match(query, /status=eq\.published/);
  assert.match(query, /limit=10/);
  assert.match(query, /offset=20/);
  assert.match(query, /categories\.slug=eq\.vintage/);
  assert.match(query, /shop_styles\.styles\.slug=eq\.workwear/);
  assert.match(query, /area_slug=eq\.district-1/);
  assert.match(query, /price_min_vnd=lte\.200000/);
  assert.match(query, /or=\(name\.ilike\./);
  assert.doesNotMatch(query, /denim,/);
  const tierQuery = buildShopListQuery({ priceTier: 'premium' }, { limit: 5, offset: 0 });
  assert.match(tierQuery, /price_tier=eq\.premium/);
});

test('Supabase engagement repository sends idempotent like upserts and maps comments', async () => {
  const env = getServerEnv({
    ENABLE_EXTERNAL_INTEGRATIONS: 'true',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  });
  const requests: Array<{ url: string; method?: string; prefer?: string }> = [];
  const checkinRow = {
    id: 'checkin-1',
    user_id: 'user-1',
    method: 'community',
    note: 'Great rack',
    created_at: '2026-11-03T00:00:00Z',
    shops: { slug: 'khu-14-vintage-archive', name: 'Khu 14', district: 'District 1', categories: { slug: 'vintage' } },
    profiles: { display_name: 'Linh Pham' },
    checkin_likes: [{ user_id: 'user-2' }],
    checkin_media: [],
    checkin_comments: [],
  };
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    requests.push({ url, method: init?.method, prefer: headers.Prefer });
    if (url.includes('/checkin_likes')) {
      return new Response(null, { status: 201 });
    }
    if (url.includes('/checkin_comments')) {
      return new Response(
        JSON.stringify([{ id: 'cmt-1', checkin_id: 'checkin-1', body: 'Nice', created_at: '2026-11-03T01:00:00Z' }]),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify([checkinRow]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const repository = createCoreRepository(env, fakeFetch);
  assert.ok(repository);
  const liked = await repository.setCheckinLike('checkin-1', 'user-2', true);
  assert.equal(liked?.likesCount, 1);
  const likeRequest = requests.find((r) => r.url.includes('/checkin_likes'));
  assert.match(likeRequest?.prefer ?? '', /ignore-duplicates/);

  const commented = await repository.createCheckinComment({
    checkinId: 'checkin-1',
    userId: 'user-2',
    userName: 'Linh Pham',
    body: 'Nice',
  });
  assert.equal(commented?.comment.id, 'cmt-1');
  assert.equal(commented?.comment.userName, 'Linh Pham');
});
