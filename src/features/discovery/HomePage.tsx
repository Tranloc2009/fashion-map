import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Clock,
  Compass,
  FolderOpen,
  Heart,
  Home,
  Map as MapIcon,
  MapPin,
  Route as RouteIcon,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { GlobalSearch } from '../../components/layout/GlobalSearch';
import { ShopCard } from '../../components/shops/ShopCard';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  ErrorState,
  Modal,
  ResilientImage,
  ShopGridSkeleton,
} from '../../components/ui/Primitives';
import {
  AnimatedBeam,
  AnimatedGridPattern,
  AnimatedList,
  BentoGrid,
  BlurFade,
  Dock,
  DockIcon,
  MagicCard,
  ShimmerButton,
  TextAnimate,
} from '../../components/magicui';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../../components/ui/Toast';
import { api } from '../../services/api';
import {
  formatShortLocationCue,
  selectBudgetTierShops,
  selectHiddenGemShops,
  selectTrendingShops,
  type BudgetTierKey,
} from '../../lib/homepageEngine';
import { computeHcmcOpenStatus, formatVndRange } from '../../lib/mapEngine';
import type { Checkin, Collection, Shop, ShoppingRoute } from '../../types/domain';
import heroEditorialPortrait from '../../assets/images/saigon_editorial_lookbook_1795966742394.jpg';
import localBrandStudioPhoto from '../../assets/images/shop_local_brand_studio_1795928916221.jpg';

interface MarqueeCategoryItem {
  index: string;
  label: string;
  sublabel: string;
  href: string;
}

const MARQUEE_CATEGORIES: MarqueeCategoryItem[] = [
  { index: '01', label: 'Vintage', sublabel: '1980s–90s Denim & Workwear', href: '/discover?category=vintage' },
  { index: '02', label: 'Secondhand', sublabel: 'Designer Consignment & Resale', href: '/discover?category=secondhand' },
  { index: '03', label: 'Thrift', sublabel: 'Upstairs Lofts & Flat-Rate Racks', href: '/discover?category=thrift' },
  { index: '04', label: 'Streetwear', sublabel: 'Skate, Ripstop & Heavy Cotton', href: '/discover?category=streetwear' },
  { index: '05', label: 'Local Brand', sublabel: 'Independent Saigon Ateliers', href: '/discover?category=local-brand' },
  { index: '06', label: 'Sneakers', sublabel: 'Archive Kicks & Street Footwear', href: '/discover?q=skate' },
  { index: '07', label: 'Accessories', sublabel: 'Leather, Bags & Utility Packs', href: '/discover?q=leather' },
  { index: '08', label: 'Y2K', sublabel: 'Retro Sportswear & Graphic Tees', href: '/discover?style=y2k' },
];

const BUDGET_TIERS: Array<{
  key: BudgetTierKey;
  label: string;
  caption: string;
  discoverHref: string;
}> = [
  {
    key: 'under-100k',
    label: 'Under 100K',
    caption: 'Starting from 80k VND · Student thrift lofts & bale restocks',
    discoverHref: '/discover?price=under-200k',
  },
  {
    key: 'under-200k',
    label: 'Under 200K',
    caption: 'Starting under 200k VND · Denim rooms & neighborhood racks',
    discoverHref: '/discover?price=under-200k',
  },
  {
    key: 'under-500k',
    label: 'Under 500K',
    caption: 'Starting under 500k VND · Vintage archives & Saigon labels',
    discoverHref: '/discover?price=budget',
  },
];

function formatCompactStartVnd(amountVnd: number): string {
  if (amountVnd >= 1_000_000) {
    return `${(amountVnd / 1_000_000).toFixed(1).replace(/\.0$/, '')}M VND`;
  }
  return `${Math.round(amountVnd / 1000)}K VND`;
}

function formatRelativeDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function EditorialSectionHeader({
  index,
  eyebrow,
  title,
  subtitle,
  actionHref,
  actionLabel,
  dark = false,
}: {
  index: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  actionHref?: string;
  actionLabel?: string;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10">
      <div className="max-w-2xl">
        <p
          className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
            dark ? 'text-[#E05A47]' : 'text-[#C83E2B]'
          }`}
        >
          {index} / {eyebrow}
        </p>
        <h2
          className={`mt-2 font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-extrabold tracking-[-0.03em] leading-[1.04] ${
            dark ? 'text-[#F5F4F0]' : 'text-[#10100F]'
          }`}
        >
          {title}
        </h2>
        {subtitle ? (
          <p
            className={`mt-2.5 text-sm sm:text-[15px] leading-relaxed ${
              dark ? 'text-[#A8A79F]' : 'text-[#54534E]'
            }`}
          >
            {subtitle}
          </p>
        ) : null}
      </div>

      {actionHref && actionLabel ? (
        <Link
          to={actionHref}
          className={`inline-flex items-center gap-1.5 min-h-[44px] text-xs font-mono uppercase tracking-[0.12em] whitespace-nowrap shrink-0 transition-colors ${
            dark
              ? 'text-[#F5F4F0] hover:text-[#E05A47]'
              : 'text-[#10100F] hover:text-[#C83E2B]'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

function LocalfitEcosystemDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const shoppersRef = useRef<HTMLDivElement>(null);
  const scoutsRef = useRef<HTMLDivElement>(null);
  const shopsRef = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLDivElement>(null);
  const mapOutRef = useRef<HTMLDivElement>(null);

  return (
    <div className="rounded-2xl border border-[#DFDED6] bg-white p-6 lg:p-7 flex flex-col justify-between h-full">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
          06 / SAIGON NETWORK
        </p>
        <h3 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.025em] text-[#10100F] leading-tight">
          How LOCALFIT keeps Saigon accurate.
        </h3>
        <p className="mt-2 text-sm text-[#54534E] leading-relaxed">
          Every stairwell cue, opening hour, and VND price band is cross-checked by local street
          scouts, shoppers, and independent store owners.
        </p>
      </div>

      {/* Animated Beam Editorial Network Diagram */}
      <div
        ref={containerRef}
        className="relative my-6 py-4 px-2 rounded-xl bg-[#F5F4F0] border border-[#E5E3DB] overflow-hidden"
        aria-label="Diagram showing Shoppers, Scouts, and Shops feeding verified data through LOCALFIT into the Live Saigon Map"
      >
        <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left inputs */}
          <div className="flex flex-col gap-3">
            <div
              ref={shoppersRef}
              className="flex items-center gap-2 rounded-lg border border-[#DFDED6] bg-white px-2.5 py-2 shadow-2xs"
            >
              <Users className="h-3.5 w-3.5 text-[#10100F] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#10100F] whitespace-nowrap">
                Shoppers
              </span>
            </div>
            <div
              ref={scoutsRef}
              className="flex items-center gap-2 rounded-lg border border-[#DFDED6] bg-white px-2.5 py-2 shadow-2xs"
            >
              <Compass className="h-3.5 w-3.5 text-[#C83E2B] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#10100F] whitespace-nowrap">
                Scouts
              </span>
            </div>
            <div
              ref={shopsRef}
              className="flex items-center gap-2 rounded-lg border border-[#DFDED6] bg-white px-2.5 py-2 shadow-2xs"
            >
              <Store className="h-3.5 w-3.5 text-[#10100F] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#10100F] whitespace-nowrap">
                Studios
              </span>
            </div>
          </div>

          {/* Center LOCALFIT hub */}
          <div
            ref={hubRef}
            className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-[#10100F] text-[#F5F4F0] flex flex-col items-center justify-center shadow-md shrink-0 border border-white/10"
          >
            <span className="font-display text-xs font-extrabold tracking-tight">LF</span>
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#E05A47]">
              INDEX
            </span>
          </div>

          {/* Right Live Map output */}
          <div
            ref={mapOutRef}
            className="flex flex-col items-center gap-1 rounded-xl border border-[#10100F]/15 bg-white px-3 py-3 shadow-xs shrink-0"
          >
            <MapIcon className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#10100F] whitespace-nowrap">
              Live Map
            </span>
          </div>
        </div>

        <AnimatedBeam
          containerRef={containerRef}
          fromRef={shoppersRef}
          toRef={hubRef}
          curvature={-22}
          duration={4.2}
          gradientStartColor="#C83E2B"
          gradientStopColor="#10100F"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={scoutsRef}
          toRef={hubRef}
          curvature={0}
          duration={3.8}
          delay={0.4}
          gradientStartColor="#C83E2B"
          gradientStopColor="#10100F"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={shopsRef}
          toRef={hubRef}
          curvature={22}
          duration={4.5}
          delay={0.8}
          gradientStartColor="#C83E2B"
          gradientStopColor="#10100F"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={hubRef}
          toRef={mapOutRef}
          curvature={0}
          duration={3.4}
          delay={0.2}
          gradientStartColor="#10100F"
          gradientStopColor="#C83E2B"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2">
        <Link
          to="/contributors"
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#10100F] text-[#F5F4F0] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
        >
          <span>Join Saigon Scouts</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          to="/submit-shop"
          className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#D4D3CA] bg-white text-[#10100F] text-xs font-medium inline-flex items-center justify-center hover:border-[#10100F] transition-colors whitespace-nowrap"
        >
          Submit a Shop
        </Link>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const {
    shops,
    areas,
    likedCheckinSet,
    toggleLocalCheckinLike,
    loadingCatalog,
    catalogError,
    reloadCatalog,
  } = useAppState();
  const { pushToast } = useToast();

  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);
  const [budgetTier, setBudgetTier] = useState<BudgetTierKey>('under-200k');
  const [routes, setRoutes] = useState<ShoppingRoute[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getRoutes().catch(() => ({ routes: [] as ShoppingRoute[] })),
      api.getCollections().catch(() => ({ collections: [] as Collection[] })),
      api.getCheckins().catch(() => ({ checkins: [] as Checkin[] })),
    ]).then(([routesRes, collectionsRes, checkinsRes]) => {
      if (!active) return;
      setRoutes(routesRes.routes);
      setCollections(collectionsRes.collections);
      setCheckins(checkinsRes.checkins);
    });
    return () => {
      active = false;
    };
  }, []);

  const shopsBySlug = useMemo(
    () => new Map(shops.map((shop) => [shop.slug, shop])),
    [shops]
  );

  // Editorial curated Bento selections (5 visually distinct Saigon spaces)
  const featuredBento = useMemo(() => {
    const pick = (slug: string, fallbackIndex: number) =>
      shopsBySlug.get(slug) ?? shops[fallbackIndex];
    return {
      lead: pick('khu-14-vintage-archive', 0),
      topRight: pick('tinh-tram-studio', 1),
      midRight: pick('monolith-thao-dien', 3),
      bottomLeft: pick('saigon-concrete-supply', 4),
      bottomRight: pick('thao-dien-second-edit', 9),
    };
  }, [shopsBySlug, shops]);

  const trendingShops = useMemo(() => selectTrendingShops(shops, 3), [shops]);

  const hiddenGems = useMemo(() => {
    const exclude = new Set(trendingShops.map((s) => s.slug));
    return selectHiddenGemShops(shops, 3, exclude);
  }, [shops, trendingShops]);

  const budgetShops = useMemo(
    () => selectBudgetTierShops(shops, budgetTier, 4),
    [shops, budgetTier]
  );

  const activeBudgetMeta =
    BUDGET_TIERS.find((t) => t.key === budgetTier) ?? BUDGET_TIERS[1];

  const recentCheckins = useMemo(() => checkins.slice(0, 4), [checkins]);

  const totalCheckinCount = useMemo(
    () => shops.reduce((acc, s) => acc + s.checkinCount, 0),
    [shops]
  );

  const spotlightInsetShop = shopsBySlug.get('tinh-tram-studio') ?? shops[1];

  const handleToggleLike = async (checkinId: string, shopName: string) => {
    const nextLiked = toggleLocalCheckinLike(checkinId);
    setCheckins((prev) =>
      prev.map((item) =>
        item.id === checkinId
          ? { ...item, likesCount: Math.max(0, item.likesCount + (nextLiked ? 1 : -1)) }
          : item
      )
    );
    pushToast(
      nextLiked ? `Liked check-in at ${shopName}` : `Removed like on ${shopName}`,
      'neutral'
    );
    try {
      const res = await api.toggleCheckinLike(checkinId, nextLiked);
      setCheckins((prev) =>
        prev.map((item) => (item.id === checkinId ? res.checkin : item))
      );
    } catch {
      // Optimistic local state already updated cleanly
    }
  };

  return (
    <AppShell fullBleed>
      {/* =====================================================================
          BAND 1 — EDITORIAL ASYMMETRIC HERO
         ===================================================================== */}
      <section className="relative overflow-hidden bg-[#F5F4F0] border-b border-[#DFDED6]">
        {/* Architectural drafting grid backdrop (whisper-quiet opacity) */}
        <AnimatedGridPattern
          numSquares={22}
          maxOpacity={0.14}
          duration={4.5}
          repeatDelay={1.2}
          width={48}
          height={48}
          className="[mask-image:radial-gradient(680px_circle_at_30%_35%,white,transparent)] text-[#10100F] opacity-65"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#54534E]">
                <span className="text-[#C83E2B] font-semibold">Ho Chi Minh City</span>
                <span aria-hidden="true">/</span>
                <span>Independent Fashion Atlas</span>
                <span className="hidden sm:inline" aria-hidden="true">/</span>
                <span className="hidden sm:inline tabular-nums">10.77°N 106.70°E</span>
              </div>

              <TextAnimate
                as="h1"
                by="word"
                animation="blurInUp"
                once
                duration={0.45}
                className="font-display font-extrabold text-[clamp(2.75rem,5.4vw,4.95rem)] leading-[0.94] tracking-[-0.04em] text-[#10100F]"
              >
                Saigon street culture, mapped.
              </TextAnimate>

              <BlurFade delay={0.08} duration={0.42}>
                <p className="max-w-lg text-[15px] sm:text-base lg:text-[17px] text-[#54534E] leading-relaxed">
                  Locate second-floor Chung Cu vintage archives, independent Vietnamese cut-and-sew
                  ateliers, and transparent VND thrift rooms—field-mapped by Saigon’s fashion
                  community.
                </p>
              </BlurFade>

              {/* Integrated Hero Search */}
              <BlurFade delay={0.14} duration={0.42} className="pt-1">
                <GlobalSearch
                  variant="hero"
                  placeholder="Search vintage, Thảo Điền, District 1, denim…"
                />
              </BlurFade>

              {/* Primary CTA Pair */}
              <BlurFade delay={0.2} duration={0.42} className="flex flex-wrap items-center gap-3 pt-1">
                <ShimmerButton
                  type="button"
                  onClick={() => navigate('/map')}
                  background="#10100F"
                  shimmerColor="#F5F4F0"
                  borderRadius="8px"
                  className="min-h-[48px] px-6 text-sm font-semibold tracking-tight"
                >
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Map</span>
                </ShimmerButton>

                <Link
                  to="/discover"
                  className="min-h-[48px] px-6 py-2.5 rounded-lg border border-[#10100F]/25 bg-white/80 text-sm font-semibold text-[#10100F] hover:border-[#10100F] hover:bg-white transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Discover Shops</span>
                </Link>
              </BlurFade>

              {/* Grounded Editorial Colophon Strip (No boxy KPI cards) */}
              <div className="pt-5 border-t border-[#DFDED6] flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#54534E]">
                <span>
                  <strong className="text-[#10100F] tabular-nums">{shops.length}</strong> Mapped Stops
                </span>
                <span>
                  <strong className="text-[#10100F] tabular-nums">{areas.length}</strong> Saigon Districts
                </span>
                <span>
                  <strong className="text-[#10100F] tabular-nums">
                    {totalCheckinCount.toLocaleString()}
                  </strong>{' '}
                  Check-ins
                </span>
                <span className="text-[#C83E2B]">Guest-Open</span>
              </div>
            </div>

            {/* Right Asymmetric Magazine Photography Diptych */}
            <div className="lg:col-span-6">
              <BlurFade delay={0.1} duration={0.55} className="relative">
                {/* Dominant vertical portrait lookbook plate */}
                <div className="relative w-full lg:w-[88%] lg:ml-auto aspect-[4/5] max-h-[580px] rounded-2xl overflow-hidden bg-[#1D1D1A] shadow-[0_32px_70px_-28px_rgba(16,16,15,0.34)]">
                  <ResilientImage
                    src={heroEditorialPortrait}
                    alt="Saigon streetwear lookbook outside a sunlit District 1 heritage stairwell"
                    fallbackTitle="LOCALFIT Saigon Editorial"
                    priority
                    className="w-full h-full object-cover object-top"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/75">
                        Chung Cu Stairwell Edit · District 1
                      </p>
                      <p className="mt-1 font-display text-lg sm:text-xl font-bold text-white leading-snug">
                        Walkable lofts, quiet ateliers &amp; weekend bales.
                      </p>
                    </div>
                    <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-white/65 shrink-0">
                      Illustrative
                    </span>
                  </div>
                </div>

                {/* Overlapping Architectural Secondary Gallery Frame (sm+) */}
                {spotlightInsetShop ? (
                  <Link
                    to={`/shop/${spotlightInsetShop.slug}`}
                    className="hidden sm:block group absolute left-0 bottom-7 w-[44%] max-w-[248px] rounded-xl bg-white p-2 shadow-[0_24px_48px_-16px_rgba(16,16,15,0.34)] border border-[#DFDED6] transition-transform duration-300 hover:-translate-y-1"
                  >
                    <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#E5E3DB]">
                      <ResilientImage
                        src={spotlightInsetShop.photos[0]?.url ?? localBrandStudioPhoto}
                        alt={spotlightInsetShop.photos[0]?.alt ?? spotlightInsetShop.name}
                        fallbackTitle={spotlightInsetShop.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="pt-2.5 px-1 pb-1">
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#54534E]">
                        <span className="truncate">{spotlightInsetShop.district}</span>
                        <span className="text-[#10100F] tabular-nums shrink-0">
                          {formatVndRange(
                            spotlightInsetShop.priceMinVnd,
                            spotlightInsetShop.priceMaxVnd
                          )}
                        </span>
                      </div>
                      <p className="mt-0.5 font-display text-sm font-bold text-[#10100F] truncate group-hover:text-[#C83E2B] transition-colors">
                        {spotlightInsetShop.name}
                      </p>
                    </div>
                  </Link>
                ) : null}
              </BlurFade>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 2 — CATEGORY DISCOVERY (HORIZONTAL EDITORIAL MARQUEE)
         ===================================================================== */}
      <section
        aria-label="Browse fashion categories"
        className="border-b border-[#DFDED6] bg-white overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#54534E]">
            Browse by Format · 08 Saigon Style Verticals
          </p>
          <Link
            to="/discover"
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#10100F] hover:text-[#C83E2B] transition-colors whitespace-nowrap"
          >
            All filters →
          </Link>
        </div>

        {/* Desktop infinite smooth marquee (pauses on hover/focus; static scroll under reduced motion) */}
        <div className="hidden md:block group/marquee relative overflow-hidden py-4">
          <div className="flex w-max animate-localfit-marquee">
            {[0, 1].map((dup) => (
              <div
                key={dup}
                aria-hidden={dup === 1 ? true : undefined}
                className="flex items-stretch shrink-0"
              >
                {MARQUEE_CATEGORIES.map((item) => (
                  <Link
                    key={`${dup}-${item.label}`}
                    to={item.href}
                    tabIndex={dup === 1 ? -1 : undefined}
                    className="group/cat flex items-baseline gap-3.5 px-7 py-2 border-r border-[#ECEBE5] hover:bg-[#F5F4F0] transition-colors whitespace-nowrap"
                  >
                    <span className="font-mono text-[11px] text-[#C83E2B] tabular-nums">
                      {item.index}
                    </span>
                    <div>
                      <span className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#10100F] group-hover/cat:text-[#C83E2B] transition-colors">
                        {item.label}
                      </span>
                      <p className="text-[11px] text-[#787770] mt-0.5">{item.sublabel}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Mobile touch-scrollable editorial strip (zero horizontal page overflow) */}
        <div className="md:hidden flex items-stretch gap-3 overflow-x-auto no-scrollbar px-4 pt-2 pb-5">
          {MARQUEE_CATEGORIES.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="shrink-0 min-w-[152px] rounded-xl border border-[#DFDED6] bg-[#F5F4F0] px-4 py-3 active:scale-[0.98] transition-transform"
            >
              <span className="font-mono text-[10px] text-[#C83E2B] tabular-nums">
                {item.index}
              </span>
              <p className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em] text-[#10100F]">
                {item.label}
              </p>
              <p className="mt-0.5 text-[11px] text-[#54534E] line-clamp-1">{item.sublabel}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Error or Loading Guard */}
      {catalogError && shops.length === 0 ? (
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-14">
          <ErrorState
            title="Could not load Saigon store directory"
            message={catalogError}
            onRetry={() => void reloadCatalog()}
          />
        </div>
      ) : loadingCatalog && shops.length === 0 ? (
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-14">
          <ShopGridSkeleton count={6} />
        </div>
      ) : (
        <>
          {/* =====================================================================
              BAND 3 — FEATURED DISCOVERY (ASYMMETRIC MAGIC UI BENTO GRID)
             ===================================================================== */}
          <section className="max-w-7xl mx-auto px-4 lg:px-8 py-14 lg:py-20">
            <EditorialSectionHeader
              index="01"
              eyebrow="Curated Edit"
              title="Spaces defining Saigon right now"
              subtitle="Five architecturally distinct rooms across District 1 and Thao Dien—from heritage Japanese selvedge lofts to sunlit linen courtyards."
              actionHref="/discover"
              actionLabel="View full directory"
            />

            <BentoGrid className="md:grid-cols-12 auto-rows-[260px] lg:auto-rows-[272px] gap-4">
              {/* Lead Monumental Feature (7 cols × 2 rows) */}
              {featuredBento.lead ? (
                <Link
                  to={`/shop/${featuredBento.lead.slug}`}
                  className="group relative md:col-span-7 md:row-span-2 rounded-2xl overflow-hidden bg-[#1D1D1A] flex flex-col justify-end p-6 lg:p-8"
                >
                  <ResilientImage
                    src={featuredBento.lead.photos[0]?.url}
                    alt={featuredBento.lead.photos[0]?.alt ?? featuredBento.lead.name}
                    fallbackTitle={featuredBento.lead.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2 mb-auto">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/85">
                      Featured Archive · {featuredBento.lead.district}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/65">
                      Illustrative
                    </span>
                  </div>
                  <div className="relative z-10 max-w-xl">
                    <p className="font-mono text-xs tabular-nums text-[#F3B1A6]">
                      {featuredBento.lead.categoryName} ·{' '}
                      {formatVndRange(
                        featuredBento.lead.priceMinVnd,
                        featuredBento.lead.priceMaxVnd
                      )}
                    </p>
                    <h3 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-white leading-[1.02]">
                      {featuredBento.lead.name}
                    </h3>
                    <p className="mt-2.5 text-sm text-white/80 leading-relaxed line-clamp-2">
                      {featuredBento.lead.tagline}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-white group-hover:text-[#F3B1A6] transition-colors">
                      <span>Explore space</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ) : null}

              {/* Top Right Feature (5 cols × 1 row) */}
              {featuredBento.topRight ? (
                <Link
                  to={`/shop/${featuredBento.topRight.slug}`}
                  className="group relative md:col-span-5 md:row-span-1 rounded-2xl overflow-hidden bg-[#1D1D1A] flex flex-col justify-end p-5 lg:p-6"
                >
                  <ResilientImage
                    src={featuredBento.topRight.photos[0]?.url}
                    alt={featuredBento.topRight.photos[0]?.alt ?? featuredBento.topRight.name}
                    fallbackTitle={featuredBento.topRight.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-transparent"
                  />
                  <div className="relative z-10">
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/80">
                      {featuredBento.topRight.categoryName} · {featuredBento.topRight.district}
                    </p>
                    <h3 className="mt-1 font-display text-xl lg:text-2xl font-extrabold tracking-[-0.025em] text-white">
                      {featuredBento.topRight.name}
                    </h3>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="font-mono tabular-nums">
                        {formatVndRange(
                          featuredBento.topRight.priceMinVnd,
                          featuredBento.topRight.priceMaxVnd
                        )}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-white/80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ) : null}

              {/* Mid Right Feature (5 cols × 1 row) */}
              {featuredBento.midRight ? (
                <Link
                  to={`/shop/${featuredBento.midRight.slug}`}
                  className="group relative md:col-span-5 md:row-span-1 rounded-2xl overflow-hidden bg-[#1D1D1A] flex flex-col justify-end p-5 lg:p-6"
                >
                  <ResilientImage
                    src={featuredBento.midRight.photos[0]?.url}
                    alt={featuredBento.midRight.photos[0]?.alt ?? featuredBento.midRight.name}
                    fallbackTitle={featuredBento.midRight.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-transparent"
                  />
                  <div className="relative z-10">
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/80">
                      {featuredBento.midRight.categoryName} · {featuredBento.midRight.district}
                    </p>
                    <h3 className="mt-1 font-display text-xl lg:text-2xl font-extrabold tracking-[-0.025em] text-white">
                      {featuredBento.midRight.name}
                    </h3>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="font-mono tabular-nums">
                        {formatVndRange(
                          featuredBento.midRight.priceMinVnd,
                          featuredBento.midRight.priceMaxVnd
                        )}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-white/80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ) : null}

              {/* Bottom Left Feature (5 cols × 1 row) */}
              {featuredBento.bottomLeft ? (
                <Link
                  to={`/shop/${featuredBento.bottomLeft.slug}`}
                  className="group relative md:col-span-5 md:row-span-1 rounded-2xl overflow-hidden bg-[#1D1D1A] flex flex-col justify-end p-5 lg:p-6"
                >
                  <ResilientImage
                    src={featuredBento.bottomLeft.photos[0]?.url}
                    alt={featuredBento.bottomLeft.photos[0]?.alt ?? featuredBento.bottomLeft.name}
                    fallbackTitle={featuredBento.bottomLeft.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-transparent"
                  />
                  <div className="relative z-10">
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/80">
                      {featuredBento.bottomLeft.categoryName} · {featuredBento.bottomLeft.district}
                    </p>
                    <h3 className="mt-1 font-display text-xl lg:text-2xl font-extrabold tracking-[-0.025em] text-white">
                      {featuredBento.bottomLeft.name}
                    </h3>
                    <p className="mt-1 text-xs text-white/80 line-clamp-1">
                      {featuredBento.bottomLeft.tagline}
                    </p>
                  </div>
                </Link>
              ) : null}

              {/* Bottom Right Spotlight — Selectively wrapped in MagicCard (7 cols × 1 row) */}
              {featuredBento.bottomRight ? (
                <div className="md:col-span-7 md:row-span-1">
                  <MagicCard
                    className="h-full rounded-2xl bg-white"
                    gradientColor="#F5F4F0"
                    gradientFrom="#C83E2B"
                    gradientTo="#10100F"
                    gradientOpacity={0.5}
                  >
                    <Link
                      to={`/shop/${featuredBento.bottomRight.slug}`}
                      className="group grid grid-cols-1 sm:grid-cols-12 h-full"
                    >
                      <div className="sm:col-span-6 relative h-full min-h-[150px] overflow-hidden bg-[#E5E3DB]">
                        <ResilientImage
                          src={featuredBento.bottomRight.photos[0]?.url}
                          alt={
                            featuredBento.bottomRight.photos[0]?.alt ??
                            featuredBento.bottomRight.name
                          }
                          fallbackTitle={featuredBento.bottomRight.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <span className="pointer-events-none absolute bottom-2.5 left-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 drop-shadow-xs">
                          Illustrative
                        </span>
                      </div>
                      <div className="sm:col-span-6 p-5 lg:p-6 flex flex-col justify-between bg-white">
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C83E2B]">
                            Editor Spotlight · {featuredBento.bottomRight.district}
                          </p>
                          <h3 className="mt-2 font-display text-xl lg:text-2xl font-extrabold tracking-[-0.025em] text-[#10100F] group-hover:text-[#C83E2B] transition-colors">
                            {featuredBento.bottomRight.name}
                          </h3>
                          <p className="mt-2 text-xs sm:text-sm text-[#54534E] leading-relaxed line-clamp-2">
                            {featuredBento.bottomRight.tagline}
                          </p>
                        </div>
                        <div className="pt-3 border-t border-[#ECEBE5] flex items-center justify-between gap-2">
                          <span className="font-mono text-xs tabular-nums font-medium text-[#10100F]">
                            {formatVndRange(
                              featuredBento.bottomRight.priceMinVnd,
                              featuredBento.bottomRight.priceMaxVnd
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#10100F] group-hover:text-[#C83E2B]">
                            Visit
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </MagicCard>
                </div>
              ) : null}
            </BentoGrid>
          </section>

          {/* =====================================================================
              BAND 4 — TRENDING SHOPS (GALLERY PORTRAIT EDITORIAL CARDS)
             ===================================================================== */}
          <section className="max-w-7xl mx-auto px-4 lg:px-8 pb-16 lg:pb-24">
            <EditorialSectionHeader
              index="02"
              eyebrow="Most Checked-in"
              title="Trending across Ho Chi Minh City"
              subtitle="High-rotation racks, fresh weekend drops, and independent spaces seeing the strongest community check-in velocity."
              actionHref="/discover?sort=checkins"
              actionLabel="See all trending"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
              {trendingShops.map((shop, idx) => (
                <BlurFade key={shop.id} inView delay={idx * 0.06} duration={0.42}>
                  <ShopCard
                    shop={shop}
                    aspectRatio="4/5"
                    onQuickView={setQuickViewShop}
                  />
                </BlurFade>
              ))}
            </div>
          </section>

          {/* =====================================================================
              BAND 5 — HIDDEN GEMS (DARK OBSIDIAN EDITORIAL LOOKBOOK)
             ===================================================================== */}
          <section className="bg-[#0D0D0C] text-[#F5F4F0] py-16 lg:py-24 border-y border-white/10">
            <div className="max-w-7xl mx-auto px-4 lg:px-8">
              <EditorialSectionHeader
                index="03"
                eyebrow="Upstairs & Alleyway Archives"
                title="Hidden gems off the boulevard"
                subtitle="Quiet colonial courtyards, District 3 alleyways, and second-floor studios you would walk right past without a local street cue."
                actionHref="/map"
                actionLabel="Locate on Saigon map"
                dark
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                {hiddenGems.map((shop, idx) => (
                  <BlurFade key={shop.id} inView delay={idx * 0.07} duration={0.45}>
                    <div className="flex flex-col h-full">
                      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8D85] flex items-center gap-2">
                        <span className="text-[#E05A47]">0{idx + 1}</span>
                        <span aria-hidden="true">—</span>
                        <span className="truncate">
                          {formatShortLocationCue(shop.address, shop.district)}
                        </span>
                      </p>
                      <ShopCard
                        shop={shop}
                        variant="dark"
                        aspectRatio="4/3"
                        onQuickView={setQuickViewShop}
                      />
                    </div>
                  </BlurFade>
                ))}
              </div>
            </div>
          </section>

          {/* =====================================================================
              BAND 6 — BUDGET HUNTER (INTERACTIVE VND PRICE-BAND DISCOVERY)
             ===================================================================== */}
          <section className="max-w-7xl mx-auto px-4 lg:px-8 py-16 lg:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 lg:mb-10">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                  04 / Transparent VND Index
                </p>
                <h2 className="mt-2 font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-extrabold tracking-[-0.03em] leading-[1.04] text-[#10100F]">
                  Budget Hunter
                </h2>
                <p className="mt-2.5 text-sm sm:text-[15px] text-[#54534E] leading-relaxed">
                  {activeBudgetMeta.caption}
                </p>
              </div>

              {/* Crisp architectural price-tier selector */}
              <div
                role="tablist"
                aria-label="Filter Budget Hunter shops by starting price"
                className="inline-flex items-center rounded-lg border border-[#D4D3CA] bg-white p-1 self-start lg:self-auto"
              >
                {BUDGET_TIERS.map((tier) => {
                  const active = tier.key === budgetTier;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setBudgetTier(tier.key)}
                      className={`min-h-[40px] px-4 py-2 rounded-md font-mono text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#10100F] text-[#F5F4F0]'
                          : 'text-[#54534E] hover:text-[#10100F]'
                      }`}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {budgetShops.map((shop) => {
                const openStatus = computeHcmcOpenStatus(shop);
                return (
                  <Link
                    key={shop.id}
                    to={`/shop/${shop.slug}`}
                    className="group flex flex-col rounded-2xl border border-[#DFDED6] bg-white overflow-hidden transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#10100F]/35"
                  >
                    <div className="relative aspect-[4/3] bg-[#E5E3DB] overflow-hidden">
                      <ResilientImage
                        src={shop.photos[0]?.url}
                        alt={shop.photos[0]?.alt ?? shop.name}
                        fallbackTitle={shop.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-[#10100F]/90 backdrop-blur-xs font-mono text-[11px] font-semibold tabular-nums text-[#F5F4F0]">
                        From {formatCompactStartVnd(shop.priceMinVnd)}
                      </div>
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#54534E]">
                        {shop.categoryName} / {shop.district}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold tracking-[-0.02em] text-[#10100F] group-hover:text-[#C83E2B] transition-colors">
                        {shop.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#54534E] line-clamp-2 leading-relaxed">
                        {shop.tagline}
                      </p>
                      <div className="mt-auto pt-3 mt-3 border-t border-[#ECEBE5] flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="tabular-nums text-[#10100F] font-medium">
                          {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                        </span>
                        <span
                          className={
                            openStatus.isOpen ? 'text-[#166534] font-medium' : 'text-[#787770]'
                          }
                        >
                          {openStatus.label}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="mt-7 flex justify-end">
              <Link
                to={activeBudgetMeta.discoverHref}
                className="inline-flex items-center gap-2 min-h-[44px] font-mono text-xs uppercase tracking-[0.12em] text-[#10100F] hover:text-[#C83E2B] transition-colors"
              >
                <span>Open {activeBudgetMeta.label} filter in Discover</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* =====================================================================
              BAND 7 — WEEKEND ROUTES & CURATED COLLECTIONS (EDITORIAL INDEX)
             ===================================================================== */}
          <section className="border-t border-[#DFDED6] bg-white py-16 lg:py-20">
            <div className="max-w-7xl mx-auto px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
              {/* Left: Walkable Saigon Routes */}
              <div className="lg:col-span-6">
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                      Weekend Hunt
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#10100F]">
                      Walkable Saigon Routes
                    </h2>
                  </div>
                  <Link
                    to="/routes"
                    className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#10100F] hover:text-[#C83E2B] whitespace-nowrap"
                  >
                    All routes →
                  </Link>
                </div>

                <div className="divide-y divide-[#ECEBE5] border-y border-[#DFDED6]">
                  {routes.slice(0, 3).map((route, idx) => (
                    <Link
                      key={route.id}
                      to={`/routes?slug=${encodeURIComponent(route.slug)}`}
                      className="group py-5 flex items-start justify-between gap-4 transition-colors"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <span className="font-mono text-xs text-[#C83E2B] pt-1 shrink-0">
                          0{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold text-[#10100F] group-hover:text-[#C83E2B] transition-colors">
                            {route.title}
                          </h3>
                          <p className="mt-1 text-xs sm:text-sm text-[#54534E] line-clamp-2 leading-relaxed">
                            {route.description}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#787770]">
                            <span className="inline-flex items-center gap-1">
                              <RouteIcon className="h-3 w-3" aria-hidden="true" />
                              {route.stopShopSlugs.length} stops
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {route.estimatedMinutes} min
                            </span>
                            <span>{route.district}</span>
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="h-4 w-4 text-[#787770] group-hover:text-[#C83E2B] shrink-0 mt-1 transition-colors"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              </div>

              {/* Right: Curated Collections */}
              <div className="lg:col-span-6">
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                      Editorial Lists
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#10100F]">
                      Curated Collections
                    </h2>
                  </div>
                  <Link
                    to="/collections"
                    className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#10100F] hover:text-[#C83E2B] whitespace-nowrap"
                  >
                    All lists →
                  </Link>
                </div>

                <div className="space-y-4">
                  {collections.slice(0, 3).map((collection) => {
                    const coverShop = shopsBySlug.get(collection.shopSlugs[0]);
                    return (
                      <Link
                        key={collection.id}
                        to={`/collections?slug=${encodeURIComponent(collection.slug)}`}
                        className="group flex items-center gap-4 p-3 rounded-xl border border-[#DFDED6] bg-[#F5F4F0]/60 hover:bg-[#F5F4F0] hover:border-[#10100F]/30 transition-colors"
                      >
                        <div className="h-20 w-24 sm:h-24 sm:w-28 rounded-lg overflow-hidden bg-[#E5E3DB] shrink-0">
                          <ResilientImage
                            src={coverShop?.photos[0]?.url}
                            alt={collection.title}
                            fallbackTitle={collection.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#54534E]">
                            {collection.curatorName} · {collection.shopSlugs.length} stops
                          </p>
                          <h3 className="mt-1 font-display text-lg font-bold text-[#10100F] group-hover:text-[#C83E2B] transition-colors truncate">
                            {collection.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#54534E] line-clamp-2 leading-relaxed">
                            {collection.description}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* =====================================================================
              BAND 8 — COMMUNITY PULSE & NETWORK (ANIMATED LIST + ANIMATED BEAM)
             ===================================================================== */}
          <section className="max-w-7xl mx-auto px-4 lg:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left: Live Community Check-ins via Magic UI AnimatedList */}
              <div className="lg:col-span-7 flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                      05 / Field Notes
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#10100F]">
                      Recent Community Check-ins
                    </h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      to="/checkin/create"
                      className="min-h-[40px] px-3.5 py-2 rounded-md border border-[#10100F] text-xs font-semibold text-[#10100F] hover:bg-[#10100F] hover:text-[#F5F4F0] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Log Check-in</span>
                    </Link>
                    <Link
                      to="/checkins"
                      className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#54534E] hover:text-[#10100F] whitespace-nowrap"
                    >
                      All →
                    </Link>
                  </div>
                </div>

                <AnimatedList delay={420} className="items-stretch gap-3">
                  {recentCheckins.map((item) => {
                    const liked = likedCheckinSet.has(item.id);
                    const shop = shopsBySlug.get(item.shopSlug);
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-[#DFDED6] bg-white p-4 flex items-start gap-3.5 transition-colors hover:border-[#10100F]/30"
                      >
                        <Link
                          to={`/shop/${item.shopSlug}`}
                          className="h-16 w-16 rounded-lg overflow-hidden bg-[#E5E3DB] shrink-0"
                        >
                          <ResilientImage
                            src={item.photoUrl ?? shop?.photos[0]?.url}
                            alt={item.shopName}
                            fallbackTitle={item.shopName}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/shop/${item.shopSlug}`}
                              className="font-display text-sm sm:text-base font-bold text-[#10100F] hover:text-[#C83E2B] transition-colors truncate"
                            >
                              {item.shopName}
                            </Link>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#787770] shrink-0">
                              {formatRelativeDate(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm text-[#54534E] line-clamp-2 leading-relaxed">
                            {item.note}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#787770]">
                            <span className="truncate">
                              <strong className="text-[#10100F] font-medium">{item.userName}</strong>{' '}
                              · {item.district} ·{' '}
                              {item.method === 'gps' ? 'GPS check-in' : 'Community note'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleLike(item.id, item.shopName)}
                              aria-pressed={liked}
                              aria-label={
                                liked
                                  ? `Unlike check-in at ${item.shopName}`
                                  : `Like check-in at ${item.shopName}`
                              }
                              className={`min-h-[32px] px-2.5 rounded-md inline-flex items-center gap-1 font-mono tabular-nums cursor-pointer transition-colors ${
                                liked
                                  ? 'bg-[#FEF2F0] text-[#C83E2B] font-semibold'
                                  : 'bg-[#F5F4F0] text-[#54534E] hover:text-[#10100F]'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${liked ? 'fill-[#C83E2B]' : ''}`}
                                aria-hidden="true"
                              />
                              <span>{item.likesCount}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </AnimatedList>
              </div>

              {/* Right: Ecosystem AnimatedBeam Diagram */}
              <div className="lg:col-span-5">
                <LocalfitEcosystemDiagram />
              </div>
            </div>
          </section>
        </>
      )}

      {/* Subtle Floating Desktop Quick-Nav Dock (xl+ only, never overlaps mobile nav) */}
      <div className="hidden xl:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
        <nav aria-label="Quick navigation dock" className="pointer-events-auto">
          <Dock
            iconSize={40}
            iconMagnification={52}
            iconDistance={110}
            className="h-[56px] bg-white/90 border-[#DFDED6] shadow-[0_14px_34px_-12px_rgba(16,16,15,0.22)]"
          >
            <DockIcon>
              <Link
                to="/"
                title="Home"
                aria-label="Home"
                className="flex h-full w-full items-center justify-center rounded-xl text-[#C83E2B] hover:bg-[#F5F4F0]"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
            <DockIcon>
              <Link
                to="/discover"
                title="Discover"
                aria-label="Discover stores"
                className="flex h-full w-full items-center justify-center rounded-xl text-[#10100F] hover:bg-[#F5F4F0]"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
            <DockIcon>
              <Link
                to="/map"
                title="Live Saigon Map"
                aria-label="Open live map"
                className="flex h-full w-full items-center justify-center rounded-xl bg-[#10100F] text-[#F5F4F0] hover:bg-[#C83E2B] transition-colors"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
            <DockIcon>
              <Link
                to="/shops"
                title="All Shops"
                aria-label="Browse all shops"
                className="flex h-full w-full items-center justify-center rounded-xl text-[#10100F] hover:bg-[#F5F4F0]"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
            <DockIcon>
              <Link
                to="/checkins"
                title="Check-ins"
                aria-label="Community check-ins"
                className="flex h-full w-full items-center justify-center rounded-xl text-[#10100F] hover:bg-[#F5F4F0]"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
            <DockIcon>
              <Link
                to="/collections"
                title="Collections"
                aria-label="Curated collections"
                className="flex h-full w-full items-center justify-center rounded-xl text-[#10100F] hover:bg-[#F5F4F0]"
              >
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
              </Link>
            </DockIcon>
          </Dock>
        </nav>
      </div>

      {/* Quick View Modal */}
      <Modal
        open={Boolean(quickViewShop)}
        title={quickViewShop?.name ?? 'Shop Preview'}
        onClose={() => setQuickViewShop(null)}
      >
        {quickViewShop ? (
          <ShopPreviewPanel shop={quickViewShop} onClose={() => setQuickViewShop(null)} />
        ) : null}
      </Modal>
    </AppShell>
  );
}
