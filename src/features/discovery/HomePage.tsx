import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Compass,
  Heart,
  Map,
  MapPin,
  Route as RouteIcon,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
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

  const handleToggleCheckinLike = async (checkinId: string) => {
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
      // Keep optimistic demo state
    }
  };

  return (
    <AppShell>
      {/* HERO: Editorial Saigon Fashion Discovery Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: EDITORIAL_EASE }}
          className="lg:col-span-5 flex flex-col justify-between py-1 lg:py-2"
        >
          <div>
            <p className="text-xs font-medium text-[#575752]">
              Ho Chi Minh City · Local Fashion Discovery &amp; Map
            </p>
            <h1 className="mt-3 sm:mt-4 font-display text-[clamp(2.15rem,4.2vw,3.5rem)] font-bold tracking-tight leading-[1.06] text-[#111111]">
              Map the hidden racks of Saigon.
            </h1>
            <p className="mt-3.5 sm:mt-4 text-sm sm:text-base text-[#575752] leading-relaxed max-w-prose">
              Explore upstairs vintage rooms, alley thrift lofts, and independent Vietnamese
              streetwear studios—verified by real local shoppers and live community check-ins.
            </p>

            <div className="mt-5 sm:mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/map"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] active:scale-[0.98] transition-[background-color,transform] whitespace-nowrap"
              >
                <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
                Explore Map
              </Link>
              <Link
                to="/discover"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#EFEFEB] active:scale-[0.98] transition-[background-color,transform] whitespace-nowrap"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                Discover Shops
              </Link>
            </div>
          </div>

          <div className="mt-6 pt-5 lg:mt-8 lg:pt-6 border-t border-[#E3E3DD]">
            <p className="text-xs font-medium text-[#575752]">
              Start in a Saigon neighborhood
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm font-medium text-[#111111]">
              {areas.map((area) => (
                <Link
                  key={area.slug}
                  to={`/area/${area.slug}`}
                  className="hover:text-[#C83E2B] transition-colors whitespace-nowrap py-0.5"
                >
                  {area.name}
                  <span className="ml-1 font-mono text-xs text-[#787872] tabular-nums">
                    ({area.shopCount})
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.44, delay: 0.05, ease: EDITORIAL_EASE }}
          className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[450px] rounded-xl overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD]"
        >
          <ResilientImage
            src={HERO_IMAGE}
            alt="Sunlit Ho Chi Minh City streetwear concept store with raw denim racks and concrete walls"
            fallbackTitle="LOCALFIT Saigon"
            priority
            className="w-full h-full object-cover"
          />
        </motion.div>
      </section>

      {/* Editorial Index Metrics Strip */}
      <section
        aria-label="Ho Chi Minh City directory index"
        className="mt-8 sm:mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E3E3DD] py-5 sm:py-6"
      >
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {shops.length || 12}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Mapped HCMC boutiques</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {areas.length || 5}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Active Saigon districts</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            {shops.filter((s) => s.isVerified).length || 11}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Field-verified listings</p>
        </div>
        <div>
          <p className="font-mono text-xl sm:text-2xl font-medium text-[#111111] tabular-nums">
            80k–6.5M
          </p>
          <p className="mt-1 text-xs text-[#575752]">Observed VND price span</p>
        </div>
      </section>

      {/* SECTION 1: Category Shortcuts */}
      <section className="mt-12 sm:mt-14" aria-labelledby="section-categories">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2
              id="section-categories"
              className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-[#111111]"
            >
              Shop by Category
            </h2>
            <p className="mt-1.5 text-sm text-[#575752]">
              Six curated tiers of Ho Chi Minh City independent fashion.
            </p>
          </div>
          <Link
            to="/discover"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] transition-colors whitespace-nowrap self-start sm:self-end"
          >
            All categories
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
          {loadingCatalog ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-28" />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              title="No categories available"
              description="Reload the catalog to view Saigon fashion categories."
              actionLabel="Reload"
              onAction={() => void reloadCatalog()}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className="group bg-white border border-[#E3E3DD] rounded-lg p-4 flex flex-col justify-between min-h-[112px] hover:border-[#111111] hover:-translate-y-0.5 transition-[transform,border-color] duration-150"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#111111] group-hover:text-[#C83E2B] transition-colors">
                      {cat.name}
                    </span>
                    <span className="font-mono text-xs text-[#787872] tabular-nums">
                      {cat.shopCount}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs text-[#575752] line-clamp-2 leading-relaxed">
                    {cat.description}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 2: Trending Shops */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          title="Trending in Saigon"
          subtitle="Most checked-in and bookmarked stores across Ho Chi Minh City right now."
          actionTo="/shops?sort=checkins"
          actionLabel="View all trending"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : catalogError ? (
            <ErrorState message={catalogError} onRetry={() => void reloadCatalog()} />
          ) : trendingShops.length === 0 ? (
            <EmptyState
              title="No trending shops yet"
              description="Explore the full directory to discover mapped Saigon stores."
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
          kicker="Upstairs & Alleyways"
          title="Hidden Gems"
          subtitle="Second-floor heritage lofts, leafy courtyards, and low-key consignment rooms worth the stairs."
          actionTo="/discover?sort=rating"
          actionLabel="Explore hidden spots"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : hiddenGemShops.length === 0 ? (
            <EmptyState
              title="No hidden gems listed yet"
              description="Submit a tucked-away boutique you discovered in Saigon."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {hiddenGemShops.map((shop) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  aspectRatio="3/2"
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
          kicker="Under 400k VND"
          title="Budget Hunter"
          subtitle="Honest Saigon thrift racks and vintage staples with verified entry-level pricing."
          actionTo="/discover?price=budget"
          actionLabel="All budget stores"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : budgetShops.length === 0 ? (
            <EmptyState
              title="No budget listings right now"
              description="Browse all stores by price tier in the directory."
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
          kicker="Multi-Stop Loops"
          title="Weekend Hunt"
          subtitle="Curated walking and motorbike routes connecting apartment blocks, alleyways, and local studios."
          actionTo="/routes"
          actionLabel="All weekend routes"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <SkeletonBlock className="h-80" />
              <SkeletonBlock className="h-80" />
              <SkeletonBlock className="h-80" />
            </div>
          ) : routes.length === 0 ? (
            <EmptyState
              title="No weekend routes published yet"
              description="Open the interactive map to plan your own neighborhood crawl."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {routes.map((route) => {
                const leadShop = shopBySlugMap.get(route.stopShopSlugs[0] ?? '');
                const coverPhoto =
                  leadShop?.photos.find((p) => p.isPrimary) ?? leadShop?.photos[0];
                return (
                  <article
                    key={route.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl overflow-hidden flex flex-col hover:border-[#C5C5BC] transition-colors"
                  >
                    <Link
                      to={`/map?route=${route.slug}`}
                      className="block aspect-[16/9] bg-[#EAEAE4] overflow-hidden"
                    >
                      <ResilientImage
                        src={coverPhoto?.url}
                        alt={coverPhoto?.alt ?? `${route.title} lead stop`}
                        fallbackTitle={route.title}
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>

                    <div className="p-5 flex-1 flex flex-col">
                      <p className="font-mono text-xs text-[#575752] tabular-nums">
                        {route.district} · {route.stopShopSlugs.length} stops · ~
                        {route.estimatedMinutes} min
                      </p>
                      <h3 className="mt-2 font-display text-lg font-bold text-[#111111]">
                        <Link
                          to={`/map?route=${route.slug}`}
                          className="hover:underline underline-offset-4"
                        >
                          {route.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm text-[#575752] line-clamp-2 leading-relaxed">
                        {route.description}
                      </p>

                      <div className="mt-auto pt-5 flex flex-wrap items-center gap-2.5 border-t border-[#EFEFEB]">
                        <Link
                          to={`/map?route=${route.slug}`}
                          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
                        >
                          <RouteIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Preview on Map
                        </Link>
                        <Link
                          to="/routes"
                          className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#575752] hover:text-[#111111] transition-colors whitespace-nowrap"
                        >
                          Stop details
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
          kicker="Community Field Log"
          title="Latest Community Check-ins"
          subtitle="Live rack notes, Saturday bale drops, and floor sightings posted by Saigon shoppers."
          actionTo="/checkins"
          actionLabel="All check-ins"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-72" />
              <SkeletonBlock className="h-72" />
              <SkeletonBlock className="h-72" />
            </div>
          ) : checkins.length === 0 ? (
            <EmptyState
              title="No community check-ins yet"
              description="Visit any Saigon store profile to post the first rack note."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {checkins.map((chk) => {
                const shop = shopBySlugMap.get(chk.shopSlug);
                const photo =
                  chk.photoUrl ??
                  shop?.photos.find((p) => p.isPrimary)?.url ??
                  shop?.photos[0]?.url;
                const isLiked = likedCheckinSet.has(chk.id);

                return (
                  <article
                    key={chk.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl overflow-hidden flex flex-col hover:border-[#C5C5BC] transition-colors"
                  >
                    <Link
                      to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                      className="block aspect-[16/10] bg-[#EAEAE4] overflow-hidden"
                    >
                      <ResilientImage
                        src={photo}
                        alt={`Check-in at ${chk.shopName} by ${chk.userName}`}
                        fallbackTitle={chk.shopName}
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-medium text-[#111111] truncate">{chk.userName}</span>
                        <span className="whitespace-nowrap shrink-0">
                          {chk.method === 'gps' ? 'GPS check-in' : 'Community'} ·{' '}
                          {formatShortDate(chk.createdAt)}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-base font-semibold text-[#111111]">
                        <Link
                          to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                          className="hover:text-[#C83E2B] transition-colors inline-flex items-center gap-1.5"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{chk.shopName}</span>
                          <span className="font-sans text-xs font-normal text-[#787872]">
                            · {chk.district}
                          </span>
                        </Link>
                      </h3>

                      <p className="mt-2 text-sm text-[#575752] line-clamp-3 leading-relaxed">
                        “{chk.note}”
                      </p>

                      <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#EFEFEB] text-xs">
                        <Link
                          to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                          className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 font-medium text-[#111111] hover:text-[#C83E2B] transition-colors"
                        >
                          Open post
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleToggleCheckinLike(chk.id)}
                          aria-pressed={isLiked}
                          aria-label={
                            isLiked
                              ? `Unlike check-in by ${chk.userName} at ${chk.shopName}`
                              : `Like check-in by ${chk.userName} at ${chk.shopName}`
                          }
                          className={`min-h-[44px] sm:min-h-[36px] px-2.5 rounded-md inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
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
          kicker="Editorial Lists"
          title="Featured Collections"
          subtitle="Hand-picked lists built around silhouettes, budgets, and Vietnamese pattern-makers."
          actionTo="/collections"
          actionLabel="Explore collections"
        />

        <div className="mt-6">
          {loadingEditorial ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-72" />
              <SkeletonBlock className="h-72" />
              <SkeletonBlock className="h-72" />
            </div>
          ) : collections.length === 0 ? (
            <EmptyState
              title="No collections available yet"
              description="Save shops to start building your own Saigon list."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {collections.map((col) => {
                const leadShop = shopBySlugMap.get(col.shopSlugs[0] ?? '');
                const coverPhoto =
                  leadShop?.photos.find((p) => p.isPrimary) ?? leadShop?.photos[0];
                return (
                  <article
                    key={col.id}
                    className="group bg-white border border-[#E3E3DD] rounded-xl overflow-hidden flex flex-col hover:border-[#111111] transition-colors"
                  >
                    <Link
                      to={`/collections?slug=${encodeURIComponent(col.slug)}`}
                      className="block aspect-[16/10] bg-[#EAEAE4] overflow-hidden"
                    >
                      <ResilientImage
                        src={coverPhoto?.url}
                        alt={coverPhoto?.alt ?? `${col.title} collection preview`}
                        fallbackTitle={col.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </Link>

                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-xs text-[#575752]">
                        {col.curatorName} ·{' '}
                        <span className="font-mono tabular-nums">{col.shopSlugs.length} shops</span>
                      </p>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#111111]">
                        <Link
                          to={`/collections?slug=${encodeURIComponent(col.slug)}`}
                          className="group-hover:text-[#C83E2B] transition-colors"
                        >
                          {col.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm text-[#575752] line-clamp-2 leading-relaxed">
                        {col.description}
                      </p>

                      <div className="mt-auto pt-4 border-t border-[#EFEFEB]">
                        <Link
                          to={`/collections?slug=${encodeURIComponent(col.slug)}`}
                          className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] hover:text-[#C83E2B] transition-colors"
                        >
                          Open collection
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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

      {/* SECTION 8: New Shops */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <SectionHeader
          title="New on LOCALFIT"
          subtitle="Recently mapped and field-checked Ho Chi Minh City storefronts."
          actionTo="/shops"
          actionLabel="View full directory"
        />

        <div className="mt-6">
          {loadingCatalog ? (
            <ShopGridSkeleton count={4} />
          ) : newShops.length === 0 ? (
            <EmptyState
              title="No new listings yet"
              description="Check back soon or submit an independent boutique you spotted."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {newShops.map((shop) => (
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

      {/* SECTION 9: Contributor Recruitment */}
      <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E3E3DD]">
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#C83E2B]">Saigon Field Network</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
              Help keep Saigon’s fashion map accurate.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#575752] leading-relaxed max-w-xl">
              Spot an upstairs thrift loft, verify weekend opening hours, or join active Ho Chi
              Minh City data campaigns to earn community points and approved campaign rewards.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/contributors"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
              >
                Join Contributors
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/submit-shop"
                className="min-h-[48px] inline-flex items-center justify-center px-5 py-3 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
              >
                Submit a Shop
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 divide-y divide-[#EFEFEB] border-t lg:border-t-0 lg:border-l border-[#EFEFEB] pt-6 lg:pt-0 lg:pl-8 text-sm">
            <div className="pb-4">
              <p className="font-display font-semibold text-[#111111]">
                01. Map hidden upstairs &amp; alley spaces
              </p>
              <p className="mt-1 text-xs text-[#575752]">
                Add floor cues, stairwell access, and exact HCMC coordinates for hard-to-find rooms.
              </p>
            </div>
            <div className="py-4">
              <p className="font-display font-semibold text-[#111111]">
                02. Audit real hours &amp; VND price bands
              </p>
              <p className="mt-1 text-xs text-[#575752]">
                Keep rack observations transparent so shoppers know what to expect before riding over.
              </p>
            </div>
            <div className="pt-4">
              <p className="font-display font-semibold text-[#111111]">
                03. Transparent community &amp; campaign ledgers
              </p>
              <p className="mt-1 text-xs text-[#575752]">
                Earn reputation points on verified submissions and join district-focused campaigns.
              </p>
            </div>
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
