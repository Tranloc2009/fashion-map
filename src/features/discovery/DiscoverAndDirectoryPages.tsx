import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ShopCard } from '../../components/shops/ShopCard';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  EmptyState,
  ErrorState,
  FilterButtonGroup,
  Modal,
  ShopGridSkeleton,
} from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';
import { filterShops, sortShops, type ShopSortKey } from '../../lib/mapEngine';
import type { PriceTier, Shop, ShopCategorySlug } from '../../types/domain';

export function DiscoverPage() {
  const { shops, categories, styles, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const [searchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<ShopCategorySlug | 'all'>(
    (searchParams.get('category') as ShopCategorySlug | null) ?? 'all'
  );
  const [selectedStyle, setSelectedStyle] = useState<string>(searchParams.get('style') ?? 'all');
  const [selectedPrice, setSelectedPrice] = useState<PriceTier | 'all'>(
    (searchParams.get('price') as PriceTier | null) ?? 'all'
  );
  const [sortKey, setSortKey] = useState<ShopSortKey>(
    (searchParams.get('sort') as ShopSortKey | null) ?? 'featured'
  );
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  useEffect(() => {
    const paramCat = searchParams.get('category') as ShopCategorySlug | null;
    const paramPrice = searchParams.get('price') as PriceTier | null;
    const paramSort = searchParams.get('sort') as ShopSortKey | null;
    if (paramCat) setSelectedCategory(paramCat);
    if (paramPrice) setSelectedPrice(paramPrice);
    if (paramSort) setSortKey(paramSort);
  }, [searchParams]);

  const filtered = useMemo(() => {
    const matched = filterShops(shops, {
      category: selectedCategory,
      style: selectedStyle,
      priceTier: selectedPrice,
    });
    return sortShops(matched, sortKey);
  }, [shops, selectedCategory, selectedStyle, selectedPrice, sortKey]);

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-6">
          <div>
            <p className="text-xs font-medium text-[#575752]">Ho Chi Minh City · Curated Index</p>
            <h1 className="mt-1.5 font-display text-3xl lg:text-4xl font-bold text-[#111111]">
              Discover Stores
            </h1>
            <p className="mt-2 text-sm text-[#575752] max-w-xl">
              Filter by garment category, style taxonomy, and verified VND price bands.
            </p>
          </div>
          <Link
            to={selectedCategory !== 'all' ? `/map?category=${selectedCategory}` : '/map'}
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap self-start md:self-auto"
          >
            Open on Map
          </Link>
        </div>

        {/* Interactive Filter Controls */}
        <div className="space-y-3">
          <FilterButtonGroup
            label="Category filter"
            value={selectedCategory}
            onChange={setSelectedCategory}
            options={[
              { value: 'all', label: 'All Categories' },
              ...categories.map((c) => ({ value: c.slug, label: c.name })),
            ]}
          />

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="discover-style-select" className="text-xs font-medium text-[#575752]">
              Style
            </label>
            <select
              id="discover-style-select"
              value={selectedStyle}
              onChange={(e) => setSelectedStyle(e.target.value)}
              className="min-h-[44px] sm:min-h-[40px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
            >
              <option value="all">All Styles</option>
              {styles.map((st) => (
                <option key={st.slug} value={st.slug}>
                  {st.name}
                </option>
              ))}
            </select>

            <label htmlFor="discover-price-select" className="text-xs font-medium text-[#575752] ml-1">
              Price Tier
            </label>
            <select
              id="discover-price-select"
              value={selectedPrice}
              onChange={(e) => setSelectedPrice(e.target.value as PriceTier | 'all')}
              className="min-h-[44px] sm:min-h-[40px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
            >
              <option value="all">Any Price</option>
              <option value="budget">Budget (Under 400k)</option>
              <option value="mid">Mid-Range (300k–1.5M)</option>
              <option value="premium">Premium (500k–3M)</option>
              <option value="luxury">Atelier / Archive (1M+)</option>
            </select>

            <label htmlFor="discover-sort-select" className="text-xs font-medium text-[#575752] ml-1">
              Sort
            </label>
            <select
              id="discover-sort-select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as ShopSortKey)}
              className="min-h-[44px] sm:min-h-[40px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="checkins">Most Check-ins</option>
              <option value="rating">Top Rated</option>
            </select>

            <span className="ml-auto font-mono text-xs text-[#575752] tabular-nums">
              {filtered.length} results
            </span>
          </div>
        </div>

        {loadingCatalog ? (
          <ShopGridSkeleton />
        ) : catalogError ? (
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No shops match this combination"
            description="Reset one of your filters to explore all Ho Chi Minh City listings."
            actionLabel="Clear filters"
            onAction={() => {
              setSelectedCategory('all');
              setSelectedStyle('all');
              setSelectedPrice('all');
              setSortKey('featured');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((shop) => (
              <ShopCard key={shop.id} shop={shop} onQuickView={(s) => setQuickViewShop(s)} />
            ))}
          </div>
        )}

        {/* Style & Area Quick Links */}
        <section className="pt-8 border-t border-[#E3E3DD] grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111111]">Browse Styles</h2>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#575752]">
              {styles.map((s) => (
                <Link key={s.slug} to={`/style/${s.slug}`} className="hover:text-[#111111] underline-offset-4 hover:underline">
                  {s.name}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#111111]">Browse Districts</h2>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#575752]">
              {areas.map((a) => (
                <Link key={a.slug} to={`/area/${a.slug}`} className="hover:text-[#111111] underline-offset-4 hover:underline">
                  {a.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(quickViewShop)}
        title={quickViewShop?.name ?? 'Store Preview'}
        onClose={() => setQuickViewShop(null)}
      >
        {quickViewShop && <ShopPreviewPanel shop={quickViewShop} />}
      </Modal>
    </AppShell>
  );
}

export function ShopsDirectoryPage() {
  const { shops, categories, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState<ShopCategorySlug | 'all'>(
    (searchParams.get('category') as ShopCategorySlug | null) ?? 'all'
  );
  const [area, setArea] = useState(searchParams.get('area') ?? 'all');
  const [sortKey, setSortKey] = useState<ShopSortKey>(
    (searchParams.get('sort') as ShopSortKey | null) ?? 'featured'
  );
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  useEffect(() => {
    const nextQ = searchParams.get('q');
    const nextSort = searchParams.get('sort') as ShopSortKey | null;
    if (nextQ !== null) setQuery(nextQ);
    if (nextSort) setSortKey(nextSort);
  }, [searchParams]);

  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(
    () => sortShops(filterShops(shops, { query: deferredQuery, category, area }), sortKey),
    [shops, deferredQuery, category, area, sortKey]
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#111111]">
              Ho Chi Minh City Shop Directory
            </h1>
            <p className="mt-1.5 text-sm text-[#575752]">
              Search every verified and community-mapped clothing store across Saigon.
            </p>
          </div>
          <Link
            to="/submit-shop"
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm font-medium text-[#111111] hover:bg-[#EFEFEB] whitespace-nowrap self-start sm:self-auto"
          >
            Submit Missing Shop
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="directory-search" className="sr-only">
              Search stores
            </label>
            <Search className="h-4 w-4 text-[#787872] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="directory-search"
              name="q"
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by shop name, street, style…"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] placeholder:text-[#787872] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="directory-cat" className="sr-only">Category</label>
            <select
              id="directory-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ShopCategorySlug | 'all')}
              className="w-full min-h-[44px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="directory-area" className="sr-only">District</label>
            <select
              id="directory-area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm"
            >
              <option value="all">All Districts</option>
              {areas.map((a) => (
                <option key={a.slug} value={a.slug}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="directory-sort" className="sr-only">Sort order</label>
            <select
              id="directory-sort"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as ShopSortKey)}
              className="w-full min-h-[44px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="checkins">Most Check-ins</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        {loadingCatalog ? (
          <ShopGridSkeleton />
        ) : catalogError ? (
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No stores found"
            description="No listings matched your search terms. Try another keyword or submit the shop to LOCALFIT."
            actionLabel="Reset search"
            onAction={() => {
              setQuery('');
              setCategory('all');
              setArea('all');
              setSortKey('featured');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((shop) => (
              <ShopCard key={shop.id} shop={shop} onQuickView={(s) => setQuickViewShop(s)} />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(quickViewShop)}
        title={quickViewShop?.name ?? 'Store Preview'}
        onClose={() => setQuickViewShop(null)}
      >
        {quickViewShop && <ShopPreviewPanel shop={quickViewShop} />}
      </Modal>
    </AppShell>
  );
}

export function TaxonomyPage({ mode }: { mode: 'category' | 'style' | 'area' }) {
  const { slug = '' } = useParams();
  const { shops, categories, styles, areas, loadingCatalog } = useAppState();
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  const meta = useMemo(() => {
    if (mode === 'category') {
      const cat = categories.find((c) => c.slug === slug);
      return {
        kicker: 'Category',
        title: cat?.name ?? slug.replace(/-/g, ' '),
        description: cat?.description ?? 'Curated clothing boutiques across Ho Chi Minh City.',
        mapUrl: `/map?category=${encodeURIComponent(slug)}`,
      };
    }
    if (mode === 'style') {
      const st = styles.find((s) => s.slug === slug);
      return {
        kicker: 'Style Taxonomy',
        title: st?.name ?? slug.replace(/-/g, ' '),
        description: st?.description ?? 'Shops stocking this silhouette and editorial aesthetic.',
        mapUrl: '/map',
      };
    }
    const ar = areas.find((a) => a.slug === slug);
    return {
      kicker: 'Ho Chi Minh City Neighborhood',
      title: ar?.name ?? slug.replace(/-/g, ' '),
      description: ar?.description ?? 'Verified fashion destinations in this Saigon neighborhood.',
      mapUrl: `/map?area=${encodeURIComponent(slug)}`,
    };
  }, [mode, slug, categories, styles, areas]);

  const matchingShops = useMemo(() => {
    if (mode === 'category') {
      return filterShops(shops, { category: slug as ShopCategorySlug });
    }
    if (mode === 'style') {
      return filterShops(shops, { style: slug });
    }
    return filterShops(shops, { area: slug });
  }, [mode, slug, shops]);

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#C83E2B]">{meta.kicker}</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#111111] capitalize">
              {meta.title}
            </h1>
            <p className="mt-2 text-sm text-[#575752] max-w-2xl">{meta.description}</p>
          </div>
          <Link
            to={meta.mapUrl}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] whitespace-nowrap transition-colors"
          >
            View on interactive map
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {loadingCatalog ? (
          <ShopGridSkeleton count={3} />
        ) : matchingShops.length === 0 ? (
          <EmptyState
            title="No stores listed here yet"
            description="Know a great spot that belongs in this index? Submit it for contributor verification."
            actionLabel="Browse all shops"
            onAction={() => window.history.back()}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchingShops.map((shop) => (
              <ShopCard key={shop.id} shop={shop} onQuickView={(s) => setQuickViewShop(s)} />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(quickViewShop)}
        title={quickViewShop?.name ?? 'Store Preview'}
        onClose={() => setQuickViewShop(null)}
      >
        {quickViewShop && <ShopPreviewPanel shop={quickViewShop} />}
      </Modal>
    </AppShell>
  );
}
