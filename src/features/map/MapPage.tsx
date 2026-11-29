import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { List, Map as MapIcon, Route as RouteIcon, Search, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { LocalfitMap } from '../../components/map/LocalfitMap';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  BottomSheet,
  EmptyState,
  ErrorState,
  FilterButtonGroup,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';
import {
  computeHcmcOpenStatus,
  filterShops,
  formatVndRange,
  sortShops,
  type ShopSortKey,
} from '../../lib/mapEngine';
import { api } from '../../services/api';
import type { GeocodeResult, Shop, ShopCategorySlug, ShoppingRoute } from '../../types/domain';

const VALID_CATEGORIES: Array<ShopCategorySlug | 'all'> = [
  'all',
  'vintage',
  'thrift',
  'secondhand',
  'streetwear',
  'local-brand',
];

export function MapPage() {
  const { shops, categories, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('category') as ShopCategorySlug | null;
  const initialArea = searchParams.get('area') ?? 'all';
  const initialRouteSlug = searchParams.get('route') ?? '';
  const initialShopSlug = searchParams.get('shop') ?? '';

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ShopCategorySlug | 'all'>(
    initialCat && VALID_CATEGORIES.includes(initialCat) ? initialCat : 'all'
  );
  const [selectedArea, setSelectedArea] = useState<string>(initialArea || 'all');
  const [sortKey, setSortKey] = useState<ShopSortKey>('featured');
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [activeRoute, setActiveRoute] = useState<ShoppingRoute | null>(null);
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [geocodeResults, setGeocodeResults] = useState<GeocodeResult[]>([]);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number } | null>(
    null
  );
  const [searchingGeo, setSearchingGeo] = useState(false);

  // Resolve deep-linked ?route=<slug>
  useEffect(() => {
    if (!initialRouteSlug) {
      setActiveRoute(null);
      return;
    }
    api
      .getRoutes()
      .then((res) => {
        const found = res.routes.find((r) => r.slug === initialRouteSlug) ?? null;
        setActiveRoute(found);
      })
      .catch(() => setActiveRoute(null));
  }, [initialRouteSlug]);

  // Center map when deep-linked ?area=<slug> resolves
  useEffect(() => {
    if (selectedArea !== 'all' && areas.length > 0) {
      const foundArea = areas.find((a) => a.slug === selectedArea);
      if (foundArea) {
        setFocusCoords({ lat: foundArea.center.lat, lng: foundArea.center.lng, zoom: 14 });
      }
    }
  }, [selectedArea, areas]);

  // Pre-select deep-linked ?shop=<slug> or first stop of an active route
  useEffect(() => {
    if (shops.length === 0) return;
    if (initialShopSlug) {
      const target = shops.find((s) => s.slug === initialShopSlug);
      if (target) {
        setSelectedShop(target);
        setFocusCoords({ lat: target.lat, lng: target.lng, zoom: 15 });
      }
      return;
    }
    if (activeRoute && activeRoute.stopShopSlugs.length > 0) {
      const firstStop = shops.find((s) => s.slug === activeRoute.stopShopSlugs[0]);
      if (firstStop) {
        setFocusCoords({ lat: firstStop.lat, lng: firstStop.lng, zoom: 14.2 });
      }
    }
  }, [shops, initialShopSlug, activeRoute]);

  const deferredQuery = useDeferredValue(query);

  const filteredShops = useMemo(() => {
    const base = activeRoute
      ? shops.filter((s) => activeRoute.stopShopSlugs.includes(s.slug))
      : shops;
    const matched = filterShops(base, {
      query: deferredQuery,
      category: selectedCategory,
      area: selectedArea,
    });
    return sortShops(matched, sortKey);
  }, [shops, activeRoute, deferredQuery, selectedCategory, selectedArea, sortKey]);

  const syncQueryParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const handleGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setGeocodeResults([]);
      return;
    }
    setSearchingGeo(true);
    try {
      const res = await api.geocode(query.trim());
      setGeocodeResults(res.results);
    } catch {
      setGeocodeResults([]);
    } finally {
      setSearchingGeo(false);
    }
  };

  const categoryOptions: Array<{ value: ShopCategorySlug | 'all'; label: string }> = [
    { value: 'all', label: 'All Categories' },
    ...categories.map((c) => ({ value: c.slug, label: c.name })),
  ];

  return (
    <AppShell fullBleed>
      <div className="flex flex-col h-[calc(100vh-52px-60px)] lg:h-[calc(100vh-64px)]">
        {/* Top Filter & Geocoding Toolbar */}
        <div className="bg-white border-b border-[#E3E3DD] px-4 lg:px-6 py-2 lg:py-3 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <form onSubmit={handleGeocodeSearch} className="relative flex-1 min-w-[200px] max-w-md">
              <label htmlFor="map-search-input" className="sr-only">
                Search shops, streets, or districts in Ho Chi Minh City
              </label>
              <Search
                className="h-4 w-4 text-[#787872] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="map-search-input"
                name="q"
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value.trim()) setGeocodeResults([]);
                }}
                placeholder="Search shop, street, or district (e.g. Ton That Dam)…"
                className="w-full min-h-[44px] pl-9 pr-24 rounded-md border border-[#D8D8D1] bg-[#F7F7F5] text-sm text-[#111111] placeholder:text-[#787872] focus:bg-white focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
              />
              <button
                type="submit"
                disabled={searchingGeo}
                aria-busy={searchingGeo}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[34px] px-3 py-1 rounded text-xs font-medium bg-[#111111] text-[#F7F7F5] hover:bg-[#2A2A27] transition-colors cursor-pointer"
              >
                {searchingGeo ? 'Locating…' : 'Locate'}
              </button>

              {geocodeResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-[#D8D8D1] rounded-lg shadow-lg overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 bg-[#F7F7F5] border-b border-[#E3E3DD] text-[11px] text-[#575752]">
                    <span>Ho Chi Minh City locations (local index)</span>
                    <button
                      type="button"
                      onClick={() => setGeocodeResults([])}
                      aria-label="Close location results"
                      className="cursor-pointer hover:text-[#111111]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <ul>
                    {geocodeResults.map((place) => (
                      <li key={place.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setFocusCoords({ lat: place.lat, lng: place.lng, zoom: 15 });
                            setGeocodeResults([]);
                            setMobileView('map');
                          }}
                          className="w-full text-left px-3 py-2.5 text-xs hover:bg-[#F7F7F5] border-b border-[#EFEFEB] last:border-b-0 cursor-pointer"
                        >
                          <p className="font-medium text-[#111111] truncate">{place.label}</p>
                          <p className="text-[#787872] mt-0.5">{place.district}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </form>

            {/* District & Sort Selects */}
            <div className="flex items-center gap-2 flex-wrap">
              <label htmlFor="map-area-select" className="sr-only">
                Filter by area
              </label>
              <select
                id="map-area-select"
                value={selectedArea}
                onChange={(e) => {
                  const nextArea = e.target.value;
                  setSelectedArea(nextArea);
                  syncQueryParam('area', nextArea);
                  const found = areas.find((a) => a.slug === nextArea);
                  if (found) {
                    setFocusCoords({ lat: found.center.lat, lng: found.center.lng, zoom: 14 });
                  }
                }}
                className="min-h-[44px] lg:min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
              >
                <option value="all">All Districts</option>
                {areas.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name}
                  </option>
                ))}
              </select>

              <label htmlFor="map-sort-select" className="sr-only">
                Sort stores
              </label>
              <select
                id="map-sort-select"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as ShopSortKey)}
                className="hidden sm:block min-h-[44px] lg:min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low–High</option>
                <option value="price-desc">Price: High–Low</option>
                <option value="checkins">Most Check-ins</option>
                <option value="rating">Top Rated</option>
              </select>

              {/* Mobile Map / List Toggle */}
              <div className="flex lg:hidden rounded-md border border-[#D8D8D1] bg-[#F7F7F5] p-0.5">
                <button
                  type="button"
                  onClick={() => setMobileView('map')}
                  aria-pressed={mobileView === 'map'}
                  className={`min-h-[44px] px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    mobileView === 'map' ? 'bg-[#111111] text-white' : 'text-[#575752]'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Map
                </button>
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  aria-pressed={mobileView === 'list'}
                  className={`min-h-[44px] px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    mobileView === 'list' ? 'bg-[#111111] text-white' : 'text-[#575752]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  List ({filteredShops.length})
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <FilterButtonGroup
              label="Filter map by clothing category"
              options={categoryOptions}
              value={selectedCategory}
              onChange={(nextCat) => {
                setSelectedCategory(nextCat);
                syncQueryParam('category', nextCat);
              }}
            />
          </div>

          {activeRoute && (
            <div className="flex items-center justify-between gap-3 rounded-md bg-[#FAF9F7] border border-[#E3E3DD] px-3 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <RouteIcon className="h-3.5 w-3.5 text-[#C83E2B] shrink-0" aria-hidden="true" />
                <span className="truncate text-[#111111] font-medium">
                  Route: {activeRoute.title}
                </span>
                <span className="hidden sm:inline text-[#575752]">
                  · {activeRoute.stopShopSlugs.length} stops
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveRoute(null);
                  syncQueryParam('route', '');
                }}
                className="text-xs font-medium text-[#C83E2B] hover:underline whitespace-nowrap cursor-pointer"
              >
                Clear route
              </button>
            </div>
          )}
        </div>

        {/* Main Split Workspace: Desktop List+Preview Sidebar + Full Map Canvas */}
        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          {/* Desktop Sidebar / Mobile List View */}
          <aside
            className={`${
              mobileView === 'list' ? 'flex w-full' : 'hidden'
            } lg:flex lg:w-[400px] xl:w-[430px] shrink-0 flex-col bg-white border-r border-[#E3E3DD] overflow-y-auto`}
          >
            <div className="px-4 py-3 border-b border-[#EFEFEB] flex items-center justify-between text-xs text-[#575752]">
              <span className="tabular-nums font-medium text-[#111111]">
                {filteredShops.length} {filteredShops.length === 1 ? 'store' : 'stores'} in view
              </span>
              {selectedShop && (
                <button
                  type="button"
                  onClick={() => setSelectedShop(null)}
                  className="text-xs font-medium text-[#C83E2B] hover:underline cursor-pointer"
                >
                  Back to list
                </button>
              )}
            </div>

            {loadingCatalog ? (
              <div className="p-4 space-y-4">
                <SkeletonBlock className="h-24 w-full" />
                <SkeletonBlock className="h-24 w-full" />
                <SkeletonBlock className="h-24 w-full" />
              </div>
            ) : catalogError ? (
              <div className="p-4">
                <ErrorState message={catalogError} onRetry={reloadCatalog} />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                {selectedShop && mobileView !== 'list' ? (
                  <motion.div
                    key={`preview-${selectedShop.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="p-5"
                  >
                    <ShopPreviewPanel shop={selectedShop} />
                  </motion.div>
                ) : filteredShops.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4"
                  >
                    <EmptyState
                      title="No matching stores"
                      description="Try clearing the district filter or searching a broader category."
                      actionLabel="Reset filters"
                      onAction={() => {
                        setQuery('');
                        setSelectedCategory('all');
                        setSelectedArea('all');
                        setActiveRoute(null);
                        setSearchParams({}, { replace: true });
                      }}
                    />
                  </motion.div>
                ) : (
                  <motion.ul
                    key="list"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="divide-y divide-[#EFEFEB]"
                  >
                    {filteredShops.map((shop) => {
                      const isActive = selectedShop?.slug === shop.slug;
                      const openStatus = computeHcmcOpenStatus(shop);
                      return (
                        <li key={shop.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedShop(shop);
                              setMobileView('map');
                            }}
                            className={`w-full text-left px-4 py-4 transition-colors cursor-pointer ${
                              isActive ? 'bg-[#F7F7F5]' : 'hover:bg-[#FAF9F7]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs text-[#575752]">
                              <span className="truncate">
                                <strong className="font-medium text-[#111111]">
                                  {shop.categoryName}
                                </strong>
                                {' · '}
                                {shop.district}
                                {' · '}
                                <span
                                  className={
                                    openStatus.isOpen ? 'text-[#166534] font-medium' : 'text-[#787872]'
                                  }
                                >
                                  {openStatus.label}
                                </span>
                              </span>
                              <span className="font-mono tabular-nums text-[#111111] shrink-0">
                                {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                              </span>
                            </div>
                            <p className="mt-1 font-display text-base font-semibold text-[#111111]">
                              {shop.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[#575752] line-clamp-1">
                              {shop.address}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            )}
          </aside>

          {/* Interactive Map Canvas */}
          <div className={`${mobileView === 'map' ? 'block' : 'hidden'} lg:block flex-1 relative`}>
            <LocalfitMap
              shops={filteredShops}
              selectedShop={selectedShop}
              onSelectShop={(shop) => setSelectedShop(shop)}
              focusCoords={focusCoords}
            />
          </div>
        </div>
      </div>

      {/* Responsive Mobile Bottom Sheet for selected shop */}
      <BottomSheet
        open={Boolean(selectedShop) && mobileView === 'map'}
        title={selectedShop?.name ?? 'Shop preview'}
        onClose={() => setSelectedShop(null)}
      >
        {selectedShop && <ShopPreviewPanel shop={selectedShop} />}
      </BottomSheet>
    </AppShell>
  );
}
