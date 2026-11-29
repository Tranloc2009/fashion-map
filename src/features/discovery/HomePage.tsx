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
import heroCinematicWide from '../../assets/images/saigon_cinematic_hero_wide_1795970880965.jpg';

interface MarqueeCategoryItem {
  index: string;
  label: string;
  sublabel: string;
  href: string;
}

const MARQUEE_CATEGORIES: MarqueeCategoryItem[] = [
  { index: '01', label: 'Vintage', sublabel: '1980s–90s Denim & Workwear', href: '/discover?category=vintage' },
  { index: '02', label: 'Secondhand', sublabel: 'Designer Consignment', href: '/discover?category=secondhand' },
  { index: '03', label: 'Thrift', sublabel: 'Upstairs Lofts & Flat-Rate', href: '/discover?category=thrift' },
  { index: '04', label: 'Streetwear', sublabel: 'Skate, Ripstop & Heavy Cotton', href: '/discover?category=streetwear' },
  { index: '05', label: 'Local Brand', sublabel: 'Independent Saigon Ateliers', href: '/discover?category=local-brand' },
  { index: '06', label: 'Sneakers', sublabel: 'Archive Kicks & Footwear', href: '/discover?q=skate' },
  { index: '07', label: 'Accessories', sublabel: 'Leather, Bags & Utility', href: '/discover?q=leather' },
  { index: '08', label: 'Y2K', sublabel: 'Retro Sport & Graphic Tees', href: '/discover?style=y2k' },
];

const HERO_DISTRICT_LINKS = [
  { label: 'District 1', href: '/discover?area=district-1' },
  { label: 'Thảo Điền', href: '/discover?area=thao-dien' },
  { label: 'District 3', href: '/discover?area=district-3' },
  { label: 'Phú Nhuận', href: '/discover?area=phu-nhuan' },
  { label: 'Bình Thạnh', href: '/discover?area=binh-thanh' },
];

