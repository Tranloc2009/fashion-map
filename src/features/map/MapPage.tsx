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
import { MagicCard } from '../../components/magicui/magic-card';
import { getCategoryTheme } from '../../config/designTokens';
import {
  CategoryBadge,
  EmptyState,
  ErrorState,
  FilterButtonGroup,
  Modal,
  PriceBadge,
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
        className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border-2 border-[#151322] rounded-2xl shadow-[5px_5px_0px_#792EFF] overflow-hidden"
      >
        <div className="flex items-center justify-between px-3.5 py-2 bg-[#151322] text-[11px] font-mono font-bold uppercase tracking-[0.06em] text-[#D7FF38]">
          <span>
            {searchingGeo ? 'Searching Saigon places…' : 'Location & store suggestions'}
          </span>
          <button
            type="button"
            onClick={() => setSuggestionsOrigin(null)}
            aria-label="Close location suggestions"
            className="p-1 -mr-1 cursor-pointer text-white/80 hover:text-[#FF3D9A]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {searchSuggestions.length === 0 && !searchingGeo ? (
          <p className="px-3.5 py-3 text-xs font-medium text-[#4A4461]">
            No matching Saigon streets or stores for “{query.trim()}”.
          </p>
        ) : (
          <ul className="max-h-60 overflow-y-auto divide-y divide-[#DDD6F6]">
            {searchSuggestions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSuggestionSelect(item)}
                  className="w-full min-h-[44px] text-left px-3.5 py-2.5 text-xs hover:bg-[#F0ECFF] flex items-start gap-2.5 cursor-pointer transition-colors"
                >
                  <MapPin
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      item.kind === 'shop'
                        ? 'text-[#FF3D9A]'
                        : item.kind === 'area'
                          ? 'text-[#792EFF]'
                          : 'text-[#245BFF]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[#151322] truncate">{item.label}</p>
                    <p className="text-[11px] text-[#6E6787] truncate">{item.sublabel}</p>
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
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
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
      <ul
        className={compactMobile ? 'space-y-2.5' : 'p-3 space-y-2.5'}
        data-testid="map-shop-list"
      >
        {filteredShops.map((shop) => {
          const isActive = selectedShop?.slug === shop.slug;
          const openStatus = computeHcmcOpenStatus(shop);
          const photo = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
          const catTheme = getCategoryTheme(shop.categorySlug);
          return (
            <li key={shop.id}>
              <button
                type="button"
                onClick={() => handleSelectShop(shop)}
                aria-pressed={isActive}
                className={`w-full text-left rounded-2xl border-2 p-3 transition-all cursor-pointer flex items-center gap-3 ${
                  isActive
                    ? 'bg-[#F8F7FF] border-[#FF3D9A] shadow-[3px_3px_0px_#FF3D9A]'
                    : 'bg-white border-[#151322]/12 hover:border-[#792EFF] hover:shadow-[3px_3px_0px_#792EFF]'
                }`}
              >
                <div className="relative h-16 w-16 rounded-xl overflow-hidden bg-[#F0ECFF] border border-[#151322]/20 shrink-0">
                  <div
                    className="absolute inset-x-0 top-0 h-1 z-10"
                    style={{ backgroundColor: catTheme.bg }}
                    aria-hidden="true"
                  />
                  <ResilientImage
                    src={photo?.url}
                    alt={photo?.alt ?? shop.name}
                    fallbackTitle={shop.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge
                      categorySlug={shop.categorySlug}
                      label={shop.categoryName}
                      className="!px-2 !py-0.5 !text-[9px]"
                    />
                    <span
                      className={`font-mono text-[10px] font-bold shrink-0 ${
                        openStatus.isOpen ? 'text-[#15803D]' : 'text-[#6E6787]'
                      }`}
                    >
                      {openStatus.label}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-sm sm:text-[15px] font-extrabold text-[#151322] truncate">
                    {shop.name}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-[#4A4461] truncate">
                      {shop.district} · {shop.address}
                    </p>
                    <PriceBadge tone="tangerine" className="!text-[10px] !px-1.5 !py-0 shrink-0">
                      {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                    </PriceBadge>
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
    <AppShell fullBleed>
      <h1 className="sr-only">Interactive Ho Chi Minh City Fashion Map</h1>
      <div className="flex h-[calc(100dvh-56px-60px)] lg:h-[calc(100vh-76px)] relative overflow-hidden">
        {/* DESKTOP LEFT PANEL: Search, Filters, Results Count, Shop List */}
        <aside
          aria-label="Store search and directory"
          className="hidden lg:flex lg:w-[420px] xl:w-[450px] shrink-0 flex-col bg-[#F8F7FF] border-r-2 border-[#151322] min-h-0"
        >
          {/* Left Search & Filter Header */}
          <div className="p-4 bg-[#151322] border-b-2 border-[#792EFF] space-y-3 shrink-0">
            <form onSubmit={handleSearchSubmit('desktop')} className="relative">
              <label htmlFor="desktop-map-search" className="sr-only">
                Search shops, streets, or districts in Ho Chi Minh City
              </label>
              <Search
                className="h-4 w-4 text-[#792EFF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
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
                className="w-full min-h-[44px] pl-10 pr-9 rounded-xl border-2 border-white/15 bg-white text-sm font-medium text-[#151322] placeholder:text-[#6E6787] focus-visible:border-[#20DFFF]"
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
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[#4A4461] hover:text-[#FF3D9A] cursor-pointer z-10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}

              {renderSearchSuggestionsDropdown('desktop')}
            </form>

            {/* Category filter bar with category-specific Dopamine highlights */}
            <div
              role="group"
              aria-label="Filter stores by category"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
            >
              {categoryOptions.map((opt) => {
                const active = opt.value === selectedCategory;
                const catTheme = opt.value === 'all' ? null : getCategoryTheme(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleCategoryChange(opt.value)}
                    aria-pressed={active}
                    style={
                      active && catTheme
                        ? { backgroundColor: catTheme.bg, color: catTheme.textOnBg }
                        : undefined
                    }
                    className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-2 transition-all ${
                      active
                        ? catTheme
                          ? 'border-white shadow-[2px_2px_0px_#000]'
                          : 'bg-[#D7FF38] text-[#151322] border-[#D7FF38]'
                        : 'bg-[#211D31] text-white/85 border-white/15 hover:border-[#20DFFF] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Filter toggle + Reset row */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDesktopFiltersOpen((prev) => !prev)}
                aria-expanded={desktopFiltersOpen}
                data-control="MAP-FILTER"
                className={`min-h-[40px] px-3.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  desktopFiltersOpen || advancedFilterCount > 0
                    ? 'border-[#D7FF38] bg-[#D7FF38] text-[#151322]'
                    : 'border-white/20 bg-[#211D31] text-white hover:border-[#20DFFF]'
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
                  className="min-h-[40px] px-3 rounded-xl text-xs font-bold text-[#FF3D9A] bg-[#FF3D9A]/15 border border-[#FF3D9A]/40 hover:bg-[#FF3D9A] hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset ({activeFilterCount})
                </button>
              ) : null}
            </div>

            {activeRoute ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FF6B24] border-2 border-white/30 px-3 py-2 text-xs text-[#151322]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <RouteIcon className="h-3.5 w-3.5 text-[#151322] shrink-0" aria-hidden="true" />
                  <span className="truncate font-extrabold">
                    Route: {activeRoute.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoute(null);
                    syncQueryParam('route', '');
                  }}
                  className="text-xs font-extrabold underline whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>

          {desktopFiltersOpen ? (
            <div className="p-4 bg-white border-b-2 border-[#151322]/15 shrink-0">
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

          {/* Results Count Header */}
          <div className="px-4 py-2.5 border-b border-[#DDD6F6] bg-[#F0ECFF] flex items-center justify-between gap-2 text-xs shrink-0">
            <span
              data-testid="desktop-results-count"
              className="font-mono font-bold tabular-nums text-[#151322]"
            >
              {filteredShops.length} {filteredShops.length === 1 ? 'STORE' : 'STORES'}
              {boundsFilter ? ' IN MAP AREA' : ' IN SAIGON'}
            </span>
            {boundsFilter ? (
              <button
                type="button"
                onClick={() => setBoundsFilter(null)}
                className="text-xs font-bold text-[#FF3D9A] hover:underline cursor-pointer whitespace-nowrap"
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
                  className="pointer-events-auto min-h-[44px] lg:min-h-[40px] px-4 py-2 rounded-full bg-[#151322] text-[#D7FF38] border-2 border-[#D7FF38] text-xs font-extrabold shadow-[4px_4px_0px_#792EFF] hover:bg-[#792EFF] hover:text-white hover:border-[#151322] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  Search this area
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* DESKTOP RIGHT-PANE SHOP PREVIEW CARD (over map canvas wrapped in MagicCard) */}
          <AnimatePresence>
            {selectedShop ? (
              <motion.div
                key={`desktop-preview-${selectedShop.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="hidden lg:block absolute bottom-4 right-4 z-20 w-[388px] max-w-[calc(100%-2rem)] max-h-[calc(100%-216px)]"
              >
                <MagicCard
                  gradientFrom="#792EFF"
                  gradientTo="#FF3D9A"
                  gradientColor="#F0ECFF"
                  gradientOpacity={0.3}
                  className="rounded-2xl border-2 border-[#151322] shadow-[6px_6px_0px_#151322] overflow-hidden"
                >
                  <div className="p-4 max-h-[calc(100vh-290px)] overflow-y-auto">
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
                    className="h-4 w-4 text-[#792EFF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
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
                    className="w-full min-h-[44px] pl-9 pr-8 rounded-xl border-2 border-[#151322] bg-white shadow-[3px_3px_0px_#151322] text-sm font-medium text-[#151322] placeholder:text-[#6E6787] focus-visible:border-[#245BFF]"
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
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#4A4461] z-10"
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
                  className={`relative min-h-[44px] min-w-[44px] px-2.5 rounded-xl border-2 border-[#151322] shadow-[3px_3px_0px_#151322] inline-flex items-center justify-center gap-1 text-xs font-bold cursor-pointer shrink-0 ${
                    advancedFilterCount > 0
                      ? 'bg-[#792EFF] text-white'
                      : 'bg-white text-[#151322]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  {advancedFilterCount > 0 ? (
                    <span className="font-mono text-[11px] tabular-nums">
                      {advancedFilterCount}
                    </span>
                  ) : null}
                </button>

                {/* MAP-LIST toggle button */}
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  data-control="MAP-LIST"
                  aria-label={`Show ${filteredShops.length} stores in list mode`}
                  className="min-h-[44px] px-3 rounded-xl border-2 border-[#151322] bg-[#151322] text-[#D7FF38] shadow-[3px_3px_0px_#792EFF] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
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
                    const catTheme = opt.value === 'all' ? null : getCategoryTheme(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleCategoryChange(opt.value)}
                        aria-pressed={active}
                        style={
                          active && catTheme
                            ? { backgroundColor: catTheme.bg, color: catTheme.textOnBg }
                            : undefined
                        }
                        className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 shadow-[2px_2px_0px_#151322] border-2 border-[#151322] cursor-pointer transition-colors ${
                          active
                            ? catTheme
                              ? ''
                              : 'bg-[#792EFF] text-white'
                            : 'bg-white text-[#151322]'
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
                      className="min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 shadow-[2px_2px_0px_#151322] border-2 border-[#151322] bg-[#FF3D9A] text-white cursor-pointer"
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
              className="lg:hidden absolute inset-0 z-30 bg-[#F8F7FF] flex flex-col"
            >
              <div className="p-3 bg-[#151322] border-b-2 border-[#792EFF] space-y-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <form onSubmit={handleSearchSubmit('mobile')} className="relative flex-1 min-w-0">
                    <label htmlFor="mobile-list-search" className="sr-only">
                      Search Saigon shops in list view
                    </label>
                    <Search
                      className="h-4 w-4 text-[#792EFF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="mobile-list-search"
                      type="search"
                      autoComplete="off"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search shop, street, or district…"
                      className="w-full min-h-[44px] pl-9 pr-8 rounded-xl border-2 border-white/15 bg-white text-sm font-medium text-[#151322]"
                    />
                  </form>

                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    data-control="MAP-FILTER"
                    aria-label="Open map filters"
                    className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-white/20 bg-[#211D31] text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {/* MAP-MAP: Return to map mode */}
                  <button
                    type="button"
                    onClick={() => setMobileView('map')}
                    data-control="MAP-MAP"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#D7FF38] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <MapIcon className="h-4 w-4" aria-hidden="true" />
                    Map
                  </button>
                </div>

                <FilterButtonGroup
                  label="Filter store list by category"
                  options={categoryOptions}
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                />

                <div className="flex items-center justify-between text-xs text-white/80">
                  <span className="font-mono font-bold text-[#D7FF38] tabular-nums">
                    {filteredShops.length} {filteredShops.length === 1 ? 'STORE' : 'STORES'}
                    {boundsFilter ? ' IN MAP AREA' : ''}
                  </span>
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      data-control="MAP-RESET"
                      className="text-xs font-bold text-[#FF3D9A] hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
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
              : `${filteredShops.length} ${filteredShops.length === 1 ? 'store' : 'stores'}${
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
