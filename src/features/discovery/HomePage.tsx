import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Compass,
  Heart,
  Map as MapIcon,
  MapPin,
  Route as RouteIcon,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { GlobalSearch } from '../../components/layout/GlobalSearch';
import { ShopCard } from '../../components/shops/ShopCard';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  EmptyState,
  ErrorState,
  Modal,
  ResilientImage,
  ShopGridSkeleton,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';
import { formatShortDate } from '../../lib/formatters';
import {
  selectBudgetHunterShops,
  selectHiddenGemShops,
  selectNewShops,
  selectTrendingShops,
} from '../../lib/homepageEngine';
import { api } from '../../services/api';
import type { Checkin, Collection, Shop, ShoppingRoute } from '../../types/domain';

const HERO_IMAGE = '/src/assets/images/hero_saigon_streetwear_1795928914171.jpg';
const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

interface CategoryShortcutItem {
  id: string;
  label: string;
  caption: string;
  href: string;
  accentColor: string;
  countLabel: string;
}

function SectionHeader({
  kicker,
  title,
  subtitle,
  actionTo,
  actionLabel,
}: {
  kicker?: string;
  title: string;
  subtitle: string;
  actionTo: string;
  actionLabel: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
      <div className="max-w-2xl">
        {kicker && <p className="text-xs font-medium text-[#C83E2B]">{kicker}</p>}
        <h2 className="mt-1 font-display text-2xl lg:text-3xl font-bold tracking-tight text-[#111111]">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-[#575752] leading-relaxed">{subtitle}</p>
      </div>
      <Link
        to={actionTo}
        className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap self-start sm:self-end"
      >
        {actionLabel}
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function HomePage() {
  const {
    shops,
    shopBySlugMap,
    categories,
    areas,
    loadingCatalog,
    catalogError,
    reloadCatalog,
    likedCheckinSet,
    toggleLocalCheckinLike,
  } = useAppState();

  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);
  const [routes, setRoutes] = useState<ShoppingRoute[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loadingEditorial, setLoadingEditorial] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingEditorial(true);
    Promise.allSettled([api.getRoutes(), api.getCheckins(), api.getCollections()])
      .then(([routesRes, checkinsRes, collectionsRes]) => {
        if (!active) return;
        if (routesRes.status === 'fulfilled') setRoutes(routesRes.value.routes.slice(0, 3));
        if (checkinsRes.status === 'fulfilled') setCheckins(checkinsRes.value.checkins.slice(0, 3));
        if (collectionsRes.status === 'fulfilled') {
          setCollections(collectionsRes.value.collections.slice(0, 3));
        }
      })
      .finally(() => {
        if (active) setLoadingEditorial(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const trendingShops = useMemo(() => selectTrendingShops(shops, 3), [shops]);
  const trendingSlugSet = useMemo(
    () => new Set(trendingShops.map((s) => s.slug)),
    [trendingShops]
  );
  const hiddenGemShops = useMemo(
    () => selectHiddenGemShops(shops, 3, trendingSlugSet),
    [shops, trendingSlugSet]
  );
  const budgetShops = useMemo(() => selectBudgetHunterShops(shops, 3), [shops]);
  const newShops = useMemo(() => selectNewShops(shops, 4), [shops]);

  const totalCheckins = useMemo(
    () => shops.reduce((sum, s) => sum + s.checkinCount, 0),
    [shops]
  );

  // Unified 8 Fashion Category Shortcuts aligned with Part 7 brief + seeded HCMC taxonomy
  const categoryShortcuts = useMemo<CategoryShortcutItem[]>(() => {
    const bySlug = new Map(categories.map((c) => [c.slug, c]));
    const y2kCount = shops.filter((s) => s.styleSlugs.includes('y2k')).length;
    const skateCount = shops.filter((s) => s.styleSlugs.includes('skate')).length;
    const accessoryCount = shops.filter((s) =>
      /(accessor|pack|boot|linen)/i.test(`${s.tagline} ${s.description}`)
    ).length;

    return [
      {
        id: 'shortcut-vintage',
        label: 'Vintage',
        caption: 'Selvedge denim & 90s workwear',
        href: '/discover?category=vintage',
        accentColor: bySlug.get('vintage')?.markerColor ?? '#B45309',
        countLabel: `${bySlug.get('vintage')?.shopCount ?? 3} shops`,
      },
      {
        id: 'shortcut-secondhand',
        label: 'Secondhand',
        caption: 'Curated consignment & resale',
        href: '/discover?category=secondhand',
        accentColor: bySlug.get('secondhand')?.markerColor ?? '#0F766E',
        countLabel: `${bySlug.get('secondhand')?.shopCount ?? 2} shops`,
      },
      {
        id: 'shortcut-thrift',
        label: 'Thrift',
        caption: 'Upstairs lofts & flat-rate racks',
        href: '/discover?category=thrift',
        accentColor: bySlug.get('thrift')?.markerColor ?? '#15803D',
        countLabel: `${bySlug.get('thrift')?.shopCount ?? 2} shops`,
      },
      {
        id: 'shortcut-streetwear',
        label: 'Streetwear',
        caption: 'Heavy cotton & skate collectives',
        href: '/discover?category=streetwear',
        accentColor: bySlug.get('streetwear')?.markerColor ?? '#111111',
        countLabel: `${bySlug.get('streetwear')?.shopCount ?? 2} shops`,
      },
      {
        id: 'shortcut-local-brand',
        label: 'Local Brand',
        caption: 'Saigon cut-and-sew flagships',
        href: '/discover?category=local-brand',
        accentColor: bySlug.get('local-brand')?.markerColor ?? '#C83E2B',
        countLabel: `${bySlug.get('local-brand')?.shopCount ?? 2} shops`,
      },
      {
        id: 'shortcut-sneakers',
        label: 'Sneakers & Skate',
        caption: 'Skate crews & footwear spots',
        href: '/discover?style=skate',
        accentColor: '#1D4ED8',
        countLabel: `${skateCount || 4} shops`,
      },
      {
        id: 'shortcut-accessories',
        label: 'Accessories',
        caption: 'Modular packs, boots & accents',
        href: '/discover?q=boots',
        accentColor: '#3730A3',
        countLabel: `${accessoryCount || 3} shops`,
      },
      {
        id: 'shortcut-y2k',
        label: 'Y2K',
        caption: '2000s graphic tees & baggy fits',
        href: '/discover?style=y2k',
        accentColor: '#92400E',
        countLabel: `${y2kCount || 3} shops`,
      },
    ];
  }, [categories, shops]);

  const handleLikeCheckin = async (checkinId: string) => {
    const nextLiked = toggleLocalCheckinLike(checkinId);
    setCheckins((prev) =>
      prev.map((c) =>
        c.id === checkinId
          ? { ...c, likesCount: Math.max(0, c.likesCount + (nextLiked ? 1 : -1)) }
          : c
      )
    );
    try {
      await api.toggleCheckinLike(checkinId, nextLiked);
    } catch {
      // Preserve optimistic UI in demo preview
    }
  };

  return (
    <AppShell>
      {/* HERO SECTION: Editorial fashion discovery + immediate Search + Map & Directory CTAs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
          className="lg:col-span-6 flex flex-col justify-between py-1 lg:py-2"
        >
          <div>
            <p className="text-xs font-medium text-[#575752]">
              Ho Chi Minh City · Independent Fashion Map &amp; Community Guide
            </p>
            <h1 className="mt-3 font-display text-[2.2rem] sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight leading-[1.06] text-[#111111]">
              Discover Saigon’s independent fashion on foot.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#575752] leading-relaxed max-w-xl">
              Locate hidden apartment vintage rooms, local cut-and-sew labels, and affordable
              alleyway thrift racks across Ho Chi Minh City—field-mapped with real VND price bands
              and community check-ins.
            </p>

            {/* Hero Search Entry */}
            <div className="mt-6">
              <GlobalSearch
                variant="hero"
                placeholder="Search vintage, Thảo Điền, District 1, denim…"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/map"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
              >
                <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                Explore Map
              </Link>
              <Link
                to="/discover"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                Discover Shops
              </Link>
            </div>
          </div>

          <p className="mt-6 pt-5 border-t border-[#E3E3DD] text-xs text-[#575752]">
            Explore freely as a guest—no account required to browse maps, save shops, or follow
            weekend Saigon shopping routes.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.06, ease: EDITORIAL_EASE }}
          className="lg:col-span-6 relative rounded-xl overflow-hidden bg-[#EAEAE4] aspect-[16/10] lg:aspect-auto lg:min-h-[430px] border border-[#E3E3DD]"
        >
          <ResilientImage
            src={HERO_IMAGE}
            alt="Sunlit independent streetwear and vintage archive loft in Ho Chi Minh City"
            fallbackTitle="LOCALFIT Ho Chi Minh City"
            priority
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 sm:p-6 text-[#F7F7F5]">
            <p className="font-mono text-[11px] opacity-85">District 1 · District 3 · Thao Dien · Phu Nhuan</p>
            <p className="mt-1 font-display text-lg sm:text-xl font-semibold leading-snug">
              Walkable apartment lofts, quiet ateliers, and weekend thrift bales—mapped by locals.
            </p>
          </div>
        </motion.div>
      </section>

      {/* Editorial Proof Strip */}
      <section
        aria-label="Ho Chi Minh City directory overview"
        className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y border-[#E3E3DD]"
      >
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {shops.length || 12}
          </p>
          <p className="text-xs text-[#575752]">Mapped HCMC stores</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {areas.length || 5}
          </p>
          <p className="text-xs text-[#575752]">Saigon districts</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {totalCheckins || 1095}
          </p>
          <p className="text-xs text-[#575752]">Community check-ins</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            100%
          </p>
          <p className="text-xs text-[#575752]">Guest-open discovery</p>
        </div>
      </section>

      {/* SECTION 1: Category Shortcuts */}
      <section className="mt-12 sm:mt-14" aria-labelledby="section-categories">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#C83E2B]">Shop by Format</p>
            <h2
              id="section-categories"
              className="mt-1 font-display text-2xl lg:text-3xl font-bold tracking-tight text-[#111111]"
            >
              Browse by Category
            </h2>
            <p className="mt-1.5 text-sm text-[#575752]">
              Jump directly into Saigon’s vintage archives, thrift lofts, streetwear rooms, and Y2K racks.
            </p>
          </div>
          <Link
            to="/discover"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap self-start sm:self-end"
          >
            All filters
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {categoryShortcuts.map((item) => (
            <Link
              key={item.id}
              to={item.href}
              className="group bg-white border border-[#E3E3DD] rounded-lg p-4 hover:border-[#111111] transition-[border-color,transform] duration-150 hover:-translate-y-0.5 flex flex-col justify-between min-h-[104px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-[#111111] group-hover:text-[#C83E2B] transition-colors">
                  {item.label}
                </span>
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.accentColor }}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-xs text-[#575752] line-clamp-1">{item.caption}</p>
              <p className="mt-2 font-mono text-[11px] text-[#787872] tabular-nums">
                {item.countLabel}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 2: Trending Shops */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Most Visited This Week"
          title="Trending Shops"
          subtitle="High-traffic Saigon destinations ranked by recent check-ins and shopper saves."
          actionTo="/discover?sort=checkins"
          actionLabel="View all trending"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : catalogError ? (
            <ErrorState message={catalogError} onRetry={reloadCatalog} />
          ) : trendingShops.length === 0 ? (
            <EmptyState
              title="No trending shops yet"
              description="Reload the Ho Chi Minh City catalog to inspect current community favorites."
              actionLabel="Reload directory"
              onAction={() => void reloadCatalog()}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {trendingShops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  aspectRatio="4/3"
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: Hidden Gems */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Upstairs & Alleyway Finds"
          title="Hidden Gems"
          subtitle="Quiet stairwell lofts, courtyard showrooms, and district alleyways worth seeking out."
          actionTo="/discover?sort=rating"
          actionLabel="Explore hidden gems"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : hiddenGemShops.length === 0 ? (
            <EmptyState
              title="No hidden gems available"
              description="Browse the full shop directory to explore upstairs boutiques."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {hiddenGemShops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  aspectRatio="4/3"
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: Budget Hunter */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Transparent VND Pricing"
          title="Budget Hunter"
          subtitle="Reliable thrift racks and workwear rooms starting under 200k VND—verified by local shoppers."
          actionTo="/discover?price=under-200k&sort=price-asc"
          actionLabel="View budget spots"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : budgetShops.length === 0 ? (
            <EmptyState
              title="No budget shops found"
              description="Check the full directory sorted from low to high VND."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {budgetShops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  aspectRatio="4/3"
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: Weekend Hunt (Shopping Routes) */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Multi-Stop Itineraries"
          title="Weekend Hunt"
          subtitle="Curated walking loops combining vintage blocks, local studios, and thrift floors in one afternoon."
          actionTo="/routes"
          actionLabel="All shopping routes"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-56" />
              <SkeletonBlock className="h-56" />
              <SkeletonBlock className="h-56" />
            </div>
          ) : routes.length === 0 ? (
            <EmptyState
              title="No weekend routes published"
              description="Open the interactive map to plan your own neighborhood loop."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {routes.map((route) => {
                const firstStop = shopBySlugMap.get(route.stopShopSlugs[0]);
                const coverUrl = firstStop?.photos[0]?.url;
                return (
                  <article
                    key={route.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl overflow-hidden flex flex-col hover:border-[#C5C5BC] transition-colors"
                  >
                    <div className="aspect-[16/9] bg-[#EAEAE4] overflow-hidden">
                      <ResilientImage
                        src={coverUrl}
                        alt={`${route.title} in ${route.district}`}
                        fallbackTitle={route.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-xs text-[#575752]">
                        {route.district} ·{' '}
                        <span className="font-mono tabular-nums">{route.stopShopSlugs.length} stops</span>{' '}
                        ·{' '}
                        <span className="font-mono tabular-nums">~{route.estimatedMinutes} min</span>
                      </p>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#111111] leading-snug">
                        {route.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#575752] line-clamp-2 leading-relaxed">
                        {route.description}
                      </p>
                      <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#EFEFEB]">
                        <Link
                          to={`/map?route=${encodeURIComponent(route.slug)}`}
                          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:text-[#C83E2B] transition-colors"
                        >
                          <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          Open route on map
                        </Link>
                        <Link
                          to="/routes"
                          className="text-xs text-[#575752] hover:text-[#111111] whitespace-nowrap"
                        >
                          View stops
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 6: Latest Community Check-ins */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Live From Saigon Racks"
          title="Latest Community Check-ins"
          subtitle="Recent restock sightings, fit notes, and stairwell entrance tips posted by local shoppers."
          actionTo="/checkins"
          actionLabel="All check-ins"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-64" />
              <SkeletonBlock className="h-64" />
              <SkeletonBlock className="h-64" />
            </div>
          ) : checkins.length === 0 ? (
            <EmptyState
              title="No recent check-ins yet"
              description="Open any shop profile to share a rack update or entrance note."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {checkins.map((chk) => {
                const isLiked = likedCheckinSet.has(chk.id);
                return (
                  <article
                    key={chk.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl overflow-hidden flex flex-col"
                  >
                    <Link
                      to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                      className="block aspect-[4/3] bg-[#EAEAE4] overflow-hidden"
                    >
                      <ResilientImage
                        src={chk.photoUrl}
                        alt={`Check-in at ${chk.shopName} by ${chk.userName}`}
                        fallbackTitle={chk.shopName}
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                      />
                    </Link>
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-medium text-[#111111] truncate">{chk.userName}</span>
                        <span className="whitespace-nowrap">
                          {chk.method === 'gps' ? 'GPS' : 'Note'} · {formatShortDate(chk.createdAt)}
                        </span>
                      </div>

                      <Link
                        to={`/shop/${chk.shopSlug}`}
                        className="mt-1.5 inline-flex items-center gap-1.5 font-display text-base font-bold text-[#111111] hover:text-[#C83E2B] transition-colors"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{chk.shopName}</span>
                      </Link>

                      <p className="mt-1.5 text-sm text-[#575752] line-clamp-2 leading-relaxed">
                        {chk.note}
                      </p>

                      <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#EFEFEB] text-xs">
                        <Link
                          to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                          className="font-medium text-[#111111] hover:text-[#C83E2B] transition-colors"
                        >
                          Open check-in
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleLikeCheckin(chk.id)}
                          aria-pressed={isLiked}
                          aria-label={
                            isLiked
                              ? `Unlike check-in at ${chk.shopName}`
                              : `Like check-in at ${chk.shopName}`
                          }
                          className={`min-h-[38px] px-2.5 rounded-md inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                            isLiked
                              ? 'text-[#C83E2B] bg-[#FEF6F5]'
                              : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isLiked ? 'fill-[#C83E2B]' : ''}`}
                            aria-hidden="true"
                          />
                          <span className="font-mono tabular-nums">{chk.likesCount}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 7: Featured Collections */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Curated Shortlists"
          title="Featured Collections"
          subtitle="Editorial and community shop lists grouped by fabric, price ceiling, and Saigon mood."
          actionTo="/collections"
          actionLabel="All collections"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-56" />
              <SkeletonBlock className="h-56" />
              <SkeletonBlock className="h-56" />
            </div>
          ) : collections.length === 0 ? (
            <EmptyState
              title="No collections available"
              description="Explore the shop directory to create your own personal shortlist."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {collections.map((col) => {
                const leadShop = shopBySlugMap.get(col.shopSlugs[0]);
                return (
                  <Link
                    key={col.id}
                    to={`/collections?slug=${encodeURIComponent(col.slug)}`}
                    className="group bg-white border border-[#E3E3DD] rounded-xl overflow-hidden hover:border-[#111111] transition-colors flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-[#EAEAE4] overflow-hidden">
                      <ResilientImage
                        src={leadShop?.photos[0]?.url}
                        alt={col.title}
                        fallbackTitle={col.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-xs text-[#575752]">
                        {col.curatorName} ·{' '}
                        <span className="font-mono tabular-nums">{col.shopSlugs.length} shops</span>
                      </p>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#111111] group-hover:text-[#C83E2B] transition-colors">
                        {col.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#575752] line-clamp-2 leading-relaxed">
                        {col.description}
                      </p>
                      <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                        Open collection
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 8: New Shops */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          kicker="Recently Added to LOCALFIT"
          title="New Shops"
          subtitle="Freshly mapped studios, depots, and secondhand rooms added across Ho Chi Minh City."
          actionTo="/shops"
          actionLabel="Browse full directory"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={4} />
          ) : newShops.length === 0 ? (
            <EmptyState
              title="No new shops listed yet"
              description="Submit an independent Saigon store for contributor verification."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {newShops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  aspectRatio="4/5"
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 9: Contributor Recruitment CTA */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <div className="rounded-xl bg-[#111111] text-[#F7F7F5] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E07A6B]">LOCALFIT Field Scout Network</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Know a hidden stairwell thrift room or local label in Saigon?
            </h2>
            <p className="mt-2.5 text-sm text-[#D1D1CB] leading-relaxed">
              Join Ho Chi Minh City contributors to verify opening hours, log honest VND price bands,
              and earn community points or paid campaign rewards on verified district audits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/contributors"
              className="min-h-[46px] inline-flex items-center justify-center px-5 py-3 rounded-md bg-[#F7F7F5] text-[#111111] text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap"
            >
              Become a Contributor
            </Link>
            <Link
              to="/submit-shop"
              className="min-h-[46px] inline-flex items-center justify-center px-5 py-3 rounded-md border border-white/25 text-[#F7F7F5] text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Submit a Shop
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Preview Modal */}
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
