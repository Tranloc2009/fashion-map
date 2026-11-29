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
  Sparkles,
  Store,
  Tag,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { AnimatedGridPattern } from '../../components/magicui';
import { ShopCard } from '../../components/shops/ShopCard';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  BottomSheet,
  EmptyState,
  ErrorState,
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
  'under-100k',
  'under-200k',
  'under-500k',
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
  'under-100k': 'Under 100K',
  'under-200k': 'Under 200K',
  'under-500k': 'Under 500K',
  budget: 'Budget (Under 400K)',
  mid: 'Mid-Range (300K–1.5M)',
  premium: 'Premium (500K–3M)',
  luxury: 'Atelier / Archive (1M+)',
};

interface DiscoveryExplorerProps {
  mode: 'discover' | 'shops';
}

function SuggestionRowIcon({ kind }: { kind: DiscoverySuggestionItem['kind'] }) {
  if (kind === 'shop') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#792EFF]/15 text-[#792EFF] flex items-center justify-center shrink-0">
        <Store className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (kind === 'area') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#20DFFF]/25 text-[#0E7490] flex items-center justify-center shrink-0">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (kind === 'style') {
    return (
      <span className="h-7 w-7 rounded-lg bg-[#FF3D9A]/15 text-[#FF3D9A] flex items-center justify-center shrink-0">
        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="h-7 w-7 rounded-lg bg-[#FF6B24]/15 text-[#FF6B24] flex items-center justify-center shrink-0">
      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

function DiscoveryExplorer({ mode }: DiscoveryExplorerProps) {
  const { shops, categories, styles, areas, loadingCatalog, catalogError, reloadCatalog } =
    useAppState();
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
  const [selectedDistance, setSelectedDistance] = useState<string>(
    () => searchParams.get('dist') ?? 'all'
  );
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(
    () => searchParams.get('openNow') === '1' || searchParams.get('openNow') === 'true'
  );
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(
    () => searchParams.get('verified') === '1' || searchParams.get('verified') === 'true'
  );
  const [sortKey, setSortKey] = useState<ShopSortKey>(() => parseParamSort(searchParams.get('sort')));
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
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

  const showDistanceOnCards =
    selectedDistance !== 'all' || sortKey === 'distance' || Boolean(userLocation);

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
    [
      query,
      selectedCategory,
      selectedStyle,
      selectedPrice,
      selectedArea,
      openNowOnly,
      verifiedOnly,
      sortKey,
    ]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; colorClass: string; onRemove: () => void }> = [];
    if (query.trim()) {
      chips.push({
        id: 'chip-q',
        label: `Search: “${query.trim()}”`,
        colorClass: 'bg-[#151322] text-white border-[#151322]',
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
        colorClass: 'bg-[#792EFF] text-white border-[#151322]',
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
        colorClass: 'bg-[#B34DFF] text-white border-[#151322]',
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
        colorClass: 'bg-[#FF6B24] text-[#151322] border-[#151322]',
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
        colorClass: 'bg-[#245BFF] text-white border-[#151322]',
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
        colorClass: 'bg-[#20DFFF] text-[#151322] border-[#151322]',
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
        colorClass: 'bg-[#FF3D9A] text-white border-[#151322]',
        onRemove: () => {
          setOpenNowOnly(false);
          syncUrlParams({ openNow: false });
        },
      });
    }
    if (verifiedOnly) {
      chips.push({
        id: 'chip-verified',
        label: 'Verified',
        colorClass: 'bg-[#D7FF38] text-[#151322] border-[#151322]',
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
    setMobileFiltersOpen(false);
    pushToast(
      `Showing ${filteredShops.length} ${filteredShops.length === 1 ? 'store' : 'stores'}`,
      'success'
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

  const renderFilterControls = (idPrefix: string) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label
            htmlFor={`${idPrefix}-price-select`}
            className="block font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#FF6B24] mb-1.5"
          >
            Price Band
          </label>
          <select
            id={`${idPrefix}-price-select`}
            value={selectedPrice}
            onChange={(e) => {
              const next = e.target.value as PriceFilterValue;
              setSelectedPrice(next);
              syncUrlParams({ price: next });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] focus-visible:border-[#FF6B24]"
          >
            <option value="all">Any Price</option>
            <option value="under-100k">Under 100K VND</option>
            <option value="under-200k">Under 200K VND</option>
            <option value="under-500k">Under 500K VND</option>
            <option value="budget">Budget (Under 400K)</option>
            <option value="mid">Mid-Range (300K–1.5M)</option>
            <option value="premium">Premium (500K–3M)</option>
            <option value="luxury">Atelier / Archive (1M+)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-area-select`}
            className="block font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#245BFF] mb-1.5"
          >
            District
          </label>
          <select
            id={`${idPrefix}-area-select`}
            value={selectedArea}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedArea(next);
              syncUrlParams({ area: next });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] focus-visible:border-[#245BFF]"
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
            htmlFor={`${idPrefix}-style-select`}
            className="block font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#792EFF] mb-1.5"
          >
            Style Tag
          </label>
          <select
            id={`${idPrefix}-style-select`}
            value={selectedStyle}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedStyle(next);
              syncUrlParams({ style: next });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] focus-visible:border-[#792EFF]"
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
            htmlFor={`${idPrefix}-distance-select`}
            className="block font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#0E7490] mb-1.5"
          >
            Distance
          </label>
          <select
            id={`${idPrefix}-distance-select`}
            value={selectedDistance}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedDistance(next);
              syncUrlParams({ dist: next });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] focus-visible:border-[#20DFFF]"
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
            htmlFor={`${idPrefix}-sort-select`}
            className="block font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#FF3D9A] mb-1.5"
          >
            Sort By
          </label>
          <select
            id={`${idPrefix}-sort-select`}
            value={sortKey}
            onChange={(e) => {
              const next = e.target.value as ShopSortKey;
              setSortKey(next);
              syncUrlParams({ sort: next });
            }}
            className="w-full min-h-[44px] px-3 rounded-xl border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] focus-visible:border-[#FF3D9A]"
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

      <div className="pt-3 border-t border-[#DDD6F6] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="min-h-[40px] px-3.5 rounded-full border-2 border-[#151322] bg-[#20DFFF] text-xs font-extrabold text-[#151322] hover:bg-[#0FCBE8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            {locating ? 'Locating…' : userLocation ? 'Location active' : 'Use my location'}
          </button>

          <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-full border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={openNowOnly}
              onChange={(e) => {
                setOpenNowOnly(e.target.checked);
                syncUrlParams({ openNow: e.target.checked });
              }}
              className="h-4 w-4 rounded accent-[#FF3D9A]"
            />
            <span>Open now (Saigon)</span>
          </label>

          <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-full border-2 border-[#151322]/20 bg-white text-xs font-bold text-[#151322] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => {
                setVerifiedOnly(e.target.checked);
                syncUrlParams({ verified: e.target.checked });
              }}
              className="h-4 w-4 rounded accent-[#792EFF]"
            />
            <span>Field verified</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          {activeFilterChips.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="min-h-[40px] px-3.5 rounded-xl border-2 border-[#FF3D9A] text-xs font-extrabold text-[#BE185D] hover:bg-[#FFEAF4] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleApplyFilters}
            className="min-h-[40px] px-5 rounded-xl bg-[#792EFF] text-white border-2 border-[#151322] shadow-[2px_2px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.04em] hover:bg-[#621CE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AppShell fullBleed>
      {/* DOPAMINE DISCOVERY HEADER (PURPLE_BLUE Gradient + AnimatedGridPattern) */}
      <section className="relative overflow-hidden bg-dopamine-purple-blue text-white border-b-4 border-[#151322]">
        <AnimatedGridPattern
          width={44}
          height={44}
          numSquares={20}
          maxOpacity={0.16}
          className="fill-white/15 stroke-white/15"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 lg:px-8 py-10 lg:py-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D7FF38] text-[#151322] border-2 border-[#151322] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-[0.12em]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {mode === 'discover'
                  ? 'HO CHI MINH CITY · DISCOVERY ENGINE'
                  : 'HO CHI MINH CITY · SHOP DIRECTORY'}
              </span>
              <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.03em] leading-[0.98] text-white">
                {mode === 'discover' ? 'FIND YOUR NEXT FAVORITE.' : 'ALL SAIGON FASHION SPOTS.'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-white/90 max-w-2xl leading-relaxed">
                Independent fashion, hidden vintage rooms and local labels. Search in English or
                Vietnamese with or without accents.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end shrink-0">
              {mode === 'shops' && (
                <Link
                  to="/submit-shop"
                  className="min-h-[46px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl border-2 border-[#151322] bg-white text-[#151322] shadow-[3px_3px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.05em] hover:bg-[#D7FF38] whitespace-nowrap transition-colors"
                >
                  Submit Missing Shop
                </Link>
              )}
              <Link
                to={mapHandoffUrl}
                data-testid="discovery-open-map"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] shadow-[4px_4px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.05em] hover:bg-[#C6F01E] whitespace-nowrap transition-colors"
              >
                <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                Open on Map
              </Link>
            </div>
          </div>

          {/* Search Input inside Gradient Header */}
          <div
            ref={searchBoxRef}
            className="relative mt-7 max-w-4xl"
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
                  className="h-4 w-4 text-[#792EFF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  placeholder="Find vintage, Thảo Điền, Quận 1, Lầu Ba, streetwear, sneakers..."
                  className="w-full min-h-[52px] pl-11 pr-11 rounded-2xl border-2 border-[#151322] bg-white text-sm font-medium text-[#151322] placeholder:text-[#6E6787] shadow-[4px_4px_0px_#151322] focus-visible:border-[#245BFF] focus-visible:ring-4 focus-visible:ring-[#D7FF38]/60 focus-visible:outline-none"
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
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-xl flex items-center justify-center text-[#4A4461] hover:text-[#FF3D9A] hover:bg-[#F0ECFF] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="min-h-[52px] px-6 rounded-2xl bg-[#151322] text-[#D7FF38] border-2 border-[#151322] shadow-[4px_4px_0px_#FF3D9A] font-display text-sm font-extrabold uppercase tracking-[0.04em] hover:bg-[#211D31] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.innerWidth < 1024) {
                      setMobileFiltersOpen(true);
                    } else {
                      setDesktopFiltersOpen((prev) => !prev);
                    }
                  }}
                  aria-expanded={desktopFiltersOpen || mobileFiltersOpen}
                  className="min-h-[52px] px-4 rounded-2xl border-2 border-[#151322] bg-white text-[#151322] shadow-[4px_4px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.04em] inline-flex items-center gap-1.5 hover:bg-[#D7FF38] whitespace-nowrap cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
                  </span>
                </button>
              </div>
            </form>

            {/* Autocomplete + Recent Searches Dropdown */}
            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-30 rounded-2xl bg-white border-2 border-[#151322] shadow-[6px_6px_0px_#151322] overflow-hidden text-[#151322]">
                {recentSearches.length > 0 && (
                  <div className="border-b border-[#DDD6F6]">
                    <div className="px-4 py-2 bg-[#F8F7FF] flex items-center justify-between text-[11px] font-mono uppercase text-[#4A4461]">
                      <span>Recent searches</span>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setRecentSearches(clearRecentSearches())}
                        className="text-[#FF3D9A] hover:underline font-bold cursor-pointer"
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="px-4 py-2.5 flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <div
                          key={term}
                          className="inline-flex items-center rounded-full border border-[#792EFF]/35 bg-[#F0ECFF] text-xs font-semibold text-[#151322]"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setQuery(term);
                              setDropdownOpen(false);
                              syncUrlParams({ q: term });
                            }}
                            className="min-h-[32px] pl-2.5 pr-1.5 inline-flex items-center gap-1.5 hover:text-[#792EFF] cursor-pointer"
                          >
                            <Clock className="h-3 w-3 text-[#792EFF]" aria-hidden="true" />
                            <span>{term}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${term} from recent searches`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setRecentSearches(removeRecentSearch(term))}
                            className="min-h-[32px] px-1.5 text-[#6E6787] hover:text-[#FF3D9A] cursor-pointer"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="px-4 py-2 border-b border-[#DDD6F6] bg-[#F8F7FF] flex items-center justify-between text-[11px] font-mono text-[#4A4461]">
                  <span>
                    {query.trim()
                      ? `Suggestions for “${query.trim()}”`
                      : 'Suggested Saigon searches'}
                  </span>
                  <span className="text-[#792EFF] font-bold">↑↓ · Enter</span>
                </div>

                {suggestions.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-[#4A4461]">
                    No quick suggestions for “{query.trim()}”. Press Enter to search or try
                    “Vintage”, “Thảo Điền”, or “Quận 1”.
                  </div>
                ) : (
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label="Discovery search suggestions"
                    className="divide-y divide-[#F0ECFF] max-h-72 overflow-y-auto overscroll-contain"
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
                            isSelected ? 'bg-[#F0ECFF]' : 'hover:bg-[#F8F7FF]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SuggestionRowIcon kind={item.kind} />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#151322] truncate">
                                {item.label}
                              </p>
                              <p className="text-xs text-[#4A4461] truncate">{item.subtitle}</p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] font-bold uppercase text-[#792EFF] shrink-0">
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

      {/* MAIN DISCOVERY BODY */}
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 pb-24 lg:pb-16 space-y-6">
        {/* Color-Coded Pill Filter Bar (Category=Purple, Price=Tangerine, District=Blue, Distance=Cyan, Open Now=Pink, Verified=Lime) */}
        <div className="space-y-3">
          <div
            role="group"
            aria-label="Category filter pills"
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                syncUrlParams({ category: 'all' });
              }}
              aria-pressed={selectedCategory === 'all'}
              className={`min-h-[42px] px-4 rounded-full border-2 text-xs font-display font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                selectedCategory === 'all'
                  ? 'bg-[#792EFF] text-white border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-white text-[#151322] border-[#151322]/20 hover:border-[#792EFF]'
              }`}
            >
              All Vibes
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    syncUrlParams({ category: cat.slug });
                  }}
                  aria-pressed={active}
                  className={`min-h-[42px] px-4 rounded-full border-2 text-xs font-display font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-[#792EFF] text-white border-[#151322] shadow-[2px_2px_0px_#151322]'
                      : 'bg-white text-[#151322] border-[#151322]/20 hover:border-[#792EFF]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Quick Color-Coded Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Tangerine Price Quick Pill */}
            <button
              type="button"
              onClick={() => {
                const next: PriceFilterValue =
                  selectedPrice === 'under-200k' ? 'all' : 'under-200k';
                setSelectedPrice(next);
                syncUrlParams({ price: next });
              }}
              aria-pressed={selectedPrice === 'under-200k'}
              className={`min-h-[40px] px-3.5 rounded-full border-2 text-xs font-bold cursor-pointer transition-all ${
                selectedPrice === 'under-200k'
                  ? 'bg-[#FF6B24] text-[#151322] border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-[#FFF1E8] text-[#C2410C] border-[#FF6B24]/40 hover:border-[#FF6B24]'
              }`}
            >
              Under 200K VND
            </button>

            {/* Electric Blue District Quick Pill */}
            <button
              type="button"
              onClick={() => {
                const next = selectedArea === 'district-1' ? 'all' : 'district-1';
                setSelectedArea(next);
                syncUrlParams({ area: next });
              }}
              aria-pressed={selectedArea === 'district-1'}
              className={`min-h-[40px] px-3.5 rounded-full border-2 text-xs font-bold cursor-pointer transition-all ${
                selectedArea === 'district-1'
                  ? 'bg-[#245BFF] text-white border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-[#EDF2FF] text-[#1E40AF] border-[#245BFF]/35 hover:border-[#245BFF]'
              }`}
            >
              District 1
            </button>

            {/* Cyber Cyan Distance Quick Pill */}
            <button
              type="button"
              onClick={() => {
                const next = selectedDistance === '5' ? 'all' : '5';
                setSelectedDistance(next);
                syncUrlParams({ dist: next });
              }}
              aria-pressed={selectedDistance === '5'}
              className={`min-h-[40px] px-3.5 rounded-full border-2 text-xs font-bold cursor-pointer transition-all ${
                selectedDistance === '5'
                  ? 'bg-[#20DFFF] text-[#151322] border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-[#E6FCFF] text-[#0E7490] border-[#20DFFF]/50 hover:border-[#0E7490]'
              }`}
            >
              Within 5 km
            </button>

            {/* Hot Pink Open Now Pill */}
            <button
              type="button"
              onClick={() => {
                const next = !openNowOnly;
                setOpenNowOnly(next);
                syncUrlParams({ openNow: next });
              }}
              aria-pressed={openNowOnly}
              className={`min-h-[40px] px-3.5 rounded-full border-2 text-xs font-bold cursor-pointer transition-all ${
                openNowOnly
                  ? 'bg-[#FF3D9A] text-white border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-[#FFEAF4] text-[#BE185D] border-[#FF3D9A]/40 hover:border-[#FF3D9A]'
              }`}
            >
              Open Now
            </button>

            {/* Acid Lime Verified Pill */}
            <button
              type="button"
              onClick={() => {
                const next = !verifiedOnly;
                setVerifiedOnly(next);
                syncUrlParams({ verified: next });
              }}
              aria-pressed={verifiedOnly}
              className={`min-h-[40px] px-3.5 rounded-full border-2 text-xs font-bold cursor-pointer transition-all ${
                verifiedOnly
                  ? 'bg-[#D7FF38] text-[#151322] border-[#151322] shadow-[2px_2px_0px_#151322]'
                  : 'bg-[#F7FFE0] text-[#3F6212] border-[#84CC16]/50 hover:border-[#151322]'
              }`}
            >
              Verified Only
            </button>
          </div>
        </div>

        {/* Desktop Collapsible Advanced Filter Drawer */}
        {desktopFiltersOpen && (
          <section
            aria-label="Advanced store filters"
            className="hidden lg:block rounded-3xl bg-white border-2 border-[#151322] shadow-[5px_5px_0px_#792EFF] p-5"
          >
            {renderFilterControls('desktop-discovery')}
          </section>
        )}

        {/* Result Header + Removable Active Filter Pills + Sort & Map Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t-2 border-[#DDD6F6]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="discovery-results-count"
              className="font-display text-sm font-extrabold text-[#151322] tabular-nums"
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
                className={`min-h-[34px] px-3 rounded-full border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${chip.colorClass}`}
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3 opacity-85" aria-hidden="true" />
              </button>
            ))}

            {activeFilterChips.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[34px] px-2.5 text-xs font-extrabold text-[#BE185D] hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="quick-sort-select" className="sr-only">
              Sort results
            </label>
            <select
              id="quick-sort-select"
              value={sortKey}
              onChange={(e) => {
                const next = e.target.value as ShopSortKey;
                setSortKey(next);
                syncUrlParams({ sort: next });
              }}
              className="min-h-[40px] px-3 rounded-xl border-2 border-[#151322] bg-white text-xs font-bold text-[#151322]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="distance">Nearest first</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="checkins">Most Check-ins</option>
              <option value="rating">Top Rated</option>
            </select>

            <Link
              to={mapHandoffUrl}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#151322] text-[#20DFFF] text-xs font-display font-extrabold inline-flex items-center gap-1.5 hover:bg-[#792EFF] hover:text-white transition-colors whitespace-nowrap"
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Map
            </Link>
          </div>
        </div>

        {/* Results Grid / Loading / Error / Empty with Suggested Categories */}
        {loadingCatalog ? (
          <ShopGridSkeleton count={8} />
        ) : catalogError ? (
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        ) : filteredShops.length === 0 ? (
          <div className="space-y-4">
            <EmptyState
              title="No Saigon stores match this search"
              description={
                query.trim()
                  ? `No listings matched “${query.trim()}” with your current filters. Reset filters or try one of the popular Saigon vibes below.`
                  : 'No listings matched this filter combination. Clear filters to browse all Ho Chi Minh City shops.'
              }
              actionLabel="Clear Filters"
              onAction={handleClearAll}
            />
            <div className="flex flex-wrap items-center justify-center gap-2">
              {categories.slice(0, 5).map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => {
                    handleClearAll();
                    setSelectedCategory(cat.slug);
                    syncUrlParams({ category: cat.slug, q: '' });
                  }}
                  className="min-h-[40px] px-4 rounded-full border-2 border-[#151322] bg-white text-xs font-bold text-[#151322] hover:bg-[#D7FF38] cursor-pointer"
                >
                  Try {cat.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            data-testid="discovery-results-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          >
            {filteredShops.map((shop, idx) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                aspectRatio={idx % 3 === 0 ? '4/5' : '4/3'}
                distanceKm={
                  showDistanceOnCards ? haversineDistanceKm(referenceOrigin, shop) : null
                }
                onQuickView={(s) => setQuickViewShop(s)}
              />
            ))}
          </div>
        )}

        {/* Colorful Style & District Explorer Footer Band */}
        <section className="pt-8 border-t-2 border-[#DDD6F6] grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#151322] text-white p-6 border-2 border-[#151322] shadow-[4px_4px_0px_#792EFF]">
            <h2 className="font-display text-lg font-extrabold text-[#D7FF38] uppercase">
              Browse Saigon Styles
            </h2>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {styles.map((s) => (
                <Link
                  key={s.slug}
                  to={`/style/${s.slug}`}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-[#FF3D9A] text-xs font-bold text-white inline-flex items-center transition-colors"
                >
                  {s.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 border-2 border-[#151322] shadow-[4px_4px_0px_#20DFFF]">
            <h2 className="font-display text-lg font-extrabold text-[#151322] uppercase">
              Browse Districts
            </h2>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {areas.map((a) => (
                <Link
                  key={a.slug}
                  to={`/area/${a.slug}`}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#F0ECFF] border border-[#792EFF]/35 hover:bg-[#245BFF] hover:text-white text-xs font-bold text-[#151322] inline-flex items-center transition-colors"
                >
                  {a.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Mobile Filter Drawer (BottomSheet) */}
      <BottomSheet
        open={mobileFiltersOpen}
        title="Filter Saigon Shops"
        onClose={() => setMobileFiltersOpen(false)}
      >
        {renderFilterControls('mobile-discovery')}
      </BottomSheet>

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
        <div className="rounded-3xl bg-dopamine-purple-pink text-white border-2 border-[#151322] shadow-[5px_5px_0px_#151322] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-[#D7FF38]">
              {meta.kicker}
            </p>
            <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold uppercase capitalize">
              {meta.title}
            </h1>
            <p className="mt-2 text-sm text-white/90 max-w-2xl">{meta.description}</p>
          </div>
          <Link
            to={meta.mapUrl}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] font-display text-xs font-extrabold uppercase inline-flex items-center gap-1.5 hover:bg-[#C6F01E] whitespace-nowrap transition-colors self-start sm:self-end"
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