const BUDGET_TIERS: Array<{
  key: BudgetTierKey;
  code: string;
  label: string;
  caption: string;
  discoverHref: string;
}> = [
  {
    key: 'under-100k',
    code: 'TIER 01',
    label: 'Under 100K',
    caption: 'Starting from 80K VND · Student thrift lofts & bale restocks',
    discoverHref: '/discover?price=under-200k',
  },
  {
    key: 'under-200k',
    code: 'TIER 02',
    label: 'Under 200K',
    caption: 'Starting under 200K VND · Denim rooms & neighborhood racks',
    discoverHref: '/discover?price=under-200k',
  },
  {
    key: 'under-500k',
    code: 'TIER 03',
    label: 'Under 500K',
    caption: 'Starting under 500K VND · Vintage archives & Saigon labels',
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
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 lg:mb-10 border-b border-current/15">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em]">
          <span className="inline-block h-2 w-2 bg-[#E63B1E]" aria-hidden="true" />
          <span className="text-[#E63B1E] font-semibold">{index}</span>
          <span className={dark ? 'text-white/55' : 'text-[#52504A]'}>/ {eyebrow}</span>
        </div>
        <h2
          className={`mt-2.5 font-display text-[clamp(2rem,4.2vw,3.5rem)] font-extrabold uppercase tracking-[-0.04em] leading-[0.94] ${
            dark ? 'text-[#F4F1EA]' : 'text-[#0E0E0D]'
          }`}
        >
          {title}
        </h2>
        {subtitle ? (
          <p
            className={`mt-3 text-sm sm:text-[15px] leading-relaxed max-w-2xl ${
              dark ? 'text-white/65' : 'text-[#52504A]'
            }`}
          >
            {subtitle}
          </p>
        ) : null}
      </div>

      {actionHref && actionLabel ? (
        <Link
          to={actionHref}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-sm border font-mono text-[11px] uppercase tracking-[0.14em] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            dark
              ? 'border-white/25 text-[#F4F1EA] hover:border-[#E63B1E] hover:bg-[#E63B1E] hover:text-white'
              : 'border-[#0A0A09] text-[#0E0E0D] hover:bg-[#0A0A09] hover:text-[#F4F1EA]'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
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
    <div className="border border-[#0A0A09] bg-[#0A0A09] text-[#F4F1EA] p-6 lg:p-7 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#E63B1E]">
          <span className="h-2 w-2 bg-[#E63B1E]" aria-hidden="true" />
          <span>06B / FIELD VERIFICATION NETWORK</span>
        </div>
        <h3 className="mt-3 font-display text-2xl lg:text-3xl font-extrabold uppercase tracking-[-0.03em] text-[#F4F1EA] leading-[0.98]">
          Ground-truth Saigon fashion data.
        </h3>
        <p className="mt-2.5 text-sm text-white/68 leading-relaxed">
          Stairwell directions, opening hours, and real VND rack observations flow continuously
          from local scouts, shoppers, and store owners into the live map.
        </p>
      </div>

      {/* Animated Beam Editorial Network Diagram */}
      <div
        ref={containerRef}
        className="relative my-6 py-5 px-3 bg-[#141413] border border-white/12 overflow-hidden"
        aria-label="Diagram showing Shoppers, Scouts, and Studios feeding verified data through LOCALFIT into the Live Saigon Map"
      >
        <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex flex-col gap-3">
            <div
              ref={shoppersRef}
              className="flex items-center gap-2 border border-white/18 bg-[#0A0A09] px-2.5 py-2"
            >
              <Users className="h-3.5 w-3.5 text-[#F4F1EA] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#F4F1EA] whitespace-nowrap">
                Shoppers
              </span>
            </div>
            <div
              ref={scoutsRef}
              className="flex items-center gap-2 border border-[#E63B1E]/60 bg-[#0A0A09] px-2.5 py-2"
            >
              <Compass className="h-3.5 w-3.5 text-[#E63B1E] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#F4F1EA] whitespace-nowrap">
                Scouts
              </span>
            </div>
            <div
              ref={shopsRef}
              className="flex items-center gap-2 border border-white/18 bg-[#0A0A09] px-2.5 py-2"
            >
              <Store className="h-3.5 w-3.5 text-[#F4F1EA] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#F4F1EA] whitespace-nowrap">
                Studios
              </span>
            </div>
          </div>

          <div
            ref={hubRef}
            className="h-16 w-16 bg-[#E63B1E] text-white flex flex-col items-center justify-center shrink-0 border border-white/20 shadow-lg"
          >
            <span className="font-display text-sm font-extrabold tracking-tight">LF</span>
            <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/90">
              INDEX
            </span>
          </div>

          <div
            ref={mapOutRef}
            className="flex flex-col items-center gap-1 border border-white/20 bg-[#F4F1EA] text-[#0A0A09] px-3 py-3 shrink-0"
          >
            <MapIcon className="h-4 w-4 text-[#E63B1E]" aria-hidden="true" />
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] font-bold">
              SAIGON MAP
            </span>
          </div>
        </div>

        <AnimatedBeam
          containerRef={containerRef}
          fromRef={shoppersRef}
          toRef={hubRef}
          curvature={-22}
          duration={5}
          pathColor="#3A3A35"
          pathOpacity={0.65}
          gradientStartColor="#E63B1E"
          gradientStopColor="#F4F1EA"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={scoutsRef}
          toRef={hubRef}
          curvature={0}
          duration={4.2}
          pathColor="#3A3A35"
          pathOpacity={0.65}
          gradientStartColor="#E63B1E"
          gradientStopColor="#F4F1EA"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={shopsRef}
          toRef={hubRef}
          curvature={22}
          duration={5.4}
          pathColor="#3A3A35"
          pathOpacity={0.65}
          gradientStartColor="#F4F1EA"
          gradientStopColor="#E63B1E"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={hubRef}
          toRef={mapOutRef}
          curvature={0}
          duration={3.8}
          pathColor="#3A3A35"
          pathOpacity={0.7}
          gradientStartColor="#E63B1E"
          gradientStopColor="#FFFFFF"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/12">
        <Link
          to="/contributors"
          className="min-h-[42px] px-4 py-2 rounded-sm bg-[#E63B1E] text-white font-mono text-[11px] uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1.5 hover:bg-[#C72E14] transition-colors"
        >
          <span>Join Saigon Scouts</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          to="/submit-shop"
          className="min-h-[42px] px-4 py-2 rounded-sm border border-white/25 text-[#F4F1EA] font-mono text-[11px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:border-white hover:bg-white hover:text-[#0A0A09] transition-colors"
        >
          <span>Submit Store</span>
        </Link>
      </div>
    </div>
  );
}

export function HomePage() {
  const {
    shops,
    loadingCatalog,
    catalogError,
    reloadCatalog,
    likedCheckinIds,
    toggleLocalCheckinLike,
  } = useAppState();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [routes, setRoutes] = useState<ShoppingRoute[]>([]);
  const [remoteCheckins, setRemoteCheckins] = useState<Checkin[]>([]);
  const [selectedBudgetTier, setSelectedBudgetTier] = useState<BudgetTierKey>('under-200k');
  const [quickViewShop, setQuickViewShop] = useState<Shop | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.getCollections(), api.getRoutes(), api.getCheckins()]).then(
      ([colRes, routeRes, checkinRes]) => {
        if (!active) return;
        if (colRes.status === 'fulfilled') setCollections(colRes.value.collections ?? []);
        if (routeRes.status === 'fulfilled') setRoutes(routeRes.value.routes ?? []);
        if (checkinRes.status === 'fulfilled') setRemoteCheckins(checkinRes.value.checkins ?? []);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const trendingShops = useMemo(() => selectTrendingShops(shops, 3), [shops]);
  const hiddenGemShops = useMemo(
    () => selectHiddenGemShops(shops, 3, new Set(trendingShops.map((s) => s.slug))),
    [shops, trendingShops]
  );
  const budgetTierShops = useMemo(
    () => selectBudgetTierShops(shops, selectedBudgetTier, 3),
    [shops, selectedBudgetTier]
  );
  const activeBudgetMeta =
    BUDGET_TIERS.find((t) => t.key === selectedBudgetTier) ?? BUDGET_TIERS[1];

  // Curated asymmetric Bento slots using distinct real Saigon catalog stores
  const bentoLeadShop = useMemo(
    () => shops.find((s) => s.slug === 'khu-14-vintage-archive') ?? shops[0],
    [shops]
  );
  const bentoSecondaryShop = useMemo(
    () => shops.find((s) => s.slug === 'the-concrete-label') ?? shops[1],
    [shops]
  );
  const bentoThirdShop = useMemo(
    () => shops.find((s) => s.slug === 'binh-thanh-archive-depot') ?? shops[2],
    [shops]
  );
  const bentoSpotlightShop = useMemo(
    () => shops.find((s) => s.slug === 'thao-dien-second-edit') ?? shops[3],
    [shops]
  );

  const feedCheckins = useMemo(() => remoteCheckins.slice(0, 4), [remoteCheckins]);

  const shopBySlug = useMemo(() => new Map(shops.map((s) => [s.slug, s])), [shops]);

  return (
    <AppShell fullBleed headerTone="obsidian">
      {/* ========================================================================
          HERO — FULL-BLEED CINEMATIC BRUTALIST EDITORIAL MASTHEAD
          Monumental overlapping typography × widescreen Saigon campaign photo
      ======================================================================== */}
      <section className="relative bg-[#0A0A09] text-[#F4F1EA] overflow-hidden min-h-[calc(100svh-52px-60px)] lg:min-h-[calc(100vh-64px)] flex flex-col justify-between">
        {/* Full-bleed campaign photograph */}
        <div className="absolute inset-0">
          <img
            src={heroCinematicWide}
            alt="Two young Saigon creatives styled in vintage washed selvedge denim and boxy streetwear leaning on a concrete District 1 balcony at dusk"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-[66%_26%] lg:object-[72%_25%]"
          />
          {/* Dramatic directional scrim: deep obsidian left for monumental typography, clear right for subjects */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0A0A09]/92 via-[#0A0A09]/62 to-[#0A0A09]/18"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0A0A09] via-transparent to-[#0A0A09]/45"
          />
        </div>

        {/* Top Editorial Masthead Bar */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 lg:pb-4 border-b border-white/15 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em]">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 bg-[#E63B1E]" aria-hidden="true" />
              <span className="text-[#F4F1EA] font-semibold">ISSUE 02 / SAIGON STREET CULTURE</span>
            </div>
            <div className="flex items-center gap-4 text-white/65">
              <span className="hidden sm:inline">10.7769° N · 106.7009° E</span>
              <span className="text-[#F4F1EA] tabular-nums">
                {shops.length || 12} CURATED SPACES · 5 DISTRICTS
              </span>
            </div>
          </div>
        </div>

        {/* Center-Left Monumental Overlapping Typography + Editorial Statement */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 lg:px-8 py-5 lg:py-10 my-auto">
          <div className="max-w-4xl">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#E63B1E] font-semibold mb-2.5">
              INDEPENDENT FASHION ATLAS · HO CHI MINH CITY
            </p>

            <h1 className="font-display text-[clamp(2.85rem,8.4vw,7.4rem)] font-extrabold uppercase tracking-[-0.048em] leading-[0.84] text-[#F4F1EA]">
              <TextAnimate animation="blurInUp" by="word" once as="span" className="block">
                SAIGON
              </TextAnimate>
              <TextAnimate
                animation="blurInUp"
                by="word"
                delay={0.08}
                once
                as="span"
                className="block text-[#F4F1EA]"
              >
                STREET ARCHIVE
              </TextAnimate>
            </h1>

            <div className="mt-4 lg:mt-6 flex flex-col sm:flex-row sm:items-start gap-4 max-w-2xl">
              <span
                className="hidden sm:block w-10 h-[2px] bg-[#E63B1E] mt-2.5 shrink-0"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-base text-white/82 leading-relaxed">
                Map second-floor Chung Cư vintage rooms, local cut-and-sew studios, and honest VND
                thrift lofts across District 1, Thảo Điền, District 3, Phú Nhuận, and Bình Thạnh.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Architectural Command Bar — Search + Primary CTAs + District Index */}
        <div className="relative z-20 max-w-[1440px] w-full mx-auto px-4 lg:px-8 pb-4 lg:pb-8">
          <div className="border-t border-white/18 pt-4 lg:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-end">
            {/* Prominent Search Bar */}
            <div className="lg:col-span-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55 mb-1.5">
                00 / SEARCH SHOPS, STREETS, OR DISTRICTS (EN / VI)
              </p>
              <GlobalSearch variant="hero" tone="dark" />
            </div>

            {/* Primary Action Buttons (side-by-side 2-col on mobile so nothing clips!) */}
            <div className="lg:col-span-6 grid grid-cols-2 sm:flex sm:flex-wrap items-center lg:justify-end gap-2.5 sm:gap-3">
              <ShimmerButton
                type="button"
                onClick={() => navigate('/map')}
                background="#E63B1E"
                shimmerColor="#FFFFFF"
                borderRadius="2px"
                className="min-h-[48px] lg:min-h-[54px] w-full sm:w-auto px-3 sm:px-6 font-mono text-[11px] sm:text-xs uppercase tracking-[0.12em] font-semibold"
              >
                <span className="inline-flex items-center justify-center gap-1.5 sm:gap-2">
                  <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Explore Map</span>
                  <span className="hidden sm:inline">Explore Saigon Map</span>
                </span>
              </ShimmerButton>

              <Link
                to="/discover"
                className="min-h-[48px] lg:min-h-[54px] w-full sm:w-auto px-3 sm:px-6 rounded-sm border border-white/30 bg-[#0A0A09]/65 backdrop-blur-md text-[#F4F1EA] font-mono text-[11px] sm:text-xs uppercase tracking-[0.12em] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:border-white hover:bg-white hover:text-[#0A0A09] transition-colors"
              >
                <span>Discover Index</span>
                <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Quick District Jump Rail + Honest Illustrative Caption */}
          <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-x-4 overflow-x-auto no-scrollbar font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] whitespace-nowrap">
              <span className="text-white/45 shrink-0">DISTRICTS:</span>
              {HERO_DISTRICT_LINKS.map((d) => (
                <Link
                  key={d.href}
                  to={d.href}
                  className="text-white/80 hover:text-[#E63B1E] transition-colors shrink-0"
                >
                  {d.label}
                </Link>
              ))}
            </div>
            <span className="hidden md:inline font-mono text-[10px] uppercase tracking-[0.14em] text-white/45 shrink-0">
              ILLUSTRATIVE EDITORIAL CAMPAIGN · SAIGON
            </span>
          </div>
        </div>
      </section>

      {/* ========================================================================
          BRUTALIST ARCHITECTURAL CATEGORY MARQUEE
      ======================================================================== */}
      <section
        aria-label="Browse fashion categories"
        className="group/marquee bg-[#F4F1EA] border-y border-[#0A0A09] overflow-hidden"
      >
        <div className="flex w-max animate-localfit-marquee divide-x divide-[#D8D3C8]">
          {[...MARQUEE_CATEGORIES, ...MARQUEE_CATEGORIES].map((cat, idx) => (
            <Link
              key={`${cat.label}-${idx}`}
              to={cat.href}
              className="group/item flex items-center gap-4 px-6 sm:px-8 py-4 sm:py-5 hover:bg-[#0A0A09] hover:text-[#F4F1EA] transition-colors shrink-0"
            >
              <span className="font-mono text-[11px] font-semibold text-[#E63B1E]">
                {cat.index}
              </span>
              <span className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-[-0.02em] whitespace-nowrap">
                {cat.label}
              </span>
              <span className="hidden md:inline font-mono text-[10px] uppercase tracking-[0.1em] text-[#7A776F] group-hover/item:text-white/60 whitespace-nowrap">
                {cat.sublabel}
              </span>
              <ArrowUpRight
                className="h-4 w-4 text-[#7A776F] group-hover/item:text-[#E63B1E] transition-colors shrink-0"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* ========================================================================
          SECTION 01 — CURATED SPACES (Asymmetric Full-Bleed BentoGrid + MagicCard)
      ======================================================================== */}
      <section className="bg-[#F4F1EA] py-16 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <EditorialSectionHeader
            index="01"
            eyebrow="CURATED SPACES"
            title="Architectural Edit of Saigon"
            subtitle="From heritage 1970s apartment staircases on Tôn Thất Đạm to raw concrete ateliers and Binh Thanh surplus depots."
            actionHref="/discover"
            actionLabel="View All Spaces"
          />

          {loadingCatalog ? (
            <ShopGridSkeleton count={3} />
          ) : catalogError ? (
            <ErrorState message={catalogError} onRetry={reloadCatalog} />
          ) : (
            <BentoGrid className="grid-cols-1 lg:grid-cols-12 auto-rows-auto gap-5">
              {/* Dominant 7-column Full-Bleed Story Plate */}
              {bentoLeadShop && (
                <div className="lg:col-span-7 relative group overflow-hidden border border-[#0A0A09] bg-[#0A0A09] min-h-[420px] lg:min-h-[560px] flex flex-col justify-between">
                  <Link to={`/shop/${bentoLeadShop.slug}`} className="absolute inset-0">
                    <ResilientImage
                      src={(bentoLeadShop.photos.find((p) => p.isPrimary) ?? bentoLeadShop.photos[0])?.url}
                      alt={bentoLeadShop.name}
                      fallbackTitle={bentoLeadShop.name}
                      className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A0A09]/92 via-[#0A0A09]/30 to-[#0A0A09]/25"
                    />
                  </Link>

                  <div className="relative z-10 p-5 sm:p-7 flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F4F1EA]">
                    <span className="bg-[#E63B1E] text-white px-2.5 py-1 font-semibold">
                      FEATURED ARCHIVE · 01
                    </span>
                    <span className="bg-[#0A0A09]/75 backdrop-blur-sm border border-white/15 px-2.5 py-1">
                      {bentoLeadShop.district}
                    </span>
                  </div>

                  <div className="relative z-10 p-5 sm:p-7 lg:p-8 text-[#F4F1EA]">
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/70">
                      {bentoLeadShop.categoryName} ·{' '}
                      {formatVndRange(bentoLeadShop.priceMinVnd, bentoLeadShop.priceMaxVnd)}
                    </p>
                    <h3 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-[-0.035em] leading-[0.94]">
                      <Link
                        to={`/shop/${bentoLeadShop.slug}`}
                        className="hover:text-[#E63B1E] transition-colors"
                      >
                        {bentoLeadShop.name}
                      </Link>
                    </h3>
                    <p className="mt-3 text-sm text-white/78 max-w-xl leading-relaxed line-clamp-2">
                      {bentoLeadShop.tagline}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/75">
                        <MapPin className="h-3.5 w-3.5 text-[#E63B1E]" aria-hidden="true" />
                        {formatShortLocationCue(bentoLeadShop.address, bentoLeadShop.district)}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
                          Illustrative
                        </span>
                        <Link
                          to={`/shop/${bentoLeadShop.slug}`}
                          className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] font-semibold text-[#F4F1EA] hover:text-[#E63B1E] transition-colors"
                        >
                          <span>Enter Room</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Right 5-column Asymmetric Stack */}
              <div className="lg:col-span-5 grid grid-cols-1 gap-5">
                {bentoSecondaryShop && (
                  <Link
                    to={`/shop/${bentoSecondaryShop.slug}`}
                    className="group relative overflow-hidden border border-[#0A0A09] bg-[#0A0A09] min-h-[268px] flex flex-col justify-between p-5 sm:p-6 text-[#F4F1EA]"
                  >
                    <ResilientImage
                      src={
                        (
                          bentoSecondaryShop.photos.find((p) => p.isPrimary) ??
                          bentoSecondaryShop.photos[0]
                        )?.url
                      }
                      alt={bentoSecondaryShop.name}
                      fallbackTitle={bentoSecondaryShop.name}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A0A09]/92 via-[#0A0A09]/35 to-[#0A0A09]/20"
                    />
                    <div className="relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span className="bg-[#0A0A09]/80 border border-white/15 px-2 py-0.5">
                        02 / {bentoSecondaryShop.categoryName}
                      </span>
                      <span className="text-white/75">{bentoSecondaryShop.district}</span>
                    </div>
                    <div className="relative z-10">
                      <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.03em] leading-[0.98] group-hover:text-[#E63B1E] transition-colors">
                        {bentoSecondaryShop.name}
                      </h3>
                      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-xs text-white/75">
                        <span className="truncate">{bentoSecondaryShop.tagline}</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#E63B1E]" aria-hidden="true" />
                      </div>
                    </div>
                  </Link>
                )}

                {/* Bottom Pair: Binh Thanh Archive Photo + MagicCard Atelier Spotlight */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {bentoThirdShop && (
                    <Link
                      to={`/shop/${bentoThirdShop.slug}`}
                      className="group relative overflow-hidden border border-[#0A0A09] bg-[#0A0A09] min-h-[268px] flex flex-col justify-between p-5 text-[#F4F1EA]"
                    >
                      <ResilientImage
                        src={
                          (
                            bentoThirdShop.photos.find((p) => p.isPrimary) ??
                            bentoThirdShop.photos[0]
                          )?.url
                        }
                        alt={bentoThirdShop.name}
                        fallbackTitle={bentoThirdShop.name}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0A0A09]/92 via-[#0A0A09]/35 to-transparent"
                      />
                      <span className="relative z-10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E63B1E] font-semibold">
                        03 / {bentoThirdShop.district}
                      </span>
                      <div className="relative z-10">
                        <h3 className="font-display text-xl font-extrabold uppercase tracking-[-0.025em] leading-tight group-hover:text-[#E63B1E] transition-colors">
                          {bentoThirdShop.name}
                        </h3>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-white/75">
                          {formatVndRange(bentoThirdShop.priceMinVnd, bentoThirdShop.priceMaxVnd)}
                        </p>
                      </div>
                    </Link>
                  )}

                  {bentoSpotlightShop && (
                    <MagicCard
                      className="rounded-none border border-[#0A0A09] bg-white min-h-[268px]"
                      gradientColor="#F4F1EA"
                      gradientFrom="#E63B1E"
                      gradientTo="#0A0A09"
                      gradientOpacity={0.35}
                    >
                      <div className="p-5 h-full flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                            <span className="text-[#E63B1E] font-semibold">04 / SPOTLIGHT</span>
                            <span className="text-[#7A776F]">{bentoSpotlightShop.district}</span>
                          </div>
                          <h3 className="mt-3 font-display text-xl font-extrabold uppercase tracking-[-0.025em] text-[#0E0E0D] leading-tight">
                            {bentoSpotlightShop.name}
                          </h3>
                          <p className="mt-2 text-xs text-[#52504A] leading-relaxed line-clamp-3">
                            {bentoSpotlightShop.tagline}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-[#D8D3C8] flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] tabular-nums font-semibold text-[#0E0E0D]">
                            {formatVndRange(
                              bentoSpotlightShop.priceMinVnd,
                              bentoSpotlightShop.priceMaxVnd
                            )}
                          </span>
                          <Link
                            to={`/shop/${bentoSpotlightShop.slug}`}
                            className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.12em] font-semibold text-[#E63B1E] hover:underline"
                          >
                            <span>View</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </MagicCard>
                  )}
                </div>
              </div>
            </BentoGrid>
          )}
        </div>
      </section>

      {/* ========================================================================
          SECTION 02 — TRENDING NOW (Numbered Editorial Gallery)
      ======================================================================== */}
      <section className="bg-[#F4F1EA] border-t border-[#D8D3C8] py-16 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <EditorialSectionHeader
            index="02"
            eyebrow="MOST VISITED THIS WEEK"
            title="Trending in Saigon"
            subtitle="Ranked by live community check-ins, saved lookbooks, and weekend rack turnover."
            actionHref="/discover?sort=checkins"
            actionLabel="All Trending"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8">
            {trendingShops.map((shop, idx) => (
              <BlurFade key={shop.id} delay={idx * 0.08} inView>
                <ShopCard
                  shop={shop}
                  aspectRatio="4/5"
                  indexLabel={`0${idx + 1}`}
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================================
          SECTION 03 — HIDDEN GEMS (Full-Bleed Obsidian Lookbook)
      ======================================================================== */}
      <section className="bg-[#0A0A09] text-[#F4F1EA] py-16 lg:py-24 border-y border-white/12">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <EditorialSectionHeader
            index="03"
            eyebrow="OFF THE BOULEVARD"
            title="Alleyway & Stairwell Gems"
            subtitle="Walk-up vintage rooms, courtyard resale boutiques, and hidden racks you will not stumble into from the main road."
            actionHref="/map"
            actionLabel="Locate on Map"
            dark
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8">
            {hiddenGemShops.map((shop, idx) => (
              <BlurFade key={shop.id} delay={idx * 0.08} inView>
                <ShopCard
                  shop={shop}
                  variant="dark"
                  aspectRatio="4/5"
                  indexLabel={`HG·0${idx + 1}`}
                  onQuickView={(s) => setQuickViewShop(s)}
                />
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================================
          SECTION 04 — BUDGET HUNTER (Interactive VND Price Index)
      ======================================================================== */}
      <section className="bg-[#F4F1EA] py-16 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <EditorialSectionHeader
            index="04"
            eyebrow="TRANSPARENT VND RACKS"
            title="Budget Hunter Index"
            subtitle="Every Saigon shop listed with verified starting price bands—filter by what you want to spend today."
            actionHref={activeBudgetMeta.discoverHref}
            actionLabel={`Browse ${activeBudgetMeta.label}`}
          />

          {/* Sharp Brutalist Tier Selector */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8 pb-5 border-b border-[#D8D3C8]">
            <div
              role="tablist"
              aria-label="Filter Saigon shops by VND budget tier"
              className="grid grid-cols-3 sm:inline-flex border border-[#0A0A09] bg-white"
            >
              {BUDGET_TIERS.map((tier) => {
                const active = tier.key === selectedBudgetTier;
                return (
                  <button
                    key={tier.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedBudgetTier(tier.key)}
                    className={`min-h-[48px] px-4 sm:px-6 py-2.5 font-mono text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0A0A09] text-[#F4F1EA]'
                        : 'bg-white text-[#52504A] hover:bg-[#EAE6DC] hover:text-[#0E0E0D]'
                    }`}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>

            <p className="font-mono text-xs text-[#52504A]">{activeBudgetMeta.caption}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {budgetTierShops.map((shop, idx) => {
              const photo = shop.photos.find((p) => p.isPrimary) ?? shop.photos[0];
              const openStatus = computeHcmcOpenStatus(shop);
              return (
                <article
                  key={shop.id}
                  className="group border border-[#D8D3C8] bg-white hover:border-[#0A0A09] transition-colors flex flex-col"
                >
                  <Link
                    to={`/shop/${shop.slug}`}
                    className="relative aspect-[4/3] overflow-hidden bg-[#EAE6DC] block"
                  >
                    <ResilientImage
                      src={photo?.url}
                      alt={photo?.alt ?? shop.name}
                      fallbackTitle={shop.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <span className="absolute top-3 left-3 bg-[#E63B1E] text-white font-mono text-[11px] font-bold px-2.5 py-1 tabular-nums">
                      FROM {formatCompactStartVnd(shop.priceMinVnd)}
                    </span>
                    {photo?.isIllustrative ? (
                      <span className="absolute bottom-2.5 left-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 drop-shadow-xs">
                        Illustrative
                      </span>
                    ) : null}
                  </Link>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-[#52504A]">
                      <span>
                        0{idx + 1} · {shop.categoryName}
                      </span>
                      <span>{shop.district}</span>
                    </div>

                    <h3 className="mt-2 font-display text-xl font-extrabold tracking-[-0.025em] text-[#0E0E0D]">
                      <Link
                        to={`/shop/${shop.slug}`}
                        className="group-hover:text-[#E63B1E] transition-colors"
                      >
                        {shop.name}
                      </Link>
                    </h3>

                    <p className="mt-1.5 text-sm text-[#52504A] line-clamp-2 leading-relaxed">
                      {shop.tagline}
                    </p>

                    <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#EAE6DC] font-mono text-[11px]">
                      <span className="tabular-nums font-semibold text-[#0E0E0D]">
                        {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                      </span>
                      <span
                        className={
                          openStatus.isOpen ? 'text-[#166534] font-semibold' : 'text-[#7A776F]'
                        }
                      >
                        {openStatus.label}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================================
          SECTION 05 — CURATED COLLECTIONS & WALKABLE ROUTES
      ======================================================================== */}
      <section className="bg-[#EAE6DC] border-y border-[#D8D3C8] py-16 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8">
          <EditorialSectionHeader
            index="05"
            eyebrow="FIELD EDITS & ITINERARIES"
            title="Collections & Weekend Routes"
            subtitle="Thematic shop lists and walkable half-day Saigon routes ready to load straight onto the map."
            actionHref="/routes"
            actionLabel="All Routes"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Curated Collections */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#0A0A09]/20 font-mono text-[11px] uppercase tracking-[0.16em]">
                <span className="inline-flex items-center gap-2 font-semibold text-[#0E0E0D]">
                  <FolderOpen className="h-3.5 w-3.5 text-[#E63B1E]" aria-hidden="true" />
                  Curated Collections
                </span>
                <Link to="/collections" className="text-[#52504A] hover:text-[#E63B1E]">
                  View all →
                </Link>
              </div>

              <div className="space-y-3">
                {collections.slice(0, 3).map((col, idx) => (
                  <Link
                    key={col.id}
                    to={`/collection/${col.slug}`}
                    className="group block border border-[#D8D3C8] bg-white p-5 hover:border-[#0A0A09] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E63B1E] font-semibold">
                          EDIT 0{idx + 1} · {col.shopSlugs.length} SPACES
                        </p>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold tracking-[-0.02em] text-[#0E0E0D] group-hover:text-[#E63B1E] transition-colors">
                          {col.title}
                        </h3>
                        <p className="mt-1 text-sm text-[#52504A] line-clamp-2 leading-relaxed">
                          {col.description}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="h-5 w-5 text-[#7A776F] group-hover:text-[#E63B1E] shrink-0 mt-1 transition-colors"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Walkable Weekend Routes */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#0A0A09]/20 font-mono text-[11px] uppercase tracking-[0.16em]">
                <span className="inline-flex items-center gap-2 font-semibold text-[#0E0E0D]">
                  <RouteIcon className="h-3.5 w-3.5 text-[#E63B1E]" aria-hidden="true" />
                  Walkable Shopping Routes
                </span>
                <Link to="/routes" className="text-[#52504A] hover:text-[#E63B1E]">
                  View all →
                </Link>
              </div>

              <div className="space-y-3">
                {routes.slice(0, 3).map((route, idx) => (
                  <div
                    key={route.id}
                    className="border border-[#D8D3C8] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#0A0A09] transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#52504A]">
                        <span className="text-[#E63B1E] font-semibold">
                          ROUTE 0{idx + 1} · {route.district}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {route.estimatedMinutes} min
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-xl font-extrabold tracking-[-0.02em] text-[#0E0E0D]">
                        {route.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#52504A] line-clamp-2 leading-relaxed">
                        {route.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#EAE6DC] flex items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-[#52504A]">
                        {route.stopShopSlugs.length} curated stops
                      </span>
                      <Link
                        to={`/map?route=${encodeURIComponent(route.slug)}`}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] font-semibold text-[#0E0E0D] hover:text-[#E63B1E] transition-colors"
                      >
                        <span>Load Route on Map</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================
          SECTION 06 — COMMUNITY PULSE (AnimatedList) + ECOSYSTEM (AnimatedBeam)
      ======================================================================== */}
      <section className="relative bg-[#F4F1EA] py-16 lg:py-24 overflow-hidden">
        <AnimatedGridPattern
          numSquares={20}
          maxOpacity={0.07}
          duration={5}
          className="text-[#0A0A09] [mask-image:radial-gradient(600px_circle_at_center,white,transparent)]"
        />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left 7 cols: Live Community Check-ins via Magic UI AnimatedList */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="flex items-end justify-between gap-4 pb-5 mb-6 border-b border-[#D8D3C8]">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E63B1E] font-semibold">
                    06A / LIVE COMMUNITY PULSE
                  </p>
                  <h2 className="mt-2 font-display text-3xl lg:text-4xl font-extrabold uppercase tracking-[-0.035em] text-[#0E0E0D] leading-[0.96]">
                    Recent Saigon Check-ins
                  </h2>
                </div>
                <Link
                  to="/checkins"
                  className="font-mono text-[11px] uppercase tracking-[0.14em] font-semibold text-[#0E0E0D] hover:text-[#E63B1E] whitespace-nowrap"
                >
                  All Check-ins →
                </Link>
              </div>

              {feedCheckins.length > 0 ? (
                <AnimatedList delay={600} className="items-stretch gap-3">
                  {feedCheckins.map((item) => {
                    const linkedShop = shopBySlug.get(item.shopSlug);
                    const isLiked = likedCheckinIds.includes(item.id);
                    const displayLikes = item.likesCount + (isLiked ? 1 : 0);

                    return (
                      <article
                        key={item.id}
                        className="w-full border border-[#D8D3C8] bg-white p-4 sm:p-5 flex items-start justify-between gap-4 hover:border-[#0A0A09] transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#52504A]">
                            <span className="font-semibold text-[#0E0E0D]">{item.userName}</span>
                            <span aria-hidden="true">·</span>
                            <Link
                              to={`/shop/${item.shopSlug}`}
                              className="text-[#E63B1E] hover:underline font-semibold"
                            >
                              {linkedShop?.name ?? item.shopName}
                            </Link>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeDate(item.createdAt)}</span>
                          </div>
                          <p className="mt-2 text-sm text-[#0E0E0D] leading-relaxed">
                            {item.note}
                          </p>
                          <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7A776F]">
                            {item.district} · {item.method === 'gps' ? 'GPS CHECK-IN' : 'COMMUNITY NOTE'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            toggleLocalCheckinLike(item.id);
                            pushToast(
                              isLiked ? 'Removed check-in like' : `Liked ${item.userName}’s find`,
                              'neutral'
                            );
                          }}
                          aria-pressed={isLiked}
                          aria-label={`Like check-in by ${item.userName}`}
                          className={`min-h-[40px] px-3 rounded-sm border font-mono text-xs tabular-nums inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                            isLiked
                              ? 'border-[#E63B1E] bg-[#E63B1E] text-white'
                              : 'border-[#D8D3C8] bg-[#F4F1EA] text-[#0E0E0D] hover:border-[#0A0A09]'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{displayLikes}</span>
                        </button>
                      </article>
                    );
                  })}
                </AnimatedList>
              ) : null}
            </div>

            {/* Right 5 cols: Saigon Data Network (AnimatedBeam) */}
            <div className="lg:col-span-5">
              <LocalfitEcosystemDiagram />
            </div>
          </div>

          {/* Restrained Editorial Desktop Quick-Navigation Dock */}
          <div className="hidden lg:flex justify-center mt-14">
            <Dock
              iconSize={38}
              iconMagnification={52}
              iconDistance={110}
              className="mt-0 h-[56px] rounded-sm border-[#0A0A09] bg-[#0A0A09]/92 px-3 shadow-[0_14px_34px_-12px_rgba(10,10,9,0.4)]"
            >
              <DockIcon>
                <Link
                  to="/"
                  aria-label="Homepage"
                  title="Homepage"
                  className="flex h-full w-full items-center justify-center text-[#F4F1EA] hover:text-[#E63B1E]"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                </Link>
              </DockIcon>
              <DockIcon>
                <Link
                  to="/discover"
                  aria-label="Discover Index"
                  title="Discover Index"
                  className="flex h-full w-full items-center justify-center text-[#F4F1EA] hover:text-[#E63B1E]"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                </Link>
              </DockIcon>
              <DockIcon>
                <Link
                  to="/map"
                  aria-label="Saigon Map"
                  title="Saigon Map"
                  className="flex h-full w-full items-center justify-center text-[#E63B1E] hover:text-white"
                >
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                </Link>
              </DockIcon>
              <DockIcon>
                <Link
                  to="/checkins"
                  aria-label="Community Check-ins"
                  title="Community Check-ins"
                  className="flex h-full w-full items-center justify-center text-[#F4F1EA] hover:text-[#E63B1E]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                </Link>
              </DockIcon>
              <DockIcon>
                <Link
                  to="/contributors"
                  aria-label="Contributor Network"
                  title="Contributor Network"
                  className="flex h-full w-full items-center justify-center text-[#F4F1EA] hover:text-[#E63B1E]"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                </Link>
              </DockIcon>
            </Dock>
          </div>
        </div>
      </section>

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
