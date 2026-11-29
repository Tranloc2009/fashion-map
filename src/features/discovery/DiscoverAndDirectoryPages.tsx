import React, { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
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
import { BlurFade, ShimmerButton, TextAnimate } from '../../components/magicui';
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
import discoverEditorialBanner from '../../assets/images/saigon_discover_editorial_banner_1795970884775.jpg';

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

const QUICK_BUDGET_SHORTCUTS: Array<{ value: PriceFilterValue; label: string }> = [
  { value: 'under-200k', label: 'Under 200K' },
  { value: 'budget', label: 'Under 400K' },
  { value: 'mid', label: '300K–1.5M' },
  { value: 'premium', label: 'Atelier 500K+' },
];

interface DiscoveryExplorerProps {
  mode: 'discover' | 'shops';
}

function SuggestionRowIcon({ kind }: { kind: DiscoverySuggestionItem['kind'] }) {
  if (kind === 'shop') return <Store className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  if (kind === 'area') return <MapPin className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  if (kind === 'style') return <Tag className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
  return <Compass className="h-4 w-4 text-[#52504A] shrink-0" aria-hidden="true" />;
}

function DiscoveryExplorer({ mode }: DiscoveryExplorerProps) {
  const { shops, categories, styles, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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

  // Collapsible by default so the editorial photography grid commands immediate viewport presence!
  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(false);
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchInputId = useId();
  const listboxId = useId();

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
    setFiltersExpanded(false);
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

  const useEditorialRhythm = filteredShops.length >= 3;

  return (
    <AppShell fullBleed headerTone="obsidian">
      {/* ========================================================================
          FULL-BLEED DARK ARCHITECTURAL EDITORIAL HEADER
      ======================================================================== */}
      <section className="relative bg-[#0A0A09] text-[#F4F1EA] overflow-visible border-b border-white/15">
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={discoverEditorialBanner}
            alt="Minimalist raw concrete Saigon streetwear gallery interior with brushed steel racks"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0A0A09]/95 via-[#0A0A09]/78 to-[#0A0A09]/55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0A0A09] via-transparent to-[#0A0A09]/40"
          />
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 lg:px-8 pt-5 pb-5 lg:pt-9 lg:pb-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:gap-6">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em]">
                <span className="h-2 w-2 bg-[#E63B1E] shrink-0" aria-hidden="true" />
                <span className="text-[#E63B1E] font-semibold">
                  {mode === 'discover' ? 'INDEX 01 / DISCOVERY' : 'INDEX 02 / DIRECTORY'}
                </span>
                <span className="text-white/55 truncate">
                  · HCMC · {shops.length} SPACES
                </span>
              </div>

              <div className="mt-2 flex items-end justify-between gap-3">
                <h1 className="font-display text-[clamp(2rem,5.4vw,4.5rem)] font-extrabold uppercase tracking-[-0.045em] leading-[0.88] text-[#F4F1EA]">
                  <TextAnimate animation="blurInUp" by="word" once as="span">
                    {mode === 'discover' ? 'Discover Saigon' : 'Saigon Shop Index'}
                  </TextAnimate>
                </h1>

                {/* Compact mobile Open on Map pill right beside title so search + grid move up! */}
                <Link
                  to={mapHandoffUrl}
                  className="lg:hidden min-h-[38px] px-3 py-1.5 rounded-sm bg-[#E63B1E] text-white font-mono text-[10px] uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1.5 shrink-0 hover:bg-[#C72E14] transition-colors"
                >
                  <MapIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Map</span>
                </Link>
              </div>

              <p className="mt-2 text-xs sm:text-sm text-white/70 max-w-xl leading-relaxed line-clamp-2">
                Search in English or Vietnamese, slice by VND rack tier, district, or silhouette,
                and jump straight into the live map.
              </p>
            </div>

            <div className="hidden lg:flex flex-wrap items-center gap-3 self-end shrink-0">
              {mode === 'shops' && (
                <Link
                  to="/submit-shop"
                  className="min-h-[46px] inline-flex items-center justify-center px-5 py-2.5 rounded-sm border border-white/25 bg-white/5 text-[#F4F1EA] font-mono text-xs uppercase tracking-[0.12em] font-medium hover:border-white hover:bg-white hover:text-[#0A0A09] whitespace-nowrap transition-colors"
                >
                  Submit Shop
                </Link>
              )}
              <Link
                to={mapHandoffUrl}
                data-testid="discovery-open-map"
                className="inline-flex"
              >
                <ShimmerButton
                  type="button"
                  background="#E63B1E"
                  shimmerColor="#FFFFFF"
                  borderRadius="2px"
                  className="min-h-[46px] px-5 font-mono text-xs uppercase tracking-[0.14em] font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open on Map</span>
                  </span>
                </ShimmerButton>
              </Link>
            </div>
          </div>

          {/* Central Prominent Search Bar with Autocomplete & Recent Searches */}
          <div
            ref={searchBoxRef}
            className="relative mt-4 lg:mt-6 max-w-4xl"
            onBlur={(e) => {
              if (!searchBoxRef.current?.contains(e.relatedTarget as Node | null)) {
                setDropdownOpen(false);
                setActiveSuggestionIdx(-1);
              }
            }}
          >
            <form onSubmit={handleSearchFormSubmit} className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <label htmlFor={searchInputId} className="sr-only">
                  Search Ho Chi Minh City clothing shops, styles, or districts
                </label>
                <Search
                  className="h-4 w-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  placeholder="Search vintage, Thảo Điền, Quận 1, denim…"
                  className="w-full min-h-[46px] lg:min-h-[50px] pl-10 pr-9 rounded-sm border border-white/25 bg-[#141413]/92 backdrop-blur-md text-sm text-[#F4F1EA] placeholder:text-white/45 focus-visible:border-[#E63B1E]"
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
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-sm flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="hidden sm:inline-flex items-center justify-center min-h-[46px] lg:min-h-[50px] px-5 rounded-sm bg-[#F4F1EA] text-[#0A0A09] font-mono text-xs uppercase tracking-[0.14em] font-semibold hover:bg-white transition-colors whitespace-nowrap cursor-pointer shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setFiltersExpanded((prev) => !prev)}
                aria-expanded={filtersExpanded}
                className={`min-h-[46px] lg:min-h-[50px] px-3.5 lg:px-4 rounded-sm border font-mono text-xs uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                  filtersExpanded || activeFilterChips.length > 0
                    ? 'border-[#E63B1E] bg-[#E63B1E] text-white'
                    : 'border-white/25 bg-white/8 text-[#F4F1EA] hover:border-white'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>
                  Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
                </span>
              </button>
            </form>

            {/* Autocomplete + Recent Searches Dropdown */}
            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-sm bg-[#F4F1EA] border border-[#0A0A09] shadow-[0_24px_48px_-14px_rgba(10,10,9,0.5)] overflow-hidden text-[#0E0E0D]">
                {recentSearches.length > 0 && (
                  <div className="border-b border-[#D8D3C8]">
                    <div className="px-4 py-2 bg-[#EAE6DC] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
                      <span>Recent searches</span>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setRecentSearches(clearRecentSearches())}
                        className="text-[#E63B1E] hover:underline font-semibold cursor-pointer"
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="px-4 py-2.5 flex flex-wrap gap-1.5 bg-white">
                      {recentSearches.map((term) => (
                        <div
                          key={term}
                          className="inline-flex items-center rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs text-[#0E0E0D]"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setQuery(term);
                              setDropdownOpen(false);
                              syncUrlParams({ q: term });
                            }}
                            className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#E63B1E] cursor-pointer"
                          >
                            <Clock className="h-3 w-3 text-[#7A776F]" aria-hidden="true" />
                            <span>{term}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${term} from recent searches`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setRecentSearches(removeRecentSearch(term))}
                            className="min-h-[32px] px-1.5 text-[#7A776F] hover:text-[#0E0E0D] cursor-pointer"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="px-4 py-2 border-b border-[#D8D3C8] bg-[#EAE6DC] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
                  <span>
                    {query.trim()
                      ? `Autocomplete for “${query.trim()}”`
                      : 'Suggested Saigon searches'}
                  </span>
                  <span>↑↓ · Enter</span>
                </div>

                {suggestions.length === 0 ? (
                  <div className="px-4 py-4 bg-white text-xs text-[#52504A]">
                    No quick suggestions for “{query.trim()}”. Press Enter to view results or try
                    “Vintage”, “Thảo Điền”, or “Quận 1”.
                  </div>
                ) : (
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label="Discovery search suggestions"
                    className="divide-y divide-[#EAE6DC] bg-white max-h-72 overflow-y-auto overscroll-contain"
                  >
                    {suggestions.map((item, idx) => {
                      const isSelected = idx === activeSuggestionIdx;
                      return (
                        <li
                          key={item.id}
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveSuggestionIdx(idx)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectSuggestion(item)}
                          className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#EAE6DC]' : 'hover:bg-[#F4F1EA]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SuggestionRowIcon kind={item.kind} />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0E0E0D] truncate">
                                {item.label}
                              </p>
                              <p className="text-xs text-[#52504A] truncate">{item.subtitle}</p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#7A776F] shrink-0">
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
        </div>
      </section>

      {/* ========================================================================
          ARCHITECTURAL CONTROL RAIL — Categories, Budget & Style Shortcuts
      ======================================================================== */}
      <section className="bg-[#EAE6DC] border-b border-[#D8D3C8]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-3 space-y-2.5">
          {/* Row 1: Category Filter Rail + Instant Budget & Open Now */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <FilterButtonGroup
                label="Category filter"
                value={selectedCategory}
                onChange={(nextCat) => {
                  setSelectedCategory(nextCat);
                  syncUrlParams({ category: nextCat });
                }}
                options={[
                  { value: 'all', label: 'All Formats' },
                  ...categories.map((c) => ({ value: c.slug, label: c.name })),
                ]}
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
              {QUICK_BUDGET_SHORTCUTS.map((b) => {
                const active = selectedPrice === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => {
                      const next: PriceFilterValue = active ? 'all' : b.value;
                      setSelectedPrice(next);
                      syncUrlParams({ price: next });
                    }}
                    aria-pressed={active}
                    className={`min-h-[34px] px-2.5 rounded-sm border font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E63B1E] text-white border-[#E63B1E]'
                        : 'bg-[#F4F1EA] text-[#0E0E0D] border-[#D8D3C8] hover:border-[#0A0A09]'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  const next = !openNowOnly;
                  setOpenNowOnly(next);
                  syncUrlParams({ openNow: next });
                }}
                aria-pressed={openNowOnly}
                className={`min-h-[34px] px-2.5 rounded-sm border font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  openNowOnly
                    ? 'bg-[#0A0A09] text-[#F4F1EA] border-[#0A0A09]'
                    : 'bg-white text-[#52504A] border-[#D8D3C8] hover:border-[#0A0A09] hover:text-[#0E0E0D]'
                }`}
              >
                Open Now
              </button>
            </div>
          </div>

          {/* Row 2: Style Quick-Discovery Strip */}
          <div className="hidden sm:flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-[#D8D3C8]">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7A776F] shrink-0 mr-1">
              STYLES:
            </span>
            {styles.map((st) => {
              const active = selectedStyle === st.slug;
              return (
                <button
                  key={st.slug}
                  type="button"
                  onClick={() => {
                    const next = active ? 'all' : st.slug;
                    setSelectedStyle(next);
                    syncUrlParams({ style: next });
                  }}
                  aria-pressed={active}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-sm font-mono text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0A0A09] text-[#F4F1EA] font-semibold'
                      : 'text-[#52504A] hover:text-[#E63B1E]'
                  }`}
                >
                  #{st.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================================
          MAIN EDITORIAL DISCOVERY CANVAS
      ======================================================================== */}
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-5 lg:py-9 pb-24 lg:pb-16 space-y-6 lg:space-y-8">
        {/* Collapsible Advanced Filter Drawer */}
        {filtersExpanded && (
          <section
            aria-label="Advanced store filters"
            className="border border-[#0A0A09] bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EAE6DC]">
              <p className="font-mono text-xs uppercase tracking-[0.16em] font-semibold text-[#0E0E0D]">
                Refine Saigon Archive Filters
              </p>
              <button
                type="button"
                onClick={() => setFiltersExpanded(false)}
                aria-label="Close advanced filters"
                className="h-8 w-8 rounded-sm flex items-center justify-center text-[#52504A] hover:bg-[#EAE6DC] hover:text-[#0E0E0D] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div>
                <label
                  htmlFor="discovery-price-select"
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A] mb-1.5"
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
                  className="w-full min-h-[42px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A] mb-1.5"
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
                  className="w-full min-h-[42px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A] mb-1.5"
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
                  className="w-full min-h-[42px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A] mb-1.5"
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
                  className="w-full min-h-[42px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A] mb-1.5"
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
                  className="w-full min-h-[42px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] focus-visible:border-[#0A0A09]"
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

            <div className="pt-4 border-t border-[#EAE6DC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 min-h-[38px] text-xs font-medium text-[#0E0E0D] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={openNowOnly}
                    onChange={(e) => {
                      setOpenNowOnly(e.target.checked);
                      syncUrlParams({ openNow: e.target.checked });
                    }}
                    className="h-4 w-4 rounded-sm border-[#D8D3C8] accent-[#E63B1E]"
                  />
                  <span>Open now (Saigon)</span>
                </label>

                <label className="inline-flex items-center gap-2 min-h-[38px] text-xs font-medium text-[#0E0E0D] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => {
                      setVerifiedOnly(e.target.checked);
                      syncUrlParams({ verified: e.target.checked });
                    }}
                    className="h-4 w-4 rounded-sm border-[#D8D3C8] accent-[#E63B1E]"
                  />
                  <span>Field verified</span>
                </label>

                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  className="min-h-[38px] px-3 rounded-sm border border-[#D8D3C8] bg-[#F4F1EA] text-xs font-medium text-[#0E0E0D] hover:border-[#0A0A09] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-[#E63B1E]" aria-hidden="true" />
                  {locating ? 'Locating…' : userLocation ? 'Location active' : 'Use my location'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="min-h-[40px] px-3 rounded-sm text-xs font-semibold text-[#E63B1E] hover:bg-[#FEF2F0] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset all
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleApplyFilters}
                  className="min-h-[40px] px-5 rounded-sm bg-[#0A0A09] text-[#F4F1EA] font-mono text-xs uppercase tracking-[0.12em] font-semibold hover:bg-[#E63B1E] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Active Filter Summary + Result Count Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D8D3C8]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="discovery-results-count"
              className="font-mono text-xs uppercase tracking-[0.12em] font-semibold text-[#0E0E0D] tabular-nums"
            >
              Showing {filteredShops.length} of {shops.length}{' '}
              {filteredShops.length === 1 ? 'space' : 'spaces'}
            </span>

            {activeFilterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="min-h-[30px] px-2.5 rounded-sm border border-[#0A0A09] bg-white font-mono text-[11px] text-[#0E0E0D] hover:bg-[#0A0A09] hover:text-[#F4F1EA] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}

            {activeFilterChips.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#E63B1E] hover:underline px-1.5 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="quick-sort-inline" className="sr-only">
              Sort results
            </label>
            <select
              id="quick-sort-inline"
              value={sortKey}
              onChange={(e) => {
                const next = e.target.value as ShopSortKey;
                setSortKey(next);
                syncUrlParams({ sort: next });
              }}
              className="min-h-[36px] px-3 rounded-sm border border-[#D8D3C8] bg-white font-mono text-[11px] uppercase tracking-[0.08em] text-[#0E0E0D] focus-visible:border-[#0A0A09]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="distance">Sort: Nearest</option>
              <option value="price-asc">Sort: Price Low–High</option>
              <option value="price-desc">Sort: Price High–Low</option>
              <option value="checkins">Sort: Most Visited</option>
              <option value="rating">Sort: Top Rated</option>
            </select>

            {activeFilterChips.length > 0 && (
              <Link
                to={mapHandoffUrl}
                className="font-mono text-[11px] uppercase tracking-[0.12em] font-semibold text-[#E63B1E] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Map ({filteredShops.length})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {/* Variable-Size Editorial Shop Grid */}
        {loadingCatalog ? (
          <ShopGridSkeleton />
        ) : catalogError ? (
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        ) : filteredShops.length === 0 ? (
          <EmptyState
            title="No Saigon spaces match this query"
            description={
              query.trim()
                ? `No listings matched “${query.trim()}” with your current filters. Clear your search or widen the price/district filters.`
                : 'No listings matched this filter combination. Reset filters to browse all Ho Chi Minh City shops.'
            }
            actionLabel="Reset search & filters"
            onAction={handleClearAll}
          />
        ) : (
          <div
            data-testid="discovery-results-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8"
          >
            {filteredShops.map((shop, idx) => {
              const isLeadFeature = useEditorialRhythm && idx === 0;
              const isMidSpread = useEditorialRhythm && idx === 6 && filteredShops.length >= 8;
              const isFeaturedSpread = isLeadFeature || isMidSpread;
              const editorialIdx = String(idx + 1).padStart(2, '0');
              const distanceKm = showDistanceOnCards
                ? haversineDistanceKm(referenceOrigin, shop)
                : null;

              return (
                <div
                  key={shop.id}
                  className={isFeaturedSpread ? 'sm:col-span-2 lg:col-span-2' : ''}
                >
                  <BlurFade delay={Math.min(idx * 0.04, 0.24)} inView>
                    <ShopCard
                      shop={shop}
                      variant={isFeaturedSpread ? 'featured' : 'editorial'}
                      aspectRatio="4/5"
                      indexLabel={editorialIdx}
                      distanceKm={distanceKm}
                      onQuickView={(s) => setQuickViewShop(s)}
                    />
                  </BlurFade>
                </div>
              );
            })}
          </div>
        )}

        {/* Architectural District & Style Index Directory */}
        <section className="pt-10 border-t border-[#0A0A09] grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E63B1E] font-semibold">
              INDEX / BY SILHOUETTE
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#0E0E0D]">
              Browse Styles
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {styles.map((s) => (
                <Link
                  key={s.slug}
                  to={`/style/${s.slug}`}
                  className="min-h-[38px] px-3.5 py-2 border border-[#D8D3C8] bg-white font-mono text-xs text-[#0E0E0D] hover:bg-[#0A0A09] hover:text-[#F4F1EA] hover:border-[#0A0A09] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>{s.name}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E63B1E] font-semibold">
              INDEX / BY NEIGHBORHOOD
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#0E0E0D]">
              Browse Saigon Districts
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {areas.map((a) => (
                <Link
                  key={a.slug}
                  to={`/area/${a.slug}`}
                  className="min-h-[38px] px-3.5 py-2 border border-[#D8D3C8] bg-white font-mono text-xs text-[#0E0E0D] hover:bg-[#0A0A09] hover:text-[#F4F1EA] hover:border-[#0A0A09] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>{a.name}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" aria-hidden="true" />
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
        kicker: 'CATEGORY ARCHIVE',
        title: cat?.name ?? slug.replace(/-/g, ' '),
        description: cat?.description ?? 'Curated clothing boutiques across Ho Chi Minh City.',
        mapUrl: `/map?category=${encodeURIComponent(slug)}`,
      };
    }
    if (mode === 'style') {
      const st = styles.find((s) => s.slug === slug);
      return {
        kicker: 'STYLE TAXONOMY',
        title: st?.name ?? slug.replace(/-/g, ' '),
        description: st?.description ?? 'Shops stocking this silhouette and editorial aesthetic.',
        mapUrl: `/map?style=${encodeURIComponent(slug)}`,
      };
    }
    const ar = areas.find((a) => a.slug === slug);
    return {
      kicker: 'SAIGON NEIGHBORHOOD',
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
    <AppShell fullBleed headerTone="obsidian">
      <section className="bg-[#0A0A09] text-[#F4F1EA] border-b border-white/15">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-10 lg:py-14 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E63B1E] font-semibold">
              {meta.kicker} · {matchingShops.length} SPACES
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.2rem,5vw,4.2rem)] font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[#F4F1EA]">
              {meta.title}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/70 max-w-2xl leading-relaxed">
              {meta.description}
            </p>
          </div>
          <Link
            to={meta.mapUrl}
            className="min-h-[44px] px-5 py-2.5 rounded-sm bg-[#E63B1E] text-white font-mono text-xs uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2 hover:bg-[#C72E14] whitespace-nowrap self-start sm:self-end transition-colors"
          >
            <span>Open on Map</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-10 pb-24 lg:pb-16">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
            {matchingShops.map((shop, idx) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                indexLabel={String(idx + 1).padStart(2, '0')}
                onQuickView={(s) => setQuickViewShop(s)}
              />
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
