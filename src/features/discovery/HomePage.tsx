import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Flame,
  Footprints,
  Gem,
  Heart,
  Map as MapIcon,
  MapPin,
  Radio,
  Recycle,
  Route as RouteIcon,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
  Watch,
  Zap,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { GlobalSearch } from '../../components/layout/GlobalSearch';
import {
  AnimatedBeam,
  AnimatedGridPattern,
  AnimatedList,
  BentoGrid,
  BlurFade,
  MagicCard,
  RainbowButton,
  ShimmerButton,
  TextAnimate,
} from '../../components/magicui';
import { ShopCard } from '../../components/shops/ShopCard';
import { ShopPreviewPanel } from '../../components/shops/ShopPreviewPanel';
import {
  CategoryBadge,
  EmptyState,
  ErrorState,
  Modal,
  PriceBadge,
  ResilientImage,
  ShopGridSkeleton,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';
import { formatShortDate } from '../../lib/formatters';
import {
  selectHiddenGemShops,
  selectTrendingShops,
} from '../../lib/homepageEngine';
import { formatVndRange } from '../../lib/mapEngine';
import { api } from '../../services/api';
import type { Checkin, Collection, Shop, ShoppingRoute } from '../../types/domain';

const HERO_COLLAGE = {
  main: '/src/assets/images/dopamine_hero_saigon_y2k_1795972726178.jpg',
  sneakers: '/src/assets/images/dopamine_hero_sneaker_rack_1795972728696.jpg',
  drop: '/src/assets/images/dopamine_streetwear_drop_1795972730878.jpg',
} as const;

interface CategoryTile {
  id: string;
  label: string;
  caption: string;
  href: string;
  bg: string;
  textColor: string;
  badgeBg: string;
  badgeText: string;
  icon: React.ElementType;
  countLabel: string;
}

function ContributorBeamDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const shopperRef = useRef<HTMLDivElement>(null);
  const contributorRef = useRef<HTMLDivElement>(null);
  const shopsRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={containerRef}
      className="relative rounded-3xl bg-[#151322] border-2 border-[#D7FF38] p-5 sm:p-7 shadow-[6px_6px_0px_#D7FF38] overflow-hidden"
    >
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#20DFFF] mb-5">
        SAIGON COMMUNITY ECOSYSTEM · LIVE FLOW
      </p>

      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-center">
        <div
          ref={shopperRef}
          className="rounded-2xl bg-[#211D31] border-2 border-[#FF3D9A] p-3.5 text-center"
        >
          <span className="mx-auto h-10 w-10 rounded-xl bg-[#FF3D9A] text-white flex items-center justify-center">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 font-display text-sm font-extrabold text-white">Shoppers</p>
          <p className="text-[11px] text-white/70">Check-ins &amp; tips</p>
        </div>

        <div
          ref={contributorRef}
          className="rounded-2xl bg-[#211D31] border-2 border-[#D7FF38] p-3.5 text-center"
        >
          <span className="mx-auto h-10 w-10 rounded-xl bg-[#D7FF38] text-[#151322] flex items-center justify-center">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 font-display text-sm font-extrabold text-white">Contributors</p>
          <p className="text-[11px] text-white/70">Field verify</p>
        </div>

        <div
          ref={shopsRef}
          className="rounded-2xl bg-[#211D31] border-2 border-[#FF6B24] p-3.5 text-center"
        >
          <span className="mx-auto h-10 w-10 rounded-xl bg-[#FF6B24] text-white flex items-center justify-center">
            <Store className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 font-display text-sm font-extrabold text-white">Shops</p>
          <p className="text-[11px] text-white/70">Real VND &amp; hours</p>
        </div>

        <div
          ref={mapRef}
          className="rounded-2xl bg-[#211D31] border-2 border-[#20DFFF] p-3.5 text-center"
        >
          <span className="mx-auto h-10 w-10 rounded-xl bg-[#20DFFF] text-[#151322] flex items-center justify-center">
            <MapIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 font-display text-sm font-extrabold text-white">LOCALFIT Map</p>
          <p className="text-[11px] text-white/70">Live Saigon pins</p>
        </div>
      </div>

      <AnimatedBeam
        containerRef={containerRef}
        fromRef={shopperRef}
        toRef={contributorRef}
        pathColor="#FFFFFF"
        pathOpacity={0.22}
        pathWidth={2.5}
        gradientStartColor="#FF3D9A"
        gradientStopColor="#D7FF38"
        duration={3.2}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={contributorRef}
        toRef={shopsRef}
        pathColor="#FFFFFF"
        pathOpacity={0.22}
        pathWidth={2.5}
        gradientStartColor="#D7FF38"
        gradientStopColor="#FF6B24"
        duration={3.2}
        delay={0.6}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={shopsRef}
        toRef={mapRef}
        pathColor="#FFFFFF"
        pathOpacity={0.22}
        pathWidth={2.5}
        gradientStartColor="#FF6B24"
        gradientStopColor="#20DFFF"
        duration={3.2}
        delay={1.2}
      />
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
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
        if (checkinsRes.status === 'fulfilled') setCheckins(checkinsRes.value.checkins.slice(0, 4));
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

  const trendingShops = useMemo(() => selectTrendingShops(shops, 4), [shops]);
  const trendingSlugSet = useMemo(
    () => new Set(trendingShops.map((s) => s.slug)),
    [trendingShops]
  );
  const hiddenGemShops = useMemo(
    () => selectHiddenGemShops(shops, 3, trendingSlugSet),
    [shops, trendingSlugSet]
  );

  // Featured Bento shops (distinct showcase picks)
  const bentoMainShop = useMemo(
    () => shopBySlugMap.get('saigon-concrete-supply') ?? shops[0] ?? null,
    [shopBySlugMap, shops]
  );
  const bentoSecondShop = useMemo(
    () => shopBySlugMap.get('lau-ba-thrift-loft') ?? shops[1] ?? null,
    [shopBySlugMap, shops]
  );
  const bentoThirdShop = useMemo(
    () => shopBySlugMap.get('tinh-tram-studio') ?? shops[2] ?? null,
    [shopBySlugMap, shops]
  );
  const bentoFourthShop = useMemo(
    () => shopBySlugMap.get('khu-14-vintage-archive') ?? shops[3] ?? null,
    [shopBySlugMap, shops]
  );

  // Real Budget Hunter tiers (UNDER 100K / UNDER 200K / UNDER 500K)
  const budgetTiers = useMemo(() => {
    const under100k = shops.filter((s) => !s.priceUnknown && s.priceMinVnd <= 100_000);
    const under200k = shops.filter((s) => !s.priceUnknown && s.priceMinVnd <= 200_000);
    const under500k = shops.filter((s) => !s.priceUnknown && s.priceMinVnd <= 500_000);
    return [
      {
        id: 'under-100k',
        priceLabel: 'UNDER 100K',
        kicker: 'RAIDS & BALE DROPS',
        accent: '#FF3D9A',
        accentInk: '#FFFFFF',
        href: '/discover?price=under-100k&sort=price-asc',
        shops: under100k,
        leadShop: under100k[0] ?? shops[2],
        blurb: 'Upstairs Saigon thrift rooms with flat-rate graphic tees starting at 80k–95k VND.',
      },
      {
        id: 'under-200k',
        priceLabel: 'UNDER 200K',
        kicker: 'STUDENT FAVORITES',
        accent: '#792EFF',
        accentInk: '#FFFFFF',
        href: '/discover?price=under-200k&sort=price-asc',
        shops: under200k,
        leadShop: under200k[1] ?? under200k[0] ?? shops[6],
        blurb: 'Faded work shirts, retro sportswear, and washed denim verified across Phu Nhuan & D1.',
      },
      {
        id: 'under-500k',
        priceLabel: 'UNDER 500K',
        kicker: 'CURATED LOCAL & VINTAGE',
        accent: '#245BFF',
        accentInk: '#FFFFFF',
        href: '/discover?price=under-500k&sort=price-asc',
        shops: under500k,
        leadShop: under500k.find((s) => s.priceMinVnd >= 240_000) ?? under500k[0] ?? shops[0],
        blurb: 'Independent local brand boxy tees, selvedge denim rooms, and skate collectives.',
      },
    ];
  }, [shops]);

  // Section 02: 8 Uniquely Colored Dopamine Category Tiles
  const categoryTiles = useMemo<CategoryTile[]>(() => {
    const bySlug = new Map(categories.map((c) => [c.slug, c]));
    const y2kCount = shops.filter((s) => s.styleSlugs.includes('y2k')).length;
    const skateCount = shops.filter((s) => s.styleSlugs.includes('skate')).length;
    const accessoryCount = shops.filter((s) =>
      /(accessor|pack|boot|linen)/i.test(`${s.tagline} ${s.description}`)
    ).length;

    return [
      {
        id: 'cat-vintage',
        label: 'Vintage',
        caption: 'Selvedge denim & 90s workwear',
        href: '/discover?category=vintage',
        bg: '#FF6B24',
        textColor: '#151322',
        badgeBg: '#151322',
        badgeText: '#FFFFFF',
        icon: Flame,
        countLabel: `${bySlug.get('vintage')?.shopCount ?? 3} SPOTS`,
      },
      {
        id: 'cat-secondhand',
        label: 'Secondhand',
        caption: 'Curated consignment & archive',
        href: '/discover?category=secondhand',
        bg: '#20DFFF',
        textColor: '#151322',
        badgeBg: '#151322',
        badgeText: '#20DFFF',
        icon: Recycle,
        countLabel: `${bySlug.get('secondhand')?.shopCount ?? 2} SPOTS`,
      },
      {
        id: 'cat-thrift',
        label: 'Thrift',
        caption: 'Upstairs lofts & Saturday bales',
        href: '/discover?category=thrift',
        bg: '#D7FF38',
        textColor: '#151322',
        badgeBg: '#151322',
        badgeText: '#D7FF38',
        icon: Tag,
        countLabel: `${bySlug.get('thrift')?.shopCount ?? 2} SPOTS`,
      },
      {
        id: 'cat-streetwear',
        label: 'Streetwear',
        caption: 'Boxy heavy cotton & skate drops',
        href: '/discover?category=streetwear',
        bg: '#FF3D9A',
        textColor: '#FFFFFF',
        badgeBg: '#151322',
        badgeText: '#D7FF38',
        icon: Zap,
        countLabel: `${bySlug.get('streetwear')?.shopCount ?? 2} SPOTS`,
      },
      {
        id: 'cat-local-brand',
        label: 'Local Brand',
        caption: 'Saigon cut-and-sew flagships',
        href: '/discover?category=local-brand',
        bg: '#792EFF',
        textColor: '#FFFFFF',
        badgeBg: '#D7FF38',
        badgeText: '#151322',
        icon: Shirt,
        countLabel: `${bySlug.get('local-brand')?.shopCount ?? 2} SPOTS`,
      },
      {
        id: 'cat-sneakers',
        label: 'Sneakers',
        caption: 'Footwear walls & skate crews',
        href: '/discover?style=skate',
        bg: '#FFFFFF',
        textColor: '#151322',
        badgeBg: '#245BFF',
        badgeText: '#FFFFFF',
        icon: Footprints,
        countLabel: `${skateCount || 4} SPOTS`,
      },
      {
        id: 'cat-accessories',
        label: 'Accessories',
        caption: 'Boots, packs & curated accents',
        href: '/discover?q=boots',
        bg: '#B34DFF',
        textColor: '#FFFFFF',
        badgeBg: '#151322',
        badgeText: '#FFFFFF',
        icon: Watch,
        countLabel: `${accessoryCount || 3} SPOTS`,
      },
      {
        id: 'cat-y2k',
        label: 'Y2K',
        caption: '2000s graphics & baggy fits',
        href: '/discover?style=y2k',
        bg: '#151322',
        textColor: '#D7FF38',
        badgeBg: '#FF3D9A',
        badgeText: '#FFFFFF',
        icon: Sparkles,
        countLabel: `${y2kCount || 3} SPOTS`,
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
    <AppShell fullBleed>
      {/* =========================================================================
          SECTION 01 — DOPAMINE HERO (PURPLE_PINK Gradient + AnimatedGridPattern)
         ========================================================================= */}
      <section className="relative overflow-hidden bg-dopamine-purple-pink text-white min-h-[600px] lg:min-h-[680px] flex items-center border-b-4 border-[#151322]">
        <AnimatedGridPattern
          width={48}
          height={48}
          numSquares={28}
          maxOpacity={0.18}
          duration={4.2}
          className="fill-white/15 stroke-white/15 [mask-image:radial-gradient(900px_circle_at_center,white,transparent)]"
        />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Editorial Stack */}
            <div className="lg:col-span-7 flex flex-col">
              {/* Floating Editorial Micro-Labels */}
              <div className="flex flex-wrap items-center gap-2 mb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D7FF38] text-[#151322] border-2 border-[#151322] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-[0.12em] shadow-[2px_2px_0px_#151322]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  SAIGON STREET CULTURE
                </span>
                <span className="inline-flex items-center rounded-full bg-[#151322] text-[#20DFFF] border border-white/20 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em]">
                  LOCAL FINDS
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-white/15 backdrop-blur-sm text-white border border-white/30 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em]">
                  HIDDEN GEMS · STYLE MAP
                </span>
              </div>

              {/* Oversized Display Headline (Bricolage Grotesque + TextAnimate) */}
              <TextAnimate
                as="h1"
                by="word"
                animation="slideUp"
                once
                startOnView={false}
                className="font-display font-extrabold uppercase tracking-[-0.035em] leading-[0.94] text-white text-[clamp(2.625rem,11.2vw,4rem)] lg:text-[clamp(4rem,5.6vw,5.75rem)] drop-shadow-[0_4px_0_rgba(21,19,34,0.45)]"
              >
                YOUR CITY. YOUR STYLE. YOUR NEXT FIND.
              </TextAnimate>

              <p className="mt-5 text-base sm:text-lg text-white/95 font-medium max-w-xl leading-relaxed">
                Discover the independent fashion spots hiding around Saigon — from Chung Cu vintage
                rooms and Y2K thrift lofts to local cut-and-sew flagships with real VND pricing.
              </p>

              {/* Prominent Hero Search Box */}
              <div className="mt-7">
                <GlobalSearch
                  variant="hero"
                  placeholder="Find vintage, thrift, streetwear, sneakers..."
                />
              </div>

              {/* Primary Magic UI RainbowButton + Secondary ShimmerButton */}
              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <RainbowButton
                  size="lg"
                  onClick={() => navigate('/map')}
                  data-testid="hero-explore-saigon"
                >
                  <MapIcon className="h-4 w-4 text-[#D7FF38]" aria-hidden="true" />
                  EXPLORE SAIGON
                </RainbowButton>

                <ShimmerButton
                  background="#151322"
                  shimmerColor="#20DFFF"
                  borderRadius="12px"
                  onClick={() => navigate('/discover')}
                  data-testid="hero-discover-shops"
                  className="min-h-[52px] px-7 font-display font-extrabold uppercase tracking-[0.04em] border-2 border-white/30"
                >
                  <Compass className="h-4 w-4 text-[#D7FF38]" aria-hidden="true" />
                  DISCOVER SHOPS
                </ShimmerButton>
              </div>

              {/* Quick Saigon Directory Proof Row */}
              <div className="mt-8 pt-6 border-t border-white/25 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#D7FF38] tabular-nums leading-none">
                    {shops.length || 12}+
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/85">
                    MAPPED SPOTS
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#20DFFF] tabular-nums leading-none">
                    {areas.length || 5}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/85">
                    DISTRICTS
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums leading-none">
                    80K+
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white/85">
                    REAL VND RACKS
                  </p>
                </div>
              </div>
            </div>

            {/* Right Layered Fashion Editorial Photo Collage */}
            <div className="lg:col-span-5 relative">
              <BlurFade delay={0.05} inView={false}>
                <div className="relative grid grid-cols-12 gap-3 sm:gap-4 items-end">
                  {/* Main tall Saigon Y2K editorial portrait */}
                  <Link
                    to="/discover?style=y2k"
                    className="group col-span-7 relative rounded-3xl overflow-hidden border-2 border-[#151322] shadow-[6px_6px_0px_#151322] bg-[#151322] aspect-[3/4]"
                  >
                    <ResilientImage
                      src={HERO_COLLAGE.main}
                      alt="Saigon streetwear styling on a downtown balcony overlooking Ho Chi Minh City"
                      fallbackTitle="Saigon Street Style"
                      priority
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#151322]/90 via-[#151322]/35 to-transparent p-4">
                      <span className="inline-block rounded-full bg-[#D7FF38] text-[#151322] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase">
                        DISTRICT 1 EDIT
                      </span>
                      <p className="mt-1.5 font-display text-sm sm:text-base font-extrabold text-white leading-tight">
                        Balcony Vintage &amp; Y2K Cuts
                      </p>
                    </div>
                  </Link>

                  {/* Stacked right collage pair */}
                  <div className="col-span-5 flex flex-col gap-3 sm:gap-4">
                    <Link
                      to="/shop/saigon-concrete-supply"
                      className="group relative rounded-3xl overflow-hidden border-2 border-[#151322] shadow-[5px_5px_0px_#D7FF38] bg-[#151322] aspect-[4/3]"
                    >
                      <ResilientImage
                        src={HERO_COLLAGE.sneakers}
                        alt="Vibrant Saigon sneaker and streetwear racks"
                        fallbackTitle="Sneaker Wall"
                        priority
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#FF6B24] text-[#151322] border border-[#151322] px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase">
                        SNEAKERS
                      </span>
                    </Link>

                    <Link
                      to="/shop/d1-utility-lab"
                      className="group relative rounded-3xl overflow-hidden border-2 border-[#151322] shadow-[5px_5px_0px_#20DFFF] bg-[#151322] aspect-[4/5]"
                    >
                      <ResilientImage
                        src={HERO_COLLAGE.drop}
                        alt="Independent Saigon streetwear lookbook in bold lime and cobalt"
                        fallbackTitle="Local Brand Drop"
                        priority
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#151322]/90 to-transparent p-3">
                        <p className="font-mono text-[9px] font-bold uppercase text-[#20DFFF]">
                          LOCAL DROP
                        </p>
                        <p className="font-display text-xs font-extrabold text-white truncate">
                          Pasteur Utility Lab
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>
                <p className="mt-3 text-right font-mono text-[10px] text-white/75">
                  Illustrative Saigon fashion photography · Real mapped HCMC stores
                </p>
              </BlurFade>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02 — CATEGORY DISCOVERY (Electric Blue #245BFF)
         ========================================================================= */}
      <section
        aria-labelledby="section-vibe"
        className="bg-[#245BFF] text-white py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#D7FF38]">
                02 / CATEGORY DISCOVERY
              </p>
              <h2
                id="section-vibe"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-white"
              >
                WHAT&apos;S YOUR VIBE?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/85 max-w-xl">
                Jump straight into Saigon&apos;s vintage rooms, thrift bales, local labels, and
                sneaker spots.
              </p>
            </div>
            <Link
              to="/discover"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#C6F01E] transition-colors self-start sm:self-end shrink-0"
            >
              All Filters
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {categoryTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.id}
                  to={tile.href}
                  style={{ backgroundColor: tile.bg, color: tile.textColor }}
                  className="group rounded-2xl border-2 border-[#151322] shadow-[4px_4px_0px_#151322] hover:shadow-[6px_6px_0px_#151322] hover:-translate-y-1 transition-all duration-200 p-4 sm:p-5 flex flex-col justify-between min-h-[144px] sm:min-h-[164px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      style={{ backgroundColor: tile.badgeBg, color: tile.badgeText }}
                      className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:rotate-6"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      style={{ backgroundColor: tile.badgeBg, color: tile.badgeText }}
                      className="rounded-full px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-[0.06em] whitespace-nowrap"
                    >
                      {tile.countLabel}
                    </span>
                  </div>

                  <div className="mt-4">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-none">
                      {tile.label}
                    </h3>
                    <p className="mt-1.5 text-xs font-medium opacity-85 line-clamp-2">
                      {tile.caption}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03 — FEATURED BENTO DISCOVERY (Deep Black #151322 + BentoGrid + MagicCard)
         ========================================================================= */}
      <section
        aria-labelledby="section-bento"
        className="bg-[#151322] text-white py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FF3D9A]">
                03 / EDITORIAL BENTO SPOTLIGHT
              </p>
              <h2
                id="section-bento"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-white"
              >
                THE CITY&apos;S BEST FINDS.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/75 max-w-xl">
                Handpicked Saigon destinations mixing iconic sneaker walls, upstairs Y2K racks, and
                cut-and-sew flagships.
              </p>
            </div>
            <Link
              to="/shops"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#792EFF] text-white border-2 border-white/25 font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#621CE6] transition-colors self-start sm:self-end shrink-0"
            >
              Full Directory
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {loadingCatalog ? (
            <div className="mt-8">
              <ShopGridSkeleton count={3} />
            </div>
          ) : (
            <BentoGrid className="mt-8 grid-cols-1 lg:grid-cols-12 auto-rows-auto gap-5">
              {/* Primary 7-col Large Visual Feature Tile */}
              {bentoMainShop && (
                <Link
                  to={`/shop/${bentoMainShop.slug}`}
                  className="group relative lg:col-span-7 rounded-3xl overflow-hidden border-2 border-[#D7FF38] shadow-[0_14px_36px_rgba(121,46,255,0.28)] min-h-[360px] lg:min-h-[480px] flex flex-col justify-end bg-[#211D31]"
                >
                  <ResilientImage
                    src={bentoMainShop.photos[0]?.url}
                    alt={bentoMainShop.name}
                    fallbackTitle={bentoMainShop.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#151322] via-[#151322]/45 to-transparent" />
                  <div className="relative z-10 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryBadge
                        categorySlug={bentoMainShop.categorySlug}
                        label={bentoMainShop.categoryName}
                      />
                      <span className="rounded-full bg-[#D7FF38] text-[#151322] px-3 py-1 font-mono text-[10px] font-extrabold uppercase">
                        FEATURED PICK · {bentoMainShop.district}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                      {bentoMainShop.name}
                    </h3>
                    <p className="mt-2 text-sm sm:text-base text-white/85 max-w-lg line-clamp-2">
                      {bentoMainShop.tagline}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <PriceBadge tone="lime">
                        {formatVndRange(bentoMainShop.priceMinVnd, bentoMainShop.priceMaxVnd)}
                      </PriceBadge>
                      <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-[0.08em] text-[#D7FF38] group-hover:translate-x-1 transition-transform">
                        Inspect Shop
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {/* Right 5-col Asymmetric Stack */}
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
                {bentoSecondShop && (
                  <MagicCard
                    gradientFrom="#FF3D9A"
                    gradientTo="#D7FF38"
                    gradientColor="#F0ECFF"
                    className="rounded-3xl border-2 border-[#FF3D9A]"
                  >
                    <Link
                      to={`/shop/${bentoSecondShop.slug}`}
                      className="group grid grid-cols-12 h-full min-h-[210px] text-[#151322]"
                    >
                      <div className="col-span-5 relative overflow-hidden bg-[#211D31]">
                        <ResilientImage
                          src={bentoSecondShop.photos[0]?.url}
                          alt={bentoSecondShop.name}
                          fallbackTitle={bentoSecondShop.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="col-span-7 p-4 sm:p-5 flex flex-col justify-between">
                        <div>
                          <CategoryBadge
                            categorySlug={bentoSecondShop.categorySlug}
                            label={bentoSecondShop.categoryName}
                          />
                          <h3 className="mt-2 font-display text-lg sm:text-xl font-extrabold text-[#151322] leading-snug group-hover:text-[#792EFF] transition-colors">
                            {bentoSecondShop.name}
                          </h3>
                          <p className="mt-1 text-xs text-[#4A4461] line-clamp-2">
                            {bentoSecondShop.tagline}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <PriceBadge tone="tangerine">
                            {formatVndRange(bentoSecondShop.priceMinVnd, bentoSecondShop.priceMaxVnd)}
                          </PriceBadge>
                          <ArrowRight className="h-4 w-4 text-[#792EFF] shrink-0" aria-hidden="true" />
                        </div>
                      </div>
                    </Link>
                  </MagicCard>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {[bentoThirdShop, bentoFourthShop].filter(Boolean).map((shop, idx) => {
                    if (!shop) return null;
                    return (
                      <Link
                        key={shop.id}
                        to={`/shop/${shop.slug}`}
                        className={`group relative rounded-3xl overflow-hidden border-2 min-h-[220px] flex flex-col justify-end ${
                          idx === 0 ? 'border-[#20DFFF]' : 'border-[#FF6B24]'
                        }`}
                      >
                        <ResilientImage
                          src={shop.photos[0]?.url}
                          alt={shop.name}
                          fallbackTitle={shop.name}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#151322] via-[#151322]/40 to-transparent" />
                        <div className="relative z-10 p-4">
                          <CategoryBadge categorySlug={shop.categorySlug} label={shop.categoryName} />
                          <h3 className="mt-2 font-display text-base font-extrabold text-white leading-tight line-clamp-2">
                            {shop.name}
                          </h3>
                          <p className="mt-1 font-mono text-[10px] font-bold text-[#D7FF38]">
                            {shop.district}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </BentoGrid>
          )}

          {/* Quick Curated Collections Strip inside Deep Black band */}
          {collections.length > 0 && (
            <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#20DFFF]">
                CURATED LISTS:
              </span>
              <div className="flex flex-wrap gap-2">
                {collections.map((col, idx) => (
                  <Link
                    key={col.id}
                    to={`/collections?slug=${encodeURIComponent(col.slug)}`}
                    className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 ${
                      idx === 0
                        ? 'bg-[#FF6B24] text-[#151322]'
                        : idx === 1
                          ? 'bg-[#D7FF38] text-[#151322]'
                          : 'bg-[#792EFF] text-white'
                    }`}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    {col.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 04 — TRENDING SHOPS (Hot Pink #FF3D9A)
         ========================================================================= */}
      <section
        aria-labelledby="section-trending"
        className="bg-[#FF3D9A] text-white py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#151322] bg-[#D7FF38] inline-block px-3 py-1 rounded-full border border-[#151322]">
                04 / MOST SAVED &amp; CHECKED IN
              </p>
              <h2
                id="section-trending"
                className="mt-3 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-white"
              >
                TALK OF THE TOWN.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/90 max-w-xl">
                Saigon&apos;s highest-energy fashion stops right now — ranked by real community
                check-ins and saves.
              </p>
            </div>
            <Link
              to="/discover?sort=checkins"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151322] text-[#D7FF38] border-2 border-[#151322] shadow-[3px_3px_0px_#D7FF38] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#211D31] transition-colors self-start sm:self-end shrink-0"
            >
              View All Trending
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8">
            {loadingCatalog ? (
              <ShopGridSkeleton count={4} />
            ) : catalogError ? (
              <ErrorState message={catalogError} onRetry={reloadCatalog} />
            ) : trendingShops.length === 0 ? (
              <EmptyState
                title="No trending shops yet"
                description="Reload the Saigon catalog to inspect community favorites."
                actionLabel="Reload directory"
                onAction={() => void reloadCatalog()}
              />
            ) : (
              /* Horizontal scroll snap carousel on mobile, 4-col grid on wide desktop */
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-5 overflow-x-auto sm:overflow-visible pb-3 sm:pb-0 snap-x snap-mandatory no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                {trendingShops.map((shop) => (
                  <div
                    key={shop.id}
                    className="w-[82vw] max-w-[320px] sm:w-auto sm:max-w-none shrink-0 snap-start"
                  >
                    <ShopCard
                      shop={shop}
                      aspectRatio="4/5"
                      onQuickView={(s) => setQuickViewShop(s)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 05 — HIDDEN GEMS (PURPLE_BLUE Gradient)
         ========================================================================= */}
      <section
        aria-labelledby="section-hidden-gems"
        className="bg-dopamine-purple-blue text-white py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#20DFFF]">
                05 / ALLEYWAYS &amp; UPSTAIRS ROOMS
              </p>
              <h2
                id="section-hidden-gems"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-white"
              >
                NOT EVERYONE KNOWS THESE.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/85 max-w-xl">
                Quiet colonial courtyards, deep Binh Thanh archive depots, and District 3 alleyways
                worth hunting down.
              </p>
            </div>
            <Link
              to="/discover?sort=rating"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white text-[#151322] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#D7FF38] transition-colors self-start sm:self-end shrink-0"
            >
              Explore Hidden Gems
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {hiddenGemShops.map((shop, index) => {
              const isLead = index === 0;
              return (
                <article
                  key={shop.id}
                  className={`${
                    isLead ? 'lg:col-span-6' : 'lg:col-span-3'
                  } group rounded-3xl bg-[#151322] border-2 border-white/25 overflow-hidden shadow-[5px_5px_0px_#151322] flex flex-col`}
                >
                  <Link
                    to={`/shop/${shop.slug}`}
                    className={`relative block overflow-hidden bg-[#211D31] ${
                      isLead ? 'aspect-[16/10]' : 'aspect-[4/3]'
                    }`}
                  >
                    <ResilientImage
                      src={shop.photos[0]?.url}
                      alt={shop.name}
                      fallbackTitle={shop.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#20DFFF] text-[#151322] border border-[#151322] px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase">
                      <Gem className="h-3 w-3" aria-hidden="true" />
                      {shop.district}
                    </span>
                  </Link>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <CategoryBadge categorySlug={shop.categorySlug} label={shop.categoryName} />
                      <span className="font-mono text-xs font-bold text-[#D7FF38] tabular-nums">
                        {formatVndRange(shop.priceMinVnd, shop.priceMaxVnd)}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-xl font-extrabold text-white leading-snug">
                      <Link
                        to={`/shop/${shop.slug}`}
                        className="hover:text-[#D7FF38] transition-colors"
                      >
                        {shop.name}
                      </Link>
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-white/75 line-clamp-3 leading-relaxed">
                      {shop.description}
                    </p>
                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-white/15">
                      <span className="text-[11px] font-mono text-white/65 truncate">
                        {shop.address}
                      </span>
                      <Link
                        to={`/shop/${shop.slug}`}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#D7FF38] text-[#151322] font-display text-xs font-extrabold uppercase inline-flex items-center gap-1 shrink-0 hover:bg-[#C6F01E]"
                      >
                        Explore
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 06 — BUDGET HUNTER (Acid Lime #D7FF38 + Deep Black #151322 ink)
         ========================================================================= */}
      <section
        aria-labelledby="section-budget"
        className="bg-[#D7FF38] text-[#151322] py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-[#792EFF]">
                06 / TRANSPARENT VND PRICING
              </p>
              <h2
                id="section-budget"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-[#151322]"
              >
                LOOK GOOD. SPEND SMART.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#151322]/80 max-w-xl font-medium">
                Field-checked rack pricing across Ho Chi Minh City — pick your budget ceiling and
                dive straight into matching stores.
              </p>
            </div>
            <Link
              to="/discover?price=under-200k&sort=price-asc"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151322] text-white font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#792EFF] transition-colors self-start sm:self-end shrink-0"
            >
              Sort Lowest VND
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {budgetTiers.map((tier) => (
              <div
                key={tier.id}
                className="rounded-3xl bg-white border-2 border-[#151322] shadow-[5px_5px_0px_#151322] overflow-hidden flex flex-col"
              >
                <div
                  style={{ backgroundColor: tier.accent, color: tier.accentInk }}
                  className="p-5 sm:p-6 border-b-2 border-[#151322]"
                >
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.14em] opacity-90">
                    {tier.kicker}
                  </p>
                  <h3 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums leading-none">
                    {tier.priceLabel}
                  </h3>
                  <p className="mt-2 font-mono text-xs font-bold opacity-95 tabular-nums">
                    {tier.shops.length} verified Saigon {tier.shops.length === 1 ? 'spot' : 'spots'}
                  </p>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-sm text-[#4A4461] leading-relaxed">{tier.blurb}</p>

                  {tier.leadShop && (
                    <Link
                      to={`/shop/${tier.leadShop.slug}`}
                      className="group flex items-center gap-3 p-2.5 rounded-2xl bg-[#F8F7FF] border border-[#DDD6F6] hover:border-[#792EFF] transition-colors"
                    >
                      <div className="h-14 w-14 rounded-xl overflow-hidden shrink-0 bg-[#F0ECFF]">
                        <ResilientImage
                          src={tier.leadShop.photos[0]?.url}
                          alt={tier.leadShop.name}
                          fallbackTitle={tier.leadShop.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-sm font-extrabold text-[#151322] truncate group-hover:text-[#792EFF]">
                          {tier.leadShop.name}
                        </p>
                        <p className="font-mono text-[11px] font-bold text-[#FF6B24] tabular-nums">
                          {formatVndRange(tier.leadShop.priceMinVnd, tier.leadShop.priceMaxVnd)}
                        </p>
                      </div>
                    </Link>
                  )}

                  <Link
                    to={tier.href}
                    className="min-h-[44px] w-full rounded-xl bg-[#151322] text-[#D7FF38] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-2 hover:bg-[#792EFF] hover:text-white transition-colors"
                  >
                    Discover {tier.priceLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 07 — WEEKEND FASHION ROUTES (Tangerine #FF6B24)
         ========================================================================= */}
      <section
        aria-labelledby="section-routes"
        className="bg-[#FF6B24] text-[#151322] py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-white bg-[#151322] inline-block px-3 py-1 rounded-full">
                07 / WALKABLE SHOPPING LOOPS
              </p>
              <h2
                id="section-routes"
                className="mt-3 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-[#151322]"
              >
                YOUR NEXT WEEKEND PLAN.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#151322]/85 max-w-xl font-medium">
                Multi-stop Saigon routes pairing heritage apartment blocks, local brand studios, and
                hidden thrift floors.
              </p>
            </div>
            <Link
              to="/routes"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white text-[#151322] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#D7FF38] transition-colors self-start sm:self-end shrink-0"
            >
              All Routes
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8">
            {loadingEditorial ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <SkeletonBlock className="h-72" />
                <SkeletonBlock className="h-72" />
                <SkeletonBlock className="h-72" />
              </div>
            ) : routes.length === 0 ? (
              <EmptyState
                title="No weekend routes published"
                description="Open the interactive map to craft your own Ho Chi Minh City shopping loop."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {routes.map((route) => {
                  const stops = route.stopShopSlugs
                    .map((slug) => shopBySlugMap.get(slug))
                    .filter((s): s is Shop => Boolean(s));
                  const coverUrl = stops[0]?.photos[0]?.url;

                  return (
                    <article
                      key={route.id}
                      className="rounded-3xl bg-white border-2 border-[#151322] shadow-[5px_5px_0px_#151322] overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[16/9] bg-[#F0ECFF] overflow-hidden">
                        <ResilientImage
                          src={coverUrl}
                          alt={`${route.title} in ${route.district}`}
                          fallbackTitle={route.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="rounded-full bg-[#151322] text-[#D7FF38] px-3 py-1 font-mono text-[10px] font-bold uppercase">
                            {route.district}
                          </span>
                          <span className="rounded-full bg-white text-[#151322] border border-[#151322] px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums">
                            {route.stopShopSlugs.length} STOPS · ~{route.estimatedMinutes}m
                          </span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <h3 className="font-display text-xl font-extrabold text-[#151322] leading-snug">
                          {route.title}
                        </h3>
                        <p className="mt-1.5 text-xs sm:text-sm text-[#4A4461] line-clamp-2 leading-relaxed">
                          {route.description}
                        </p>

                        {/* Connected Stop Nodes */}
                        <ol className="mt-4 space-y-2 border-l-2 border-dashed border-[#792EFF] pl-3.5">
                          {stops.slice(0, 3).map((stop, idx) => (
                            <li
                              key={stop.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-bold text-[#151322] truncate">
                                <span className="font-mono text-[#792EFF] mr-1.5">0{idx + 1}</span>
                                {stop.name}
                              </span>
                              <span className="font-mono text-[10px] text-[#6E6787] shrink-0">
                                {stop.categoryName}
                              </span>
                            </li>
                          ))}
                        </ol>

                        <div className="mt-auto pt-5 flex items-center justify-between gap-2">
                          <Link
                            to={`/map?route=${encodeURIComponent(route.slug)}`}
                            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#792EFF] text-white border-2 border-[#151322] shadow-[2px_2px_0px_#151322] font-display text-xs font-extrabold uppercase tracking-[0.05em] inline-flex items-center justify-center gap-1.5 hover:bg-[#621CE6] transition-colors"
                          >
                            <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            Open Route
                          </Link>
                          <Link
                            to="/routes"
                            className="min-h-[44px] px-3.5 rounded-xl border-2 border-[#151322] bg-[#F8F7FF] text-xs font-bold text-[#151322] inline-flex items-center hover:bg-[#D7FF38] transition-colors"
                          >
                            Details
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 08 — COMMUNITY CHECK-INS (Cyber Cyan #20DFFF + AnimatedList)
         ========================================================================= */}
      <section
        aria-labelledby="section-checkins"
        className="bg-[#20DFFF] text-[#151322] py-14 lg:py-20 border-b-4 border-[#151322]"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Intro & Live Feed Context */}
            <div className="lg:col-span-5">
              <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-white bg-[#151322] inline-flex items-center gap-1.5 px-3 py-1 rounded-full">
                <Radio className="h-3.5 w-3.5 text-[#D7FF38]" aria-hidden="true" />
                08 / LIVE FROM SAIGON RACKS
              </p>
              <h2
                id="section-checkins"
                className="mt-3 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-[#151322]"
              >
                SEEN IN THE STREETS.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#151322]/85 leading-relaxed font-medium">
                Real restock notes, fitting room tips, and stairwell directions logged by Ho Chi
                Minh City shoppers — clearly labeled between GPS check-ins and community notes.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/checkins"
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#151322] text-[#D7FF38] border-2 border-[#151322] shadow-[4px_4px_0px_#FF3D9A] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#792EFF] hover:text-white transition-colors"
                >
                  Open Check-in Feed
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right Magic UI AnimatedList Feed */}
            <div className="lg:col-span-7">
              {loadingEditorial ? (
                <div className="space-y-3">
                  <SkeletonBlock className="h-28" />
                  <SkeletonBlock className="h-28" />
                  <SkeletonBlock className="h-28" />
                </div>
              ) : checkins.length === 0 ? (
                <EmptyState
                  title="No recent check-ins yet"
                  description="Open any shop profile to post a rack update or entrance tip."
                />
              ) : (
                <AnimatedList delay={450} className="w-full gap-3.5">
                  {checkins.map((chk) => {
                    const isLiked = likedCheckinSet.has(chk.id);
                    const initials = chk.userName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <article
                        key={chk.id}
                        className="w-full rounded-2xl bg-white border-2 border-[#151322] shadow-[4px_4px_0px_#151322] p-4 flex flex-col sm:flex-row gap-4"
                      >
                        <Link
                          to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                          className="sm:w-32 sm:h-28 aspect-[16/9] sm:aspect-auto rounded-xl overflow-hidden bg-[#F0ECFF] border border-[#151322]/15 shrink-0 block"
                        >
                          <ResilientImage
                            src={chk.photoUrl}
                            alt={`Check-in at ${chk.shopName} by ${chk.userName}`}
                            fallbackTitle={chk.shopName}
                            className="w-full h-full object-cover"
                          />
                        </Link>

                        <div className="flex-1 min-w-0 flex flex-col">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="h-7 w-7 rounded-full bg-[#792EFF] text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0">
                                {initials}
                              </span>
                              <span className="font-display text-sm font-extrabold text-[#151322] truncate">
                                {chk.userName}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                                  chk.method === 'gps'
                                    ? 'bg-[#D7FF38] text-[#151322] border border-[#151322]'
                                    : 'bg-[#F0ECFF] text-[#792EFF]'
                                }`}
                              >
                                {chk.method === 'gps' ? 'GPS' : 'Community'}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#6E6787]">
                              {formatShortDate(chk.createdAt)}
                            </span>
                          </div>

                          <Link
                            to={`/shop/${chk.shopSlug}`}
                            className="mt-1.5 inline-flex items-center gap-1 font-display text-sm font-extrabold text-[#245BFF] hover:text-[#FF3D9A] transition-colors"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{chk.shopName}</span>
                          </Link>

                          <p className="mt-1 text-xs sm:text-sm text-[#4A4461] line-clamp-2 leading-relaxed">
                            {chk.note}
                          </p>

                          <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                            <Link
                              to={`/checkins?post=${encodeURIComponent(chk.id)}`}
                              className="text-xs font-bold text-[#151322] hover:text-[#792EFF] underline underline-offset-4"
                            >
                              View full note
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
                              className={`min-h-[36px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors border ${
                                isLiked
                                  ? 'bg-[#FF3D9A] text-white border-[#151322]'
                                  : 'bg-[#F8F7FF] text-[#151322] border-[#DDD6F6] hover:border-[#FF3D9A]'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${isLiked ? 'fill-white' : ''}`}
                                aria-hidden="true"
                              />
                              <span className="font-mono tabular-nums">{chk.likesCount}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </AnimatedList>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 09 — CONTRIBUTOR CTA (Electric Purple #792EFF + AnimatedBeam)
         ========================================================================= */}
      <section
        aria-labelledby="section-contributor"
        className="bg-[#792EFF] text-white py-14 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <p className="font-mono text-xs font-extrabold uppercase tracking-[0.14em] text-[#D7FF38]">
                09 / SAIGON FIELD SCOUT NETWORK
              </p>
              <h2
                id="section-contributor"
                className="mt-2 font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold uppercase tracking-[-0.03em] leading-[1.02] text-white"
              >
                KNOW A SPOT? PUT IT ON THE MAP.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
                Help map Saigon&apos;s hidden stairwell thrift rooms, verify weekend opening hours,
                and log transparent VND price ranges. Earn separate Community Points and paid DEMO
                campaign rewards on approved field audits.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/contributors"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] shadow-[4px_4px_0px_#151322] font-display text-sm font-extrabold uppercase tracking-[0.04em] inline-flex items-center gap-2 hover:bg-[#C6F01E] transition-colors"
                >
                  Become a Contributor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/submit-shop"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#151322] text-white border-2 border-white/30 font-display text-sm font-extrabold uppercase tracking-[0.04em] inline-flex items-center gap-2 hover:bg-[#FF3D9A] hover:border-[#151322] transition-colors"
                >
                  Submit a Shop
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <ContributorBeamDiagram />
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
