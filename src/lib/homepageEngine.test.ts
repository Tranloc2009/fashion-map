import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HCMC_AREAS,
  HCMC_CATEGORIES,
  HCMC_COLLECTIONS,
  HCMC_SHOPS,
} from '../../server/data/hcmcSeed';
import {
  buildGlobalSearchSuggestions,
  formatShortLocationCue,
  getNextKeyboardIndex,
  selectBudgetHunterShops,
  selectBudgetTierShops,
  selectHiddenGemShops,
  selectNewShops,
  selectTrendingShops,
} from './homepageEngine';

const catalog = {
  shops: HCMC_SHOPS,
  categories: HCMC_CATEGORIES,
  areas: HCMC_AREAS,
  collections: HCMC_COLLECTIONS,
};

test('buildGlobalSearchSuggestions returns popular discovery shortcuts when query is empty', () => {
  const suggestions = buildGlobalSearchSuggestions('', catalog);
  assert.equal(suggestions.length, 6);
  assert.equal(suggestions.filter((s) => s.kind === 'shop').length, 3);
  assert.equal(suggestions.filter((s) => s.kind === 'category').length, 3);
});

test('buildGlobalSearchSuggestions matches shops, categories, areas, and collections accurately', () => {
  const vintage = buildGlobalSearchSuggestions('vintage', catalog);
  assert.ok(vintage.some((s) => s.kind === 'shop' && s.href === '/shop/khu-14-vintage-archive'));
  assert.ok(vintage.some((s) => s.kind === 'category' && s.href === '/discover?category=vintage'));

  const thaoDien = buildGlobalSearchSuggestions('Thao Dien', catalog);
  assert.ok(thaoDien.some((s) => s.kind === 'area' && s.href === '/discover?area=thao-dien'));

  const thaoDienAccented = buildGlobalSearchSuggestions('Thảo Điền', catalog);
  assert.ok(
    thaoDienAccented.some((s) => s.kind === 'area' && s.href === '/discover?area=thao-dien')
  );

  const selvedge = buildGlobalSearchSuggestions('Selvedge', catalog);
  assert.ok(selvedge.some((s) => s.kind === 'collection'));
});

test('buildGlobalSearchSuggestions returns empty array for unmatched query (no-result state)', () => {
  const none = buildGlobalSearchSuggestions('zzzz-no-saigon-shop-here', catalog);
  assert.deepEqual(none, []);
});

test('getNextKeyboardIndex handles ArrowDown, ArrowUp, Home, End, and empty lists', () => {
  assert.equal(getNextKeyboardIndex(-1, 'ArrowDown', 4), 0);
  assert.equal(getNextKeyboardIndex(0, 'ArrowDown', 4), 1);
  assert.equal(getNextKeyboardIndex(3, 'ArrowDown', 4), 0);
  assert.equal(getNextKeyboardIndex(-1, 'ArrowUp', 4), 3);
  assert.equal(getNextKeyboardIndex(0, 'ArrowUp', 4), 3);
  assert.equal(getNextKeyboardIndex(2, 'Home', 4), 0);
  assert.equal(getNextKeyboardIndex(0, 'End', 4), 3);
  assert.equal(getNextKeyboardIndex(0, 'ArrowDown', 0), -1);
});

test('homepage curation selectors return distinct, visually varied, correctly sorted editorial slices', () => {
  const trending = selectTrendingShops(HCMC_SHOPS, 3);
  assert.equal(trending.length, 3);
  assert.equal(trending[0].slug, 'lau-ba-thrift-loft');

  const hidden = selectHiddenGemShops(
    HCMC_SHOPS,
    3,
    new Set(trending.map((s) => s.slug))
  );
  assert.equal(hidden.length, 3);
  assert.ok(hidden.every((s) => !trending.some((t) => t.slug === s.slug)));
  const hiddenPhotoUrls = new Set(hidden.map((s) => s.photos[0]?.url));
  assert.equal(hiddenPhotoUrls.size, 3);

  const budget = selectBudgetHunterShops(HCMC_SHOPS, 3);
  assert.equal(budget.length, 3);
  assert.ok(budget[0].priceMinVnd <= budget[1].priceMinVnd);
  assert.ok(budget[0].priceMinVnd <= 100_000);

  const newest = selectNewShops(HCMC_SHOPS, 4);
  assert.equal(newest.length, 4);
  assert.ok(Date.parse(newest[0].createdAt) >= Date.parse(newest[1].createdAt));
  assert.equal(newest[0].slug, 'd1-utility-lab');
});

test('formatShortLocationCue surfaces street address instead of bare floor prefixes', () => {
  assert.equal(
    formatShortLocationCue('2nd Floor, 14 Ton That Dam, Ben Nghe, District 1', 'District 1'),
    '14 Ton That Dam'
  );
  assert.equal(
    formatShortLocationCue('115 Ho Tung Mau, Ben Nghe, District 1', 'District 1'),
    '115 Ho Tung Mau'
  );
  assert.equal(formatShortLocationCue('', 'District 3'), 'District 3');
});

test('selectBudgetTierShops filters accurately across Under 100K, Under 200K, and Under 500K tiers', () => {
  const under100 = selectBudgetTierShops(HCMC_SHOPS, 'under-100k', 6);
  assert.ok(under100.length >= 2);
  assert.ok(under100.every((s) => s.priceMinVnd <= 100_000));
  assert.equal(under100[0].priceMinVnd, 80_000);

  const under200 = selectBudgetTierShops(HCMC_SHOPS, 'under-200k', 6);
  assert.ok(under200.length >= under100.length);
  assert.ok(under200.every((s) => s.priceMinVnd <= 200_000));

  const under500 = selectBudgetTierShops(HCMC_SHOPS, 'under-500k', 6);
  assert.ok(under500.length >= under200.length);
  assert.ok(under500.every((s) => s.priceMinVnd <= 500_000));
});

test('seeded Saigon catalog uses 100% unique primary imagery across all 12 stores', () => {
  const uniquePrimaryUrls = new Set(
    HCMC_SHOPS.map((shop) => (shop.photos.find((p) => p.isPrimary) ?? shop.photos[0])?.url).filter(
      Boolean
    )
  );
  assert.equal(
    uniquePrimaryUrls.size,
    HCMC_SHOPS.length,
    `Expected all ${HCMC_SHOPS.length} shops to have unique primary images, got ${uniquePrimaryUrls.size}`
  );
});
