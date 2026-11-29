import React, { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Compass,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
  X,
} from 'lucide-react';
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
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { getNextKeyboardIndex } from '../../lib/homepageEngine';
import {
  HCMC_CENTER,
  filterShops,
  haversineDistanceKm,
  sortShops,
  type ShopSortKey,
} from '../../lib/mapEngine';
import {
  addRecentSearch,
  buildDiscoveryAutocomplete,
  buildDiscoveryQueryString,
  buildMapHandoffUrl,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
  type DiscoverySuggestionItem,
  type PriceFilterValue,
} from '../../lib/searchEngine';
import type { Shop, ShopCategorySlug } from '../../types/domain';

const VALID_CATEGORIES: ReadonlyArray<ShopCategorySlug | 'all'> = [
  'all',
  'vintage',
  'thrift',
  'secondhand',
  'streetwear',
  'local-brand',
  'avant-garde',
];

const VALID_PRICES: ReadonlyArray<PriceFilterValue> = [
  'all',
  'under-200k',
  'budget',
  'mid',
  'premium',
  'luxury',
];

const VALID_SORTS: ReadonlyArray<ShopSortKey> = [
  'featured',
  'distance',
  'price-asc',
  'price-desc',
  'checkins',
  'rating',
];

const DISTANCE_OPTIONS = [
  { value: 'all', label: 'Any distance' },
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
] as const;

const PRICE_LABELS: Record<PriceFilterValue, string> = {
  all: 'Any Price',
  'under-200k': 'Under 200K',
  budget: 'Budget (Under 400K)',
  mid: 'Mid-Range (300K–1.5M)',
  premium: 'Premium (500K–3M)',
  luxury: 'Atelier / Archive (1M+)',
};

interface DiscoveryExplorerProps {
  mode: 'discover' | 'shops';
}

function SuggestionRowIcon({ kind }: { kind: DiscoverySuggestionItem['kind'] }) {
  if (kind === 'shop') return <Store className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  if (kind === 'area') return <MapPin className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  if (kind === 'style') return <Tag className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
  return <Compass className="h-4 w-4 text-[#575752] shrink-0" aria-hidden="true" />;
}

