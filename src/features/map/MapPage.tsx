import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Route as RouteIcon,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { LocalfitMap, type FocusRequest } from '../../components/map/LocalfitMap';
import { MapFilterPanel } from '../../components/map/MapFilterPanel';
import {
  DraggableBottomSheet,
  type BottomSheetSnap,
} from '../../components/map/DraggableBottomSheet';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import { MagicCard } from '../../components/magicui';
import {
  EmptyState,
  ErrorState,
  FilterButtonGroup,
  Modal,
  ResilientImage,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';
import {
  HCMC_CENTER,
  computeHcmcOpenStatus,
  filterShops,
  formatVndRange,
  hasSignificantCameraMove,
  sortShops,
  type MapCameraState,
  type MapViewportBounds,
  type ShopSortKey,
} from '../../lib/mapEngine';
import {
  countActiveMapFilters,
  readPersistedMapState,
  resolveInitialMapState,
  writePersistedMapState,
} from '../../lib/mapState';
import { matchesVietnameseQuery, type PriceFilterValue } from '../../lib/searchEngine';
import { api } from '../../services/api';
import type {
  GeocodeResult,
  Shop,
  ShopCategorySlug,
  ShoppingRoute,
} from '../../types/domain';

interface SearchSuggestion {
  id: string;
  kind: 'shop' | 'area' | 'place';
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  zoom: number;
  shop?: Shop;
  areaSlug?: string;
}

export function MapPage() {
  const { shops, categories, styles, areas, loadingCatalog, catalogError, reloadCatalog } =
    useAppState();
  const [searchParams, setSearchParams] = useSearchParams();

  // Hydrate initial state once from URL query params + persisted session map state
  const initialResolvedRef = useRef<ReturnType<typeof resolveInitialMapState> | null>(null);
  if (!initialResolvedRef.current) {
    initialResolvedRef.current = resolveInitialMapState(searchParams, readPersistedMapState());
  }
  const initial = initialResolvedRef.current;

  const [query, setQuery] = useState<string>(initial.state.query);
  const [selectedCategory, setSelectedCategory] = useState<ShopCategorySlug | 'all'>(
    initial.state.category
  );
  const [selectedArea, setSelectedArea] = useState<string>(initial.state.area);
  const [selectedStyle, setSelectedStyle] = useState<string>(initial.state.style);
  const [selectedPriceTier, setSelectedPriceTier] = useState<PriceFilterValue>(
    initial.state.priceTier
  );
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(initial.state.verifiedOnly);
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(initial.state.openNowOnly);
  const [sortKey, setSortKey] = useState<ShopSortKey>(initial.state.sortKey);
  const [boundsFilter, setBoundsFilter] = useState<MapViewportBounds | null>(
    initial.state.boundsFilter
  );

  const [selectedShopSlug, setSelectedShopSlug] = useState<string | null>(
    initial.state.selectedShopSlug
  );
  const [selectionPanRequestId, setSelectionPanRequestId] = useState<number>(0);

  const [activeRoute, setActiveRoute] = useState<ShoppingRoute | null>(null);
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [sheetSnap, setSheetSnap] = useState<BottomSheetSnap>(
    initial.state.selectedShopSlug ? 'half' : 'peek'
  );
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  // Camera & "Search this area" tracking
  const initialCameraRef = useRef<MapCameraState>(initial.state.camera);
  const latestCameraRef = useRef<MapCameraState>(initial.state.camera);
  const baselineCameraRef = useRef<MapCameraState>(initial.state.camera);
  const latestBoundsRef = useRef<MapViewportBounds | null>(null);
  const [cameraVersion, setCameraVersion] = useState(0);
  const [showSearchAreaButton, setShowSearchAreaButton] = useState(false);

  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusIdRef = useRef(0);

  // Live location suggestions state (MAP-SEARCH)
  const [geocodeResults, setGeocodeResults] = useState<GeocodeResult[]>([]);
  const [searchingGeo, setSearchingGeo] = useState(false);
  const [suggestionsOrigin, setSuggestionsOrigin] = useState<'desktop' | 'mobile' | null>(null);

  const triggerFocus = useCallback((lat: number, lng: number, zoom?: number) => {
    focusIdRef.current += 1;
    setFocusRequest({ id: focusIdRef.current, lat, lng, zoom });
  }, []);

  // Resolve deep-linked ?route=<slug>
  const initialRouteSlug = initial.explicitRouteSlug ?? '';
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

  // Center map ONLY when explicitly deep-linked via ?area=<slug>
  const appliedDeepLinkAreaRef = useRef(false);
  useEffect(() => {
    if (appliedDeepLinkAreaRef.current) return;
    if (initial.explicitAreaSlug && areas.length > 0) {
      const foundArea = areas.find((a) => a.slug === initial.explicitAreaSlug);
      if (foundArea) {
        appliedDeepLinkAreaRef.current = true;
        triggerFocus(foundArea.center.lat, foundArea.center.lng, 14);
      }
    }
  }, [initial.explicitAreaSlug, areas, triggerFocus]);

  // Center map ONLY when explicitly deep-linked via ?shop=<slug> or ?route=<slug>
  const appliedDeepLinkShopRef = useRef(false);
  useEffect(() => {
    if (shops.length === 0) return;
    if (initial.explicitShopSlug && !appliedDeepLinkShopRef.current) {
      const target = shops.find((s) => s.slug === initial.explicitShopSlug);
      if (target) {
        appliedDeepLinkShopRef.current = true;
        setSelectedShopSlug(target.slug);
        setSheetSnap('half');
        triggerFocus(target.lat, target.lng, 15);
      }
      return;
    }
    if (activeRoute && activeRoute.stopShopSlugs.length > 0) {
      const firstStop = shops.find((s) => s.slug === activeRoute.stopShopSlugs[0]);
      if (firstStop) {
        triggerFocus(firstStop.lat, firstStop.lng, 14.2);
      }
    }
  }, [shops, initial.explicitShopSlug, activeRoute, triggerFocus]);

  // Debounced live geocode suggestions as user types (MAP-SEARCH)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setGeocodeResults([]);
      setSearchingGeo(false);
      return;
    }

    let cancelled = false;
    setSearchingGeo(true);
    const timer = window.setTimeout(() => {
      api
        .geocode(trimmed)
        .then((res) => {
          if (!cancelled) {
            setGeocodeResults(res.results);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setGeocodeResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearchingGeo(false);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  // Persist map state (center, zoom, filters, query, selected area, bounds, selection)
  useEffect(() => {
    writePersistedMapState({
      version: 1,
      camera: latestCameraRef.current,
      query,
      category: selectedCategory,
      area: selectedArea,
      style: selectedStyle,
      priceTier: selectedPriceTier,
      verifiedOnly,
      openNowOnly,
      sortKey,
      selectedShopSlug,
      boundsFilter,
    });
  }, [
    cameraVersion,
    query,
    selectedCategory,
    selectedArea,
    selectedStyle,
    selectedPriceTier,
    verifiedOnly,
    openNowOnly,
    sortKey,
    selectedShopSlug,
    boundsFilter,
  ]);

  // Close shop preview with Escape key on desktop
  useEffect(() => {
    if (!selectedShopSlug) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mobileFiltersOpen) {
        setSelectedShopSlug(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedShopSlug, mobileFiltersOpen]);

  const deferredQuery = useDeferredValue(query);

  const filteredShops = useMemo(() => {
    const base = activeRoute
      ? shops.filter((s) => activeRoute.stopShopSlugs.includes(s.slug))
      : shops;
    const matched = filterShops(base, {
      query: deferredQuery,
      category: selectedCategory,
      area: selectedArea,
      style: selectedStyle,
      priceTier: selectedPriceTier,
      verifiedOnly,
      openNowOnly,
      bounds: boundsFilter,
    });
    return sortShops(matched, sortKey);
  }, [
    shops,
    activeRoute,
    deferredQuery,
    selectedCategory,
    selectedArea,
    selectedStyle,
    selectedPriceTier,
    verifiedOnly,
    openNowOnly,
    boundsFilter,
    sortKey,
  ]);

  const selectedShop = useMemo(
    () => (selectedShopSlug ? shops.find((s) => s.slug === selectedShopSlug) ?? null : null),
    [shops, selectedShopSlug]
  );

  // Combined live location suggestions (matching HCMC areas + shops + geocode index with Vietnamese accent support)
  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const list: SearchSuggestion[] = [];
    const seen = new Set<string>();

    for (const area of areas) {
      if (matchesVietnameseQuery(trimmed, [area.name, area.district, area.slug])) {
        const key = `area-${area.slug}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            id: key,
            kind: 'area',
            label: area.name,
            sublabel: 'District in Ho Chi Minh City',
            lat: area.center.lat,
            lng: area.center.lng,
            zoom: 14,
            areaSlug: area.slug,
          });
        }
      }
    }

    for (const shop of shops) {
      if (
        matchesVietnameseQuery(trimmed, [
          shop.name,
          shop.address,
          shop.district,
          shop.categoryName,
          ...shop.styleSlugs,
        ])
      ) {
        const key = `shop-${shop.slug}`;
        if (!seen.has(key) && list.length < 5) {
          seen.add(key);
          list.push({
            id: key,
            kind: 'shop',
            label: shop.name,
            sublabel: `${shop.categoryName} · ${shop.district}`,
            lat: shop.lat,
            lng: shop.lng,
            zoom: 15.2,
            shop,
          });
        }
      }
    }

    for (const place of geocodeResults) {
      const key = `place-${place.id}`;
      if (!seen.has(key) && list.length < 7) {
        seen.add(key);
        list.push({
          id: key,
          kind: 'place',
          label: place.label,
          sublabel: place.district,
          lat: place.lat,
          lng: place.lng,
          zoom: 15,
        });
      }
    }

    return list;
  }, [query, areas, shops, geocodeResults]);

  const activeFilterCount = useMemo(
    () =>
      countActiveMapFilters({
        query,
        category: selectedCategory,
        area: selectedArea,
        style: selectedStyle,
        priceTier: selectedPriceTier,
        verifiedOnly,
        openNowOnly,
        boundsFilter,
        hasActiveRoute: Boolean(activeRoute),
      }),
    [
      query,
      selectedCategory,
      selectedArea,
      selectedStyle,
      selectedPriceTier,
      verifiedOnly,
      openNowOnly,
      boundsFilter,
      activeRoute,
    ]
  );

  // Secondary (non-category) filter count for the Filters button badge
  const advancedFilterCount = useMemo(() => {
    let n = 0;
    if (selectedArea !== 'all') n += 1;
    if (selectedStyle !== 'all') n += 1;
    if (selectedPriceTier !== 'all') n += 1;
    if (verifiedOnly) n += 1;
    if (openNowOnly) n += 1;
    if (sortKey !== 'featured') n += 1;
    return n;
  }, [selectedArea, selectedStyle, selectedPriceTier, verifiedOnly, openNowOnly, sortKey]);

  const syncQueryParam = useCallback(
    (key: string, value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!value || value === 'all') {
            next.delete(key);
          } else {
            next.set(key, value);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Stable callback passed to React.memo(LocalfitMap)
  const handleSelectShop = useCallback((shop: Shop) => {
    setSelectedShopSlug(shop.slug);
    setSelectionPanRequestId((prev) => prev + 1);
    setMobileView('map');
    setSheetSnap('half');
  }, []);

  // Stable camera move handler passed to React.memo(LocalfitMap)
  const handleCameraChange = useCallback(
    (camera: MapCameraState, bounds: MapViewportBounds, userInitiated: boolean) => {
      latestCameraRef.current = camera;
      latestBoundsRef.current = bounds;
      setCameraVersion((v) => v + 1);

      if (userInitiated && hasSignificantCameraMove(baselineCameraRef.current, camera)) {
        setShowSearchAreaButton(true);
      }
    },
    []
  );

  // MAP-SEARCH-AREA: filter results to visible map bounds
  const handleSearchThisArea = useCallback(() => {
    if (!latestBoundsRef.current) return;
    setBoundsFilter({ ...latestBoundsRef.current });
    baselineCameraRef.current = { ...latestCameraRef.current };
    setShowSearchAreaButton(false);
    // Clear district lock if user explicitly searched a custom map bounding box
    if (selectedArea !== 'all') {
      setSelectedArea('all');
      syncQueryParam('area', 'all');
    }
  }, [selectedArea, syncQueryParam]);

  // MAP-RESET: clear all active filters, search query, route, and map bounds filter
  const handleResetFilters = useCallback(() => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedArea('all');
    setSelectedStyle('all');
    setSelectedPriceTier('all');
    setVerifiedOnly(false);
    setOpenNowOnly(false);
    setSortKey('featured');
    setBoundsFilter(null);
    setActiveRoute(null);
    setShowSearchAreaButton(false);
    setGeocodeResults([]);
    setSuggestionsOrigin(null);
    setSearchParams({}, { replace: true });
    baselineCameraRef.current = { ...HCMC_CENTER };
  }, [setSearchParams]);

  const handleAreaChange = useCallback(
    (nextArea: string) => {
      setSelectedArea(nextArea);
      setBoundsFilter(null);
      setShowSearchAreaButton(false);
      syncQueryParam('area', nextArea);
      const found = areas.find((a) => a.slug === nextArea);
      if (found) {
        triggerFocus(found.center.lat, found.center.lng, 14);
        baselineCameraRef.current = {
          lat: found.center.lat,
          lng: found.center.lng,
          zoom: 14,
        };
      }
    },
    [areas, syncQueryParam, triggerFocus]
  );

  const handleCategoryChange = useCallback(
    (nextCat: ShopCategorySlug | 'all') => {
      setSelectedCategory(nextCat);
      syncQueryParam('category', nextCat);
    },
    [syncQueryParam]
  );

  const handleSuggestionSelect = useCallback(
    (suggestion: SearchSuggestion) => {
      setSuggestionsOrigin(null);
      setMobileView('map');
      if (suggestion.kind === 'shop' && suggestion.shop) {
        setQuery(suggestion.shop.name);
        handleSelectShop(suggestion.shop);
        return;
      }
      if (suggestion.kind === 'area' && suggestion.areaSlug) {
        setQuery('');
        handleAreaChange(suggestion.areaSlug);
        return;
      }
      setQuery(suggestion.label);
      setBoundsFilter(null);
      setShowSearchAreaButton(false);
      triggerFocus(suggestion.lat, suggestion.lng, suggestion.zoom);
    },
    [handleAreaChange, handleSelectShop, triggerFocus]
  );

  const handleSearchSubmit = (origin: 'desktop' | 'mobile') => async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setGeocodeResults([]);
      setSuggestionsOrigin(null);
      return;
    }
    setSuggestionsOrigin(origin);
    setSearchingGeo(true);
    try {
      const res = await api.geocode(trimmed);
      setGeocodeResults(res.results);
      if (res.results.length === 1 && searchSuggestions.length === 0) {
        const first = res.results[0];
        triggerFocus(first.lat, first.lng, 15);
      }
    } catch {
      setGeocodeResults([]);
    } finally {
      setSearchingGeo(false);
    }
  };

  const categoryOptions = useMemo<Array<{ value: ShopCategorySlug | 'all'; label: string }>>(
    () => [
      { value: 'all', label: 'All' },
      ...categories.map((c) => ({ value: c.slug, label: c.name })),
    ],
    [categories]
  );

  const renderSearchSuggestionsDropdown = (origin: 'desktop' | 'mobile') => {
    if (suggestionsOrigin !== origin || query.trim().length < 2) return null;
    return (
      <div
        role="listbox"
        aria-label="Ho Chi Minh City location suggestions"
        className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#F4F1EA] border border-[#0A0A09] rounded-sm shadow-[0_18px_36px_-12px_rgba(10,10,9,0.45)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#EAE6DC] border-b border-[#D8D3C8] font-mono text-[10px] uppercase tracking-[0.12em] text-[#52504A]">
          <span>
            {searchingGeo ? 'Searching Saigon places…' : 'Location & store suggestions'}
          </span>
          <button
            type="button"
            onClick={() => setSuggestionsOrigin(null)}
            aria-label="Close location suggestions"
            className="p-1 -mr-1 cursor-pointer hover:text-[#0E0E0D]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {searchSuggestions.length === 0 && !searchingGeo ? (
          <p className="px-3 py-3 bg-white text-xs text-[#52504A]">
            No matching Saigon streets or stores for “{query.trim()}”.
          </p>
        ) : (
          <ul className="max-h-60 overflow-y-auto divide-y divide-[#EAE6DC] bg-white">
            {searchSuggestions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSuggestionSelect(item)}
                  className="w-full min-h-[44px] text-left px-3 py-2 text-xs hover:bg-[#F4F1EA] flex items-start gap-2.5 cursor-pointer transition-colors"
                >
                  <MapPin
                    className="h-3.5 w-3.5 text-[#E63B1E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0E0E0D] truncate">{item.label}</p>
                    <p className="text-[11px] text-[#52504A] truncate">{item.sublabel}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const renderShopList = (compactMobile = false) => {
    if (loadingCatalog) {
      return (
        <div className="p-4 space-y-3">
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      );
    }

    if (catalogError) {
      return (
        <div className="p-4">
          <ErrorState message={catalogError} onRetry={reloadCatalog} />
        </div>
      );
    }

    if (filteredShops.length === 0) {
      return (
        <div className="p-4">
          <EmptyState
            title="No matching stores"
            description="Try expanding the map area, switching category, or resetting active filters."
            actionLabel="Reset filters"
            onAction={handleResetFilters}
          />
        </div>
      );
    }

    return (
      <ul className="divide-y divide-[#E4E0D6]" data-testid="map-shop-list">
        {filteredShops.map((shop, idx) => {
          const isActive = selectedShop?.slug === shop.slug;
          const openStatus = computeHcmcOpenStatus(shop);
          const photo = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
          const idxLabel = String(idx + 1).padStart(2, '0');

          return (
            <li key={shop.id}>
              <button
                type="button"
                onClick={() => handleSelectShop(shop)}
                aria-pressed={isActive}
                className={`group w-full text-left flex items-stretch gap-3.5 transition-colors cursor-pointer border-l-[3px] ${
                  compactMobile ? 'pl-2.5 pr-1 py-3' : 'pl-3.5 pr-4 py-3.5'
                } ${
                  isActive
                    ? 'border-l-[#E63B1E] bg-[#F4F1EA]'
                    : 'border-l-transparent bg-white hover:bg-[#FAF8F3]'
                }`}
              >
                {/* Crisp portrait thumbnail */}
                <div className="relative w-[72px] h-[86px] shrink-0 overflow-hidden bg-[#141413] border border-[#D8D3C8]">
                  <ResilientImage
                    src={photo?.url}
                    alt={photo?.alt ?? shop.name}
                    fallbackTitle={shop.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                  <span className="absolute top-1 left-1 bg-[#0A0A09]/85 text-[#F4F1EA] font-mono text-[9px] font-semibold px-1 py-0.5 leading-none">
                    {idxLabel}
                  </span>
                </div>

                {/* Editorial metadata */}
                <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.1em]">
                      <span className="truncate text-[#52504A]">
                        <strong className="font-semibold text-[#E63B1E]">
                          {shop.categoryName}
                        </strong>
                        {' / '}
                        {shop.district}
                      </span>
                      <span className="tabular-nums font-semibold text-[#0E0E0D] shrink-0">
                        {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                      </span>
                    </div>

                    <p className="mt-1 font-display text-[17px] font-extrabold tracking-[-0.02em] text-[#0E0E0D] group-hover:text-[#E63B1E] transition-colors truncate">
                      {shop.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52504A] line-clamp-1">{shop.address}</p>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
                    <span
                      className={
                        openStatus.isOpen ? 'text-[#166534] font-semibold' : 'text-[#7A776F]'
                      }
                    >
                      {openStatus.label}
                    </span>
                    {shop.isVerified ? (
                      <span className="text-[#52504A]">FIELD VERIFIED</span>
                    ) : null}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <AppShell fullBleed headerTone="obsidian">
      <h1 className="sr-only">Interactive Ho Chi Minh City Fashion Map</h1>
      <div className="flex h-[calc(100dvh-52px-60px)] lg:h-[calc(100vh-64px)] relative overflow-hidden">
        {/* DESKTOP LEFT FASHION ATLAS SIDEBAR */}
        <aside
          aria-label="Store search and directory"
          className="hidden lg:flex lg:w-[420px] xl:w-[450px] shrink-0 flex-col bg-white border-r border-[#0A0A09] min-h-0"
        >
          {/* Obsidian Editorial Atlas Masthead */}
          <div className="px-4 py-3 bg-[#0A0A09] text-[#F4F1EA] flex items-center justify-between gap-2 shrink-0 border-b border-white/12">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
              <span className="h-2 w-2 bg-[#E63B1E]" aria-hidden="true" />
              <span className="font-semibold">SAIGON FASHION ATLAS</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/60 tabular-nums">
              10.77°N · 106.70°E
            </span>
          </div>

          {/* Left Search & Filter Header */}
          <div className="p-4 bg-[#F4F1EA] border-b border-[#D8D3C8] space-y-3 shrink-0">
            <form onSubmit={handleSearchSubmit('desktop')} className="relative">
              <label htmlFor="desktop-map-search" className="sr-only">
                Search shops, streets, or districts in Ho Chi Minh City
              </label>
              <Search
                className="h-4 w-4 text-[#7A776F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                aria-hidden="true"
              />
              <input
                id="desktop-map-search"
                type="search"
                autoComplete="off"
                data-control="MAP-SEARCH"
                value={query}
                onFocus={() => {
                  if (query.trim().length >= 2) setSuggestionsOrigin('desktop');
                }}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setQuery(nextVal);
                  setSuggestionsOrigin(nextVal.trim().length >= 2 ? 'desktop' : null);
                }}
                placeholder="Search shop, street, or district…"
                className="w-full min-h-[42px] pl-9 pr-9 rounded-sm border border-[#D8D3C8] bg-white text-sm text-[#0E0E0D] placeholder:text-[#7A776F] focus-visible:border-[#0A0A09]"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setGeocodeResults([]);
                    setSuggestionsOrigin(null);
                  }}
                  aria-label="Clear search query"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-sm flex items-center justify-center text-[#52504A] hover:text-[#0E0E0D] cursor-pointer z-10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}

              {renderSearchSuggestionsDropdown('desktop')}
            </form>

            {/* Category filter bar */}
            <FilterButtonGroup
              label="Filter stores by category"
              options={categoryOptions}
              value={selectedCategory}
              onChange={handleCategoryChange}
            />

            {/* Filter toggle + Reset row */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDesktopFiltersOpen((prev) => !prev)}
                aria-expanded={desktopFiltersOpen}
                data-control="MAP-FILTER"
                className={`min-h-[38px] px-3 rounded-sm border font-mono text-[11px] uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  desktopFiltersOpen || advancedFilterCount > 0
                    ? 'border-[#0A0A09] bg-[#0A0A09] text-[#F4F1EA]'
                    : 'border-[#D8D3C8] bg-white text-[#0E0E0D] hover:border-[#0A0A09]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Filters{advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ''}
                </span>
              </button>

              {activeFilterCount > 0 ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  data-control="MAP-RESET"
                  className="min-h-[38px] px-2.5 rounded-sm font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[#E63B1E] hover:bg-white inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset ({activeFilterCount})
                </button>
              ) : null}
            </div>

            {desktopFiltersOpen ? (
              <div className="pt-3 border-t border-[#D8D3C8]">
                <MapFilterPanel
                  idPrefix="desktop-filter"
                  areas={areas}
                  styles={styles}
                  selectedArea={selectedArea}
                  selectedStyle={selectedStyle}
                  selectedPriceTier={selectedPriceTier}
                  verifiedOnly={verifiedOnly}
                  openNowOnly={openNowOnly}
                  sortKey={sortKey}
                  activeFilterCount={activeFilterCount}
                  onAreaChange={handleAreaChange}
                  onStyleChange={setSelectedStyle}
                  onPriceTierChange={setSelectedPriceTier}
                  onVerifiedOnlyChange={setVerifiedOnly}
                  onOpenNowOnlyChange={setOpenNowOnly}
                  onSortChange={setSortKey}
                  onReset={handleResetFilters}
                />
              </div>
            ) : null}

            {activeRoute ? (
              <div className="flex items-center justify-between gap-2 rounded-sm bg-[#0A0A09] text-[#F4F1EA] px-3 py-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <RouteIcon className="h-3.5 w-3.5 text-[#E63B1E] shrink-0" aria-hidden="true" />
                  <span className="truncate font-mono text-[11px] uppercase tracking-[0.06em]">
                    Route: {activeRoute.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoute(null);
                    syncQueryParam('route', '');
                  }}
                  className="font-mono text-[11px] uppercase text-[#E63B1E] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>

          {/* Results Count Header */}
          <div className="px-4 py-2.5 border-b border-[#D8D3C8] bg-[#EAE6DC] flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.1em] shrink-0">
            <span
              data-testid="desktop-results-count"
              className="tabular-nums font-semibold text-[#0E0E0D]"
            >
              {filteredShops.length} {filteredShops.length === 1 ? 'space' : 'spaces'}
              {boundsFilter ? ' in map area' : ' in Ho Chi Minh City'}
            </span>
            {boundsFilter ? (
              <button
                type="button"
                onClick={() => setBoundsFilter(null)}
                className="font-semibold text-[#E63B1E] hover:underline cursor-pointer whitespace-nowrap"
              >
                Clear area
              </button>
            ) : null}
          </div>

          {/* Scrollable Desktop Shop List */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {renderShopList(false)}
          </div>
        </aside>

        {/* RIGHT / FULLSCREEN INTERACTIVE MAP WORKSPACE */}
        <section aria-label="Interactive Ho Chi Minh City map" className="flex-1 relative min-w-0">
          <LocalfitMap
            shops={filteredShops}
            selectedShop={selectedShop}
            selectionPanRequestId={selectionPanRequestId}
            initialCamera={initialCameraRef.current}
            onSelectShop={handleSelectShop}
            focusRequest={focusRequest}
            onCameraChange={handleCameraChange}
            controlsTopClass="top-[116px] lg:top-3"
          />

          {/* MAP-SEARCH-AREA: Appears after user pans or zooms the map */}
          <AnimatePresence>
            {showSearchAreaButton && mobileView === 'map' ? (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none absolute top-[116px] lg:top-3.5 left-1/2 -translate-x-1/2 z-20"
              >
                <button
                  type="button"
                  onClick={handleSearchThisArea}
                  data-control="MAP-SEARCH-AREA"
                  className="pointer-events-auto min-h-[44px] lg:min-h-[40px] px-4 py-2 rounded-sm bg-[#0A0A09] text-[#F4F1EA] border border-white/20 font-mono text-[11px] uppercase tracking-[0.12em] font-semibold shadow-xl hover:bg-[#E63B1E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  Search this area
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* DESKTOP RIGHT-PANE SHOP PREVIEW CARD wrapped in MagicCard */}
          <AnimatePresence>
            {selectedShop ? (
              <motion.div
                key={`desktop-preview-${selectedShop.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="hidden lg:block absolute bottom-4 right-4 z-20 w-[392px] max-w-[calc(100%-2rem)] shadow-[0_24px_48px_-12px_rgba(10,10,9,0.42)]"
              >
                <MagicCard
                  className="rounded-sm bg-white border border-[#0A0A09]"
                  gradientColor="#F4F1EA"
                  gradientFrom="#E63B1E"
                  gradientTo="#0A0A09"
                  gradientOpacity={0.38}
                >
                  <div className="p-4 max-h-[calc(100vh-240px)] overflow-y-auto">
                    <ShopPreviewPanel
                      shop={selectedShop}
                      compact
                      fromMap
                      onClose={() => setSelectedShopSlug(null)}
                    />
                  </div>
                </MagicCard>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* MOBILE FLOATING SEARCH + CATEGORY CHIPS + MAP/LIST TOGGLE */}
          {mobileView === 'map' ? (
            <div className="lg:hidden absolute top-3 left-3 right-3 z-20 space-y-2 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-1.5">
                <form onSubmit={handleSearchSubmit('mobile')} className="relative flex-1 min-w-0">
                  <label htmlFor="mobile-map-search" className="sr-only">
                    Search Saigon shops or streets
                  </label>
                  <Search
                    className="h-4 w-4 text-[#52504A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                    aria-hidden="true"
                  />
                  <input
                    id="mobile-map-search"
                    type="search"
                    autoComplete="off"
                    data-control="MAP-SEARCH"
                    value={query}
                    onFocus={() => {
                      if (query.trim().length >= 2) setSuggestionsOrigin('mobile');
                    }}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setQuery(nextVal);
                      setSuggestionsOrigin(nextVal.trim().length >= 2 ? 'mobile' : null);
                    }}
                    placeholder="Search shops or streets…"
                    className="w-full min-h-[44px] pl-9 pr-8 rounded-sm border border-[#0A0A09]/85 bg-[#F4F1EA]/96 backdrop-blur-md shadow-lg text-sm text-[#0E0E0D] placeholder:text-[#7A776F] focus-visible:border-[#E63B1E]"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setGeocodeResults([]);
                        setSuggestionsOrigin(null);
                      }}
                      aria-label="Clear mobile search"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-sm flex items-center justify-center text-[#52504A] z-10"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}

                  {renderSearchSuggestionsDropdown('mobile')}
                </form>

                {/* MAP-FILTER trigger on Mobile */}
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  data-control="MAP-FILTER"
                  aria-label={
                    advancedFilterCount > 0
                      ? `Open filters (${advancedFilterCount} active)`
                      : 'Open map filters'
                  }
                  className={`relative min-h-[44px] min-w-[44px] px-2.5 rounded-sm border shadow-lg inline-flex items-center justify-center gap-1 font-mono text-xs font-semibold cursor-pointer shrink-0 ${
                    advancedFilterCount > 0
                      ? 'bg-[#E63B1E] text-white border-[#E63B1E]'
                      : 'bg-[#0A0A09] text-[#F4F1EA] border-[#0A0A09]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  {advancedFilterCount > 0 ? (
                    <span className="text-[11px] tabular-nums">{advancedFilterCount}</span>
                  ) : null}
                </button>

                {/* MAP-LIST toggle button */}
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  data-control="MAP-LIST"
                  aria-label={`Show ${filteredShops.length} stores in list mode`}
                  className="min-h-[44px] px-3 rounded-sm border border-[#0A0A09] bg-[#F4F1EA]/96 backdrop-blur-md shadow-lg font-mono text-[11px] uppercase tracking-[0.1em] font-semibold text-[#0E0E0D] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                  <span>List</span>
                </button>
              </div>

              {/* Floating Mobile Category Filter Chips */}
              <div className="pointer-events-auto">
                <div
                  role="group"
                  aria-label="Filter mobile map by category"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
                >
                  {categoryOptions.map((opt) => {
                    const active = opt.value === selectedCategory;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleCategoryChange(opt.value)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3 py-1.5 rounded-sm font-mono text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap shrink-0 shadow-md border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#E63B1E] text-white border-[#E63B1E]'
                            : 'bg-[#0A0A09]/90 text-[#F4F1EA] border-white/15'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      data-control="MAP-RESET"
                      className="min-h-[38px] px-3 py-1.5 rounded-sm font-mono text-[11px] uppercase tracking-[0.06em] font-semibold whitespace-nowrap shrink-0 shadow-md border border-[#E63B1E] bg-white text-[#E63B1E] cursor-pointer"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* MOBILE LIST MODE OVERLAY (keeps MapLibre mounted underneath with zero reinit!) */}
          {mobileView === 'list' ? (
            <div
              data-testid="mobile-list-overlay"
              className="lg:hidden absolute inset-0 z-30 bg-[#F4F1EA] flex flex-col"
            >
              <div className="p-3 bg-[#F4F1EA] border-b border-[#D8D3C8] space-y-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <form onSubmit={handleSearchSubmit('mobile')} className="relative flex-1 min-w-0">
                    <label htmlFor="mobile-list-search" className="sr-only">
                      Search Saigon shops in list view
                    </label>
                    <Search
                      className="h-4 w-4 text-[#7A776F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="mobile-list-search"
                      type="search"
                      autoComplete="off"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search shop, street, or district…"
                      className="w-full min-h-[44px] pl-9 pr-8 rounded-sm border border-[#D8D3C8] bg-white text-sm text-[#0E0E0D]"
                    />
                  </form>

                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    data-control="MAP-FILTER"
                    aria-label="Open map filters"
                    className="min-h-[44px] min-w-[44px] rounded-sm border border-[#D8D3C8] bg-white text-[#0E0E0D] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {/* MAP-MAP: Return to map mode */}
                  <button
                    type="button"
                    onClick={() => setMobileView('map')}
                    data-control="MAP-MAP"
                    className="min-h-[44px] px-3.5 rounded-sm bg-[#0A0A09] text-[#F4F1EA] font-mono text-[11px] uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <MapIcon className="h-4 w-4 text-[#E63B1E]" aria-hidden="true" />
                    Map
                  </button>
                </div>

                <FilterButtonGroup
                  label="Filter store list by category"
                  options={categoryOptions}
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                />

                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A]">
                  <span className="font-semibold text-[#0E0E0D] tabular-nums">
                    {filteredShops.length} {filteredShops.length === 1 ? 'space' : 'spaces'}
                    {boundsFilter ? ' in map area' : ''}
                  </span>
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      data-control="MAP-RESET"
                      className="font-semibold text-[#E63B1E] hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white">
                {renderShopList(false)}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* MOBILE DRAGGABLE BOTTOM SHEET (Selected Shop Preview OR Browsable Results) */}
      {mobileView === 'map' ? (
        <DraggableBottomSheet
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          title={
            selectedShop
              ? selectedShop.name
              : `${filteredShops.length} ${filteredShops.length === 1 ? 'space' : 'spaces'}${
                  boundsFilter ? ' in map area' : ' in Saigon'
                }`
          }
          subtitle={
            selectedShop
              ? `${selectedShop.categoryName} · ${selectedShop.district}`
              : sheetSnap === 'peek'
                ? 'Drag up or tap to browse stores'
                : 'Select a store to highlight on map'
          }
          onCloseSelection={
            selectedShop
              ? () => {
                  setSelectedShopSlug(null);
                  setSheetSnap('peek');
                }
              : undefined
          }
        >
          {selectedShop ? (
            <ShopPreviewPanel shop={selectedShop} compact fromMap />
          ) : (
            renderShopList(true)
          )}
        </DraggableBottomSheet>
      ) : null}

      {/* MOBILE FILTER MODAL (MAP-FILTER) */}
      <Modal
        open={mobileFiltersOpen}
        title="Filter Ho Chi Minh City Stores"
        onClose={() => setMobileFiltersOpen(false)}
      >
        <MapFilterPanel
          idPrefix="mobile-filter"
          areas={areas}
          styles={styles}
          selectedArea={selectedArea}
          selectedStyle={selectedStyle}
          selectedPriceTier={selectedPriceTier}
          verifiedOnly={verifiedOnly}
          openNowOnly={openNowOnly}
          sortKey={sortKey}
          activeFilterCount={activeFilterCount}
          onAreaChange={handleAreaChange}
          onStyleChange={setSelectedStyle}
          onPriceTierChange={setSelectedPriceTier}
          onVerifiedOnlyChange={setVerifiedOnly}
          onOpenNowOnlyChange={setOpenNowOnly}
          onSortChange={setSortKey}
          onReset={handleResetFilters}
          onApplyClose={() => setMobileFiltersOpen(false)}
        />
      </Modal>
    </AppShell>
  );
}