function DiscoveryExplorer({ mode }: DiscoveryExplorerProps) {
  const { shops, categories, styles, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Hydrate initial state from URL params
  const parseParamCategory = (raw: string | null): ShopCategorySlug | 'all' =>
    raw && VALID_CATEGORIES.includes(raw as ShopCategorySlug | 'all')
      ? (raw as ShopCategorySlug | 'all')
      : 'all';
  const parseParamPrice = (raw: string | null): PriceFilterValue =>
    raw && VALID_PRICES.includes(raw as PriceFilterValue) ? (raw as PriceFilterValue) : 'all';
  const parseParamSort = (raw: string | null): ShopSortKey =>
    raw && VALID_SORTS.includes(raw as ShopSortKey) ? (raw as ShopSortKey) : 'featured';

  const [query, setQuery] = useState<string>(() => searchParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState<ShopCategorySlug | 'all'>(() =>
    parseParamCategory(searchParams.get('category'))
  );
  const [selectedStyle, setSelectedStyle] = useState<string>(() => searchParams.get('style') ?? 'all');
  const [selectedPrice, setSelectedPrice] = useState<PriceFilterValue>(() =>
    parseParamPrice(searchParams.get('price'))
  );
  const [selectedArea, setSelectedArea] = useState<string>(() => searchParams.get('area') ?? 'all');
  const [selectedDistance, setSelectedDistance] = useState<string>(() => searchParams.get('dist') ?? 'all');
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(
    () => searchParams.get('openNow') === '1' || searchParams.get('openNow') === 'true'
  );
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(
    () => searchParams.get('verified') === '1' || searchParams.get('verified') === 'true'
  );
  const [sortKey, setSortKey] = useState<ShopSortKey>(() => parseParamSort(searchParams.get('sort')));
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  // Autocomplete & Recent Searches state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchInputId = useId();
  const listboxId = useId();

  // Re-sync when URL search params change via external navigation (e.g., GlobalSearch or Category shortcut)
  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
    setSelectedCategory(parseParamCategory(searchParams.get('category')));
    setSelectedStyle(searchParams.get('style') ?? 'all');
    setSelectedPrice(parseParamPrice(searchParams.get('price')));
    setSelectedArea(searchParams.get('area') ?? 'all');
    setSelectedDistance(searchParams.get('dist') ?? 'all');
    setOpenNowOnly(searchParams.get('openNow') === '1' || searchParams.get('openNow') === 'true');
    setVerifiedOnly(searchParams.get('verified') === '1' || searchParams.get('verified') === 'true');
    setSortKey(parseParamSort(searchParams.get('sort')));
  }, [searchParams]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dropdownOpen]);

  useEffect(() => {
    setActiveSuggestionIdx(-1);
  }, [query]);

  // Sync current filter state to URL cleanly
  const syncUrlParams = useCallback(
    (overrides?: {
      q?: string;
      category?: ShopCategorySlug | 'all';
      style?: string;
      price?: PriceFilterValue;
      area?: string;
      dist?: string;
      openNow?: boolean;
      verified?: boolean;
      sort?: ShopSortKey;
    }) => {
      const qs = buildDiscoveryQueryString({
        q: overrides?.q !== undefined ? overrides.q : query,
        category: overrides?.category !== undefined ? overrides.category : selectedCategory,
        style: overrides?.style !== undefined ? overrides.style : selectedStyle,
        price: overrides?.price !== undefined ? overrides.price : selectedPrice,
        area: overrides?.area !== undefined ? overrides.area : selectedArea,
        dist: overrides?.dist !== undefined ? overrides.dist : selectedDistance,
        openNow: overrides?.openNow !== undefined ? overrides.openNow : openNowOnly,
        verified: overrides?.verified !== undefined ? overrides.verified : verifiedOnly,
        sort: overrides?.sort !== undefined ? overrides.sort : sortKey,
      });
      setSearchParams(new URLSearchParams(qs.replace(/^\?/, '')), { replace: true });
    },
    [
      query,
      selectedCategory,
      selectedStyle,
      selectedPrice,
      selectedArea,
      selectedDistance,
      openNowOnly,
      verifiedOnly,
      sortKey,
      setSearchParams,
    ]
  );

  const suggestions = useMemo(
    () => buildDiscoveryAutocomplete(query, { shops, categories, styles, areas }),
    [query, shops, categories, styles, areas]
  );

  const deferredQuery = useDeferredValue(query);
  const referenceOrigin = userLocation ?? HCMC_CENTER;
  const maxDistanceKm = selectedDistance !== 'all' ? Number(selectedDistance) : null;

  const filteredShops = useMemo(() => {
    const matched = filterShops(shops, {
      query: deferredQuery,
      category: selectedCategory,
      style: selectedStyle,
      area: selectedArea,
      priceTier: selectedPrice,
      openNowOnly,
      verifiedOnly,
      maxDistanceKm,
      userLocation: referenceOrigin,
    });
    return sortShops(matched, sortKey, referenceOrigin);
  }, [
    shops,
    deferredQuery,
    selectedCategory,
    selectedStyle,
    selectedArea,
    selectedPrice,
    openNowOnly,
    verifiedOnly,
    maxDistanceKm,
    referenceOrigin,
    sortKey,
  ]);

  const showDistanceOnCards = selectedDistance !== 'all' || sortKey === 'distance' || Boolean(userLocation);

  const mapHandoffUrl = useMemo(
    () =>
      buildMapHandoffUrl({
        q: query,
        category: selectedCategory,
        style: selectedStyle,
        price: selectedPrice,
        area: selectedArea,
        openNow: openNowOnly,
        verified: verifiedOnly,
        sort: sortKey,
      }),
    [query, selectedCategory, selectedStyle, selectedPrice, selectedArea, openNowOnly, verifiedOnly, sortKey]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    if (query.trim()) {
      chips.push({
        id: 'chip-q',
        label: `Search: “${query.trim()}”`,
        onRemove: () => {
          setQuery('');
          syncUrlParams({ q: '' });
        },
      });
    }
    if (selectedCategory !== 'all') {
      const cat = categories.find((c) => c.slug === selectedCategory);
      chips.push({
        id: 'chip-cat',
        label: `Category: ${cat?.name ?? selectedCategory}`,
        onRemove: () => {
          setSelectedCategory('all');
          syncUrlParams({ category: 'all' });
        },
      });
    }
    if (selectedStyle !== 'all') {
      const st = styles.find((s) => s.slug === selectedStyle);
      chips.push({
        id: 'chip-style',
        label: `Style: ${st?.name ?? selectedStyle}`,
        onRemove: () => {
          setSelectedStyle('all');
          syncUrlParams({ style: 'all' });
        },
      });
    }
    if (selectedPrice !== 'all') {
      chips.push({
        id: 'chip-price',
        label: `Price: ${PRICE_LABELS[selectedPrice]}`,
        onRemove: () => {
          setSelectedPrice('all');
          syncUrlParams({ price: 'all' });
        },
      });
    }
    if (selectedArea !== 'all') {
      const ar = areas.find((a) => a.slug === selectedArea);
      chips.push({
        id: 'chip-area',
        label: `District: ${ar?.name ?? selectedArea}`,
        onRemove: () => {
          setSelectedArea('all');
          syncUrlParams({ area: 'all' });
        },
      });
    }
    if (selectedDistance !== 'all') {
      chips.push({
        id: 'chip-dist',
        label: `Within ${selectedDistance} km`,
        onRemove: () => {
          setSelectedDistance('all');
          syncUrlParams({ dist: 'all' });
        },
      });
    }
    if (openNowOnly) {
      chips.push({
        id: 'chip-open',
        label: 'Open now',
        onRemove: () => {
          setOpenNowOnly(false);
          syncUrlParams({ openNow: false });
        },
      });
    }
    if (verifiedOnly) {
      chips.push({
        id: 'chip-verified',
        label: 'Field verified',
        onRemove: () => {
          setVerifiedOnly(false);
          syncUrlParams({ verified: false });
        },
      });
    }
    return chips;
  }, [
    query,
    selectedCategory,
    selectedStyle,
    selectedPrice,
    selectedArea,
    selectedDistance,
    openNowOnly,
    verifiedOnly,
    categories,
    styles,
    areas,
    syncUrlParams,
  ]);

  const handleClearAll = useCallback(() => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedStyle('all');
    setSelectedPrice('all');
    setSelectedArea('all');
    setSelectedDistance('all');
    setOpenNowOnly(false);
    setVerifiedOnly(false);
    setSortKey('featured');
    setSearchParams({}, { replace: true });
    setDropdownOpen(false);
  }, [setSearchParams]);

  const handleApplyFilters = () => {
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      setRecentSearches(addRecentSearch(trimmed));
    }
    syncUrlParams();
    setDropdownOpen(false);
    pushToast(
      `Showing ${filteredShops.length} ${filteredShops.length === 1 ? 'store' : 'stores'}`,
      'neutral'
    );
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setUserLocation({ lat: HCMC_CENTER.lat, lng: HCMC_CENTER.lng });
      setSortKey('distance');
      syncUrlParams({ sort: 'distance' });
      pushToast('Using District 1 center for distance sorting', 'neutral');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortKey('distance');
        syncUrlParams({ sort: 'distance' });
        setLocating(false);
        pushToast('Updated distances from your current location', 'success');
      },
      () => {
        setUserLocation({ lat: HCMC_CENTER.lat, lng: HCMC_CENTER.lng });
        setSortKey('distance');
        syncUrlParams({ sort: 'distance' });
        setLocating(false);
        pushToast('Location unavailable — sorting by distance from District 1', 'neutral');
      },
      { timeout: 5000 }
    );
  };

  const handleSelectSuggestion = (item: DiscoverySuggestionItem) => {
    setRecentSearches(addRecentSearch(item.searchTerm));
    setDropdownOpen(false);
    setActiveSuggestionIdx(-1);

    if (item.kind === 'shop' && item.href) {
      navigate(item.href);
      return;
    }
    if (item.kind === 'category' && item.categorySlug) {
      setSelectedCategory(item.categorySlug);
      setQuery('');
      syncUrlParams({ category: item.categorySlug, q: '' });
      return;
    }
    if (item.kind === 'area' && item.areaSlug) {
      setSelectedArea(item.areaSlug);
      setQuery('');
      syncUrlParams({ area: item.areaSlug, q: '' });
      return;
    }
    if (item.kind === 'style' && item.styleSlug) {
      setSelectedStyle(item.styleSlug);
      setQuery('');
      syncUrlParams({ style: item.styleSlug, q: '' });
      return;
    }

    setQuery(item.searchTerm);
    syncUrlParams({ q: item.searchTerm });
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      setRecentSearches(addRecentSearch(trimmed));
    }
    setDropdownOpen(false);
    syncUrlParams({ q: trimmed });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      if (!dropdownOpen) setDropdownOpen(true);
      if (suggestions.length > 0) {
        e.preventDefault();
        setActiveSuggestionIdx((prev) =>
          getNextKeyboardIndex(
            prev,
            e.key as 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
            suggestions.length
          )
        );
      }
      return;
    }
    if (e.key === 'Enter' && activeSuggestionIdx >= 0 && suggestions[activeSuggestionIdx]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestionIdx]);
      return;
    }
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      setActiveSuggestionIdx(-1);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 lg:space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-6">
          <div>
            <p className="text-xs font-medium text-[#575752]">
              {mode === 'discover'
                ? 'Ho Chi Minh City · Discovery & Search'
                : 'Ho Chi Minh City · Complete Shop Directory'}
            </p>
            <h1 className="mt-1.5 font-display text-3xl lg:text-4xl font-bold text-[#111111]">
              {mode === 'discover' ? 'Discover Stores' : 'Saigon Shop Directory'}
            </h1>
            <p className="mt-2 text-sm text-[#575752] max-w-2xl">
              Search in English or Vietnamese (with or without accents), filter by budget under
              200K VND, district, style, or distance, and jump straight into the live map.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {mode === 'shops' && (
              <Link
                to="/submit-shop"
                className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm font-medium text-[#111111] hover:bg-[#EFEFEB] whitespace-nowrap transition-colors"
              >
                Submit Missing Shop
              </Link>
            )}
            <Link
              to={mapHandoffUrl}
              data-testid="discovery-open-map"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap transition-colors"
            >
              <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              Open on Map
            </Link>
          </div>
        </div>

        {/* Search Input with Autocomplete, Recent Searches, & Suggestions */}
        <div
          ref={searchBoxRef}
          className="relative"
          onBlur={(e) => {
            if (!searchBoxRef.current?.contains(e.relatedTarget as Node | null)) {
              setDropdownOpen(false);
              setActiveSuggestionIdx(-1);
            }
          }}
        >
          <form onSubmit={handleSearchFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <label htmlFor={searchInputId} className="sr-only">
                Search Ho Chi Minh City clothing shops, styles, or districts
              </label>
              <Search
                className="h-4 w-4 text-[#787872] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id={searchInputId}
                name="q"
                type="text"
                role="combobox"
                autoComplete="off"
                spellCheck={false}
                aria-autocomplete="list"
                aria-expanded={dropdownOpen}
                aria-controls={listboxId}
                value={query}
                onFocus={() => {
                  setRecentSearches(readRecentSearches());
                  setDropdownOpen(true);
                }}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  setDropdownOpen(true);
                  syncUrlParams({ q: next });
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search vintage, Thảo Điền, Quận 1, Lầu Ba, denim…"
                className="w-full min-h-[46px] pl-10 pr-10 rounded-lg border border-[#D8D8D1] bg-white text-sm text-[#111111] placeholder:text-[#787872] focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    syncUrlParams({ q: '' });
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-md flex items-center justify-center text-[#575752] hover:text-[#111111] hover:bg-[#EFEFEB] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-lg bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setFiltersExpanded((prev) => !prev)}
                aria-expanded={filtersExpanded}
                className={`min-h-[46px] px-3.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  filtersExpanded
                    ? 'border-[#111111] bg-[#EFEFEB] text-[#111111]'
                    : 'border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}</span>
              </button>
            </div>
          </form>

          {/* Autocomplete + Recent Searches + Suggestions Dropdown */}
          {dropdownOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-xl bg-white border border-[#E3E3DD] shadow-[0_18px_40px_-14px_rgba(17,17,17,0.18)] overflow-hidden">
              {recentSearches.length > 0 && (
                <div className="border-b border-[#EFEFEB]">
                  <div className="px-4 py-2 bg-[#FAF9F7] flex items-center justify-between text-[11px] text-[#787872]">
                    <span>Recent searches</span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setRecentSearches(clearRecentSearches());
                      }}
                      className="text-[#C83E2B] hover:underline font-medium cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="px-4 py-2.5 flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex items-center rounded-md border border-[#E3E3DD] bg-[#F7F7F5] text-xs text-[#111111]"
                      >
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setQuery(term);
                            setDropdownOpen(false);
                            syncUrlParams({ q: term });
                          }}
                          className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#C83E2B] cursor-pointer"
                        >
                          <Clock className="h-3 w-3 text-[#787872]" aria-hidden="true" />
                          <span>{term}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${term} from recent searches`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setRecentSearches(removeRecentSearch(term));
                          }}
                          className="min-h-[32px] px-1.5 text-[#787872] hover:text-[#111111] cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-4 py-2 border-b border-[#EFEFEB] bg-[#FAF9F7] flex items-center justify-between text-[11px] text-[#787872]">
                <span>
                  {query.trim()
                    ? `Autocomplete suggestions for “${query.trim()}”`
                    : 'Suggested Saigon searches'}
                </span>
                <span className="font-mono">↑↓ · Enter</span>
              </div>

              {suggestions.length === 0 ? (
                <div className="px-4 py-4 text-xs text-[#575752]">
                  No quick suggestions for “{query.trim()}”. Press Enter to view full search results
                  or try “Vintage”, “Thảo Điền”, or “Quận 1”.
                </div>
              ) : (
                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label="Discovery search suggestions"
                  className="divide-y divide-[#F3F3EE] max-h-72 overflow-y-auto overscroll-contain"
                >
                  {suggestions.map((item, idx) => {
                    const isSelected = idx === activeSuggestionIdx;
                    return (
                      <li
                        key={item.id}
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveSuggestionIdx(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(item);
                        }}
                        className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#F3F3EE]' : 'hover:bg-[#FAF9F7]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SuggestionRowIcon kind={item.kind} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#111111] truncate">{item.label}</p>
                            <p className="text-xs text-[#575752] truncate">{item.subtitle}</p>
                          </div>
                        </div>
                        <span className="text-[11px] text-[#787872] capitalize shrink-0">
                          {item.kind}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Interactive Category Tabs */}
        <FilterButtonGroup
          label="Category filter"
          value={selectedCategory}
          onChange={(nextCat) => {
            setSelectedCategory(nextCat);
            syncUrlParams({ category: nextCat });
          }}
          options={[
            { value: 'all', label: 'All Categories' },
            ...categories.map((c) => ({ value: c.slug, label: c.name })),
          ]}
        />

        {/* Advanced Filter Panel (Price incl. Under 200K, District, Style, Distance, Sort, Apply & Clear) */}
        {filtersExpanded && (
          <section
            aria-label="Advanced store filters"
            className="rounded-xl bg-white border border-[#E3E3DD] p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label
                  htmlFor="discovery-price-select"
                  className="block text-xs font-medium text-[#575752] mb-1.5"
                >
                  Price Band
                </label>
                <select
                  id="discovery-price-select"
                  value={selectedPrice}
                  onChange={(e) => {
                    const next = e.target.value as PriceFilterValue;
                    setSelectedPrice(next);
                    syncUrlParams({ price: next });
                  }}
                  className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
                >
                  <option value="all">Any Price</option>
                  <option value="under-200k">Under 200K VND</option>
                  <option value="budget">Budget (Under 400K)</option>
                  <option value="mid">Mid-Range (300K–1.5M)</option>
                  <option value="premium">Premium (500K–3M)</option>
                  <option value="luxury">Atelier / Archive (1M+)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="discovery-area-select"
                  className="block text-xs font-medium text-[#575752] mb-1.5"
                >
                  District
                </label>
                <select
                  id="discovery-area-select"
                  value={selectedArea}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedArea(next);
                    syncUrlParams({ area: next });
                  }}
                  className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
                >
                  <option value="all">All Districts</option>
                  {areas.map((a) => (
                    <option key={a.slug} value={a.slug}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discovery-style-select"
                  className="block text-xs font-medium text-[#575752] mb-1.5"
                >
                  Style
                </label>
                <select
                  id="discovery-style-select"
                  value={selectedStyle}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedStyle(next);
                    syncUrlParams({ style: next });
                  }}
                  className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
                >
                  <option value="all">All Styles</option>
                  {styles.map((st) => (
                    <option key={st.slug} value={st.slug}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discovery-distance-select"
                  className="block text-xs font-medium text-[#575752] mb-1.5"
                >
                  Distance
                </label>
                <select
                  id="discovery-distance-select"
                  value={selectedDistance}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedDistance(next);
                    syncUrlParams({ dist: next });
                  }}
                  className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
                >
                  {DISTANCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="discovery-sort-select"
                  className="block text-xs font-medium text-[#575752] mb-1.5"
                >
                  Sort By
                </label>
                <select
                  id="discovery-sort-select"
                  value={sortKey}
                  onChange={(e) => {
                    const next = e.target.value as ShopSortKey;
                    setSortKey(next);
                    syncUrlParams({ sort: next });
                  }}
                  className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] focus-visible:border-[#111111]"
                >
                  <option value="featured">Featured</option>
                  <option value="distance">Nearest first</option>
                  <option value="price-asc">Price: Low–High</option>
                  <option value="price-desc">Price: High–Low</option>
                  <option value="checkins">Most Check-ins</option>
                  <option value="rating">Top Rated</option>
                </select>
              </div>
            </div>

            {/* Quick Budget Chips + Checkboxes + Apply / Clear Actions */}
            <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next: PriceFilterValue =
                      selectedPrice === 'under-200k' ? 'all' : 'under-200k';
                    setSelectedPrice(next);
                    syncUrlParams({ price: next });
                  }}
                  aria-pressed={selectedPrice === 'under-200k'}
                  className={`min-h-[38px] px-3 rounded-md border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    selectedPrice === 'under-200k'
                      ? 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
                      : 'bg-[#F7F7F5] text-[#111111] border-[#D8D8D1] hover:border-[#111111]'
                  }`}
                >
                  Under 200K
                </button>

                <label className="inline-flex items-center gap-2 min-h-[38px] text-xs text-[#111111] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={openNowOnly}
                    onChange={(e) => {
                      setOpenNowOnly(e.target.checked);
                      syncUrlParams({ openNow: e.target.checked });
                    }}
                    className="h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
                  />
                  <span>Open now (Saigon)</span>
                </label>

                <label className="inline-flex items-center gap-2 min-h-[38px] text-xs text-[#111111] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => {
                      setVerifiedOnly(e.target.checked);
                      syncUrlParams({ verified: e.target.checked });
                    }}
                    className="h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
                  />
                  <span>Field verified</span>
                </label>

                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  className="min-h-[38px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                  {locating ? 'Locating…' : userLocation ? 'Location active' : 'Use my location'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="min-h-[40px] px-3 rounded-md text-xs font-medium text-[#C83E2B] hover:bg-[#FEF6F5] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleApplyFilters}
                  className="min-h-[40px] px-4 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Active Filter Summary + Result Count Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="discovery-results-count"
              className="font-mono text-xs font-medium text-[#111111] tabular-nums"
            >
              Showing {filteredShops.length} of {shops.length}{' '}
              {filteredShops.length === 1 ? 'store' : 'stores'}
            </span>

            {activeFilterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="min-h-[32px] px-2.5 rounded-md border border-[#D8D8D1] bg-white text-xs text-[#111111] hover:border-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3 text-[#787872]" aria-hidden="true" />
              </button>
            ))}
          </div>

          {activeFilterChips.length > 0 && (
            <Link
              to={mapHandoffUrl}
              className="text-xs font-semibold text-[#C83E2B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              View these {filteredShops.length} on map
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {/* Results Grid / Loading / Error / Empty */}
        {loadingCatalog ? (
          <ShopGridSkeleton />
        ) : catalogError ? (
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        ) : filteredShops.length === 0 ? (
          <EmptyState
            title="No Saigon stores match this search"
            description={
              query.trim()
                ? `No listings matched “${query.trim()}” with your current filters. Clear your search or widen the price/district filters to restore results.`
                : 'No listings matched this filter combination. Reset filters to browse all Ho Chi Minh City shops.'
            }
            actionLabel="Clear search & filters"
            onAction={handleClearAll}
          />
        ) : (
          <div
            data-testid="discovery-results-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredShops.map((shop) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                distanceKm={showDistanceOnCards ? haversineDistanceKm(referenceOrigin, shop) : null}
                onQuickView={(s) => setQuickViewShop(s)}
              />
            ))}
          </div>
        )}

        {/* Style & Area Quick Links */}
        <section className="pt-8 border-t border-[#E3E3DD] grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111111]">Browse Styles</h2>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#575752]">
              {styles.map((s) => (
                <Link
                  key={s.slug}
                  to={`/style/${s.slug}`}
                  className="hover:text-[#111111] underline-offset-4 hover:underline"
                >
                  {s.name}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#111111]">Browse Districts</h2>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#575752]">
              {areas.map((a) => (
                <Link
                  key={a.slug}
                  to={`/area/${a.slug}`}
                  className="hover:text-[#111111] underline-offset-4 hover:underline"
                >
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

export function DiscoverPage() {
  return <DiscoveryExplorer mode="discover" />;
}

export function ShopsDirectoryPage() {
  return <DiscoveryExplorer mode="shops" />;
}

export function TaxonomyPage({ mode }: { mode: 'category' | 'style' | 'area' }) {
  const { slug = '' } = useParams();
  const { shops, categories, styles, areas, loadingCatalog } = useAppState();
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);
  const navigate = useNavigate();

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
        mapUrl: `/map?style=${encodeURIComponent(slug)}`,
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
            description="Know a great spot that belongs in this index? Browse all shops or submit it for verification."
            actionLabel="Browse all shops"
            onAction={() => navigate('/discover')}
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
