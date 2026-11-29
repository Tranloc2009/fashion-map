import React, { useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { MotionConfig } from "motion/react"
import {
  ArrowRight,
  Bookmark,
  Camera,
  CheckCircle2,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Monitor,
  Navigation,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Users,
} from "lucide-react"

import { AppShell } from "@/src/components/layout/AppShell"
import {
  AnimatedBeam,
  AnimatedGridPattern,
  AnimatedList,
  BentoCard,
  BentoGrid,
  BlurFade,
  Dock,
  DockIcon,
  MagicCard,
  RainbowButton,
  ShimmerButton,
  TextAnimate,
} from "@/src/components/magicui"
import {
  MAGIC_UI_COMPONENTS,
  PRO_REFERENCE_INSPIRATION,
  type MagicUiComponentMeta,
} from "@/src/lib/magicUiShowcase"

import heroStreetwearImg from "@/src/assets/images/hero_saigon_streetwear_1795928914171.jpg"
import vintageArchiveImg from "@/src/assets/images/shop_vintage_archive_1795928914397.jpg"
import thriftAlleyImg from "@/src/assets/images/shop_thrift_alley_1795928915437.jpg"
import localBrandStudioImg from "@/src/assets/images/shop_local_brand_studio_1795928916221.jpg"
import avantGardeAtelierImg from "@/src/assets/images/shop_avant_garde_atelier_1795928916504.jpg"

type PreviewFrameMode = "desktop" | "mobile"
type TextAnimationPreset = "blurInUp" | "fadeIn" | "slideUp" | "blurIn"
type MagicCardDemoMode = "gradient" | "orb"

interface CheckinItem {
  id: string
  handle: string
  shop: string
  district: string
  note: string
  timeAgo: string
  verified: boolean
}

const INITIAL_CHECKINS: CheckinItem[] = [
  {
    id: "chk-1",
    handle: "@minh.archive",
    shop: "Khu 14 Vintage Archive",
    district: "District 1 · Ton That Dam",
    note: "Fresh rack of 90s Japanese selvedge denim & workwear jackets just landed on Floor 2.",
    timeAgo: "4m ago",
    verified: true,
  },
  {
    id: "chk-2",
    handle: "@linh.saigon",
    shop: "Lau Ba Thrift Loft",
    district: "District 3 · Nguyen Dinh Chieu",
    note: "Curated utility trousers under 450k VND — cash & VietQR accepted at counter.",
    timeAgo: "19m ago",
    verified: true,
  },
  {
    id: "chk-3",
    handle: "@khoa.cuts",
    shop: "Tinh Tram Studio",
    district: "Binh Thanh · Phan Van Han",
    note: "Tried the boxy heavyweight cotton tee drop — clean shoulder seam, true to size.",
    timeAgo: "42m ago",
    verified: true,
  },
  {
    id: "chk-4",
    handle: "@vy.editorial",
    shop: "Monolith Atelier",
    district: "Thao Dien · Xuan Thuy",
    note: "Weekend capsule archive open until 21:00. Courtyard lighting is sharp for lookbooks.",
    timeAgo: "1h ago",
    verified: false,
  },
]

const EXTRA_CHECKIN_POOL: Omit<CheckinItem, "id">[] = [
  {
    handle: "@nam.scout",
    shop: "Saigon Concrete Supply",
    district: "District 1 · Ly Tu Trong",
    note: "Field audit verified: new entrance signage installed inside the courtyard stairwell.",
    timeAgo: "Just now",
    verified: true,
  },
  {
    handle: "@an.threads",
    shop: "Tiem Do Cu Hem 42",
    district: "Phu Nhuan · Huynh Van Banh",
    note: "Deadstock military field shirts restocked — sizes M through XL available.",
    timeAgo: "Just now",
    verified: true,
  },
]

const FEATURED_SHOPS = [
  {
    name: "Khu 14 Vintage Archive",
    district: "District 1",
    category: "Vintage Archive",
    priceRange: "350k – 1.8M VND",
    image: vintageArchiveImg,
    note: "Apartment block heritage denim, Japanese Americana & deadstock outerwear.",
  },
  {
    name: "Tinh Tram Studio",
    district: "Binh Thanh",
    category: "Local Brand",
    priceRange: "480k – 2.2M VND",
    image: localBrandStudioImg,
    note: "Architectural shirting and small-batch garments cut in Ho Chi Minh City.",
  },
  {
    name: "Monolith Atelier",
    district: "Thao Dien",
    category: "Avant-Garde",
    priceRange: "900k – 4.5M VND",
    image: avantGardeAtelierImg,
    note: "Monochrome tailoring, experimental drape and gallery-style showroom.",
  },
]

const LOOKBOOK_GALLERY = [
  {
    title: "Ton That Dam Heritage Block",
    subtitle: "District 1 · Vintage & Archive",
    image: vintageArchiveImg,
  },
  {
    title: "Hem Streetwear Courtyards",
    subtitle: "District 3 · Independent Drops",
    image: heroStreetwearImg,
  },
  {
    title: "Alleyway Thrift Curators",
    subtitle: "Phu Nhuan · Secondhand Finds",
    image: thriftAlleyImg,
  },
  {
    title: "Local Pattern Studios",
    subtitle: "Thao Dien · Saigon Labels",
    image: localBrandStudioImg,
  },
]

function UsageBadge({ tier }: { tier: MagicUiComponentMeta["usageTier"] }) {
  const styles: Record<MagicUiComponentMeta["usageTier"], string> = {
    "Core Editorial": "border-[#111111] bg-[#111111] text-[#F7F7F5]",
    "Selective Enhancement": "border-[#C83E2B]/40 bg-[#C83E2B]/10 text-[#A83020]",
    "Optional Desktop Only": "border-[#1D4ED8]/30 bg-[#1D4ED8]/10 text-[#1D4ED8]",
    "Showcase Only (Avoid Overuse)": "border-[#D8D8D1] bg-[#EFEFEB] text-[#575752]",
  }

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${styles[tier]}`}
    >
      {tier}
    </span>
  )
}

function ComponentShowcaseFrame({
  meta,
  previewFrame,
  controls,
  children,
}: {
  meta: MagicUiComponentMeta
  previewFrame: PreviewFrameMode
  controls?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section
      id={`component-${meta.slug}`}
      data-component-slug={meta.slug}
      className="scroll-mt-24 rounded-xl border border-[#E3E3DD] bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="border-b border-[#E3E3DD] bg-[#F7F7F5]/70 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#C83E2B]">
                {meta.index}
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                {meta.name}
              </h2>
              <UsageBadge tier={meta.usageTier} />
            </div>
            <p className="text-sm text-[#575752] max-w-2xl leading-relaxed">
              {meta.localfitUseCase}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center rounded border border-[#E3E3DD] bg-white px-2.5 py-1 font-mono text-[11px] text-[#111111]">
              {meta.registry}
            </span>
            <a
              href={meta.docsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#D8D8D1] bg-white px-2.5 py-1 font-mono text-[11px] text-[#111111] hover:bg-[#EFEFEB] transition-colors"
            >
              Docs
              <ExternalLink className="size-3" />
            </a>
          </div>
        </div>

        {controls ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E3E3DD] pt-3">
            {controls}
          </div>
        ) : null}
      </div>

      {/* Live Preview Stage */}
      <div className="bg-[#F7F7F5] px-3 py-5 sm:px-6 sm:py-6">
        <div
          className={
            previewFrame === "mobile"
              ? "mx-auto w-full max-w-[390px] rounded-2xl border-2 border-[#111111]/15 bg-[#F7F7F5] p-3 shadow-sm"
              : "w-full"
          }
        >
          {previewFrame === "mobile" ? (
            <div className="mb-3 flex items-center justify-between border-b border-[#E3E3DD] pb-2 font-mono text-[10px] uppercase tracking-wider text-[#787872]">
              <span>Mobile Frame · 390px</span>
              <span>Saigon Viewport</span>
            </div>
          ) : null}
          {children}
        </div>
      </div>

      {/* Technical Specification Footer */}
      <div className="grid grid-cols-1 gap-4 border-t border-[#E3E3DD] bg-white px-4 py-4 sm:px-6 md:grid-cols-2 lg:grid-cols-4 text-xs">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#787872]">
            Source File Path
          </p>
          <p className="font-mono text-[11px] text-[#111111] break-words">{meta.sourcePath}</p>
          <p className="text-[#575752]">License: {meta.license}</p>
        </div>

        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#787872]">
            Dependencies
          </p>
          <p className="text-[#111111]">
            <span className="font-medium">Added:</span>{" "}
            {meta.dependenciesAdded.length > 0
              ? meta.dependenciesAdded.join(", ")
              : "None"}
          </p>
          <p className="text-[#575752]">
            <span className="font-medium text-[#111111]">Reused:</span>{" "}
            {meta.dependenciesReused.join(", ")}
          </p>
        </div>

        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#787872]">
            Reduced Motion
          </p>
          <p className="text-[#575752] leading-relaxed">
            {meta.reducedMotionBehavior}
          </p>
        </div>

        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#787872]">
            Loading Behavior
          </p>
          <p className="text-[#575752] leading-relaxed">
            {meta.loadingBehavior}
          </p>
        </div>
      </div>
    </section>
  )
}

function LocalfitEcosystemBeam({
  reverse,
  duration,
}: {
  reverse: boolean
  duration: number
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const shoppersRef = useRef<HTMLDivElement>(null)
  const scoutsRef = useRef<HTMLDivElement>(null)
  const ownersRef = useRef<HTMLDivElement>(null)
  const coreRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const verifiedRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={containerRef}
      className="relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-xl border border-[#E3E3DD] bg-white px-3 py-7 sm:px-8 sm:py-10"
    >
      {/* Left column: Sources */}
      <div className="relative z-10 flex flex-col gap-5 sm:gap-7">
        <div className="flex flex-col items-center gap-1.5">
          <div
            ref={shoppersRef}
            className="flex size-11 sm:size-12 items-center justify-center rounded-xl border border-[#E3E3DD] bg-[#F7F7F5] text-[#111111] shadow-xs"
          >
            <Users className="size-4 sm:size-5" />
          </div>
          <span className="font-mono text-[10px] text-[#575752] text-center">
            Shoppers
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div
            ref={scoutsRef}
            className="flex size-11 sm:size-12 items-center justify-center rounded-xl border border-[#E3E3DD] bg-[#F7F7F5] text-[#111111] shadow-xs"
          >
            <Camera className="size-4 sm:size-5" />
          </div>
          <span className="font-mono text-[10px] text-[#575752] text-center">
            Scouts
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div
            ref={ownersRef}
            className="flex size-11 sm:size-12 items-center justify-center rounded-xl border border-[#E3E3DD] bg-[#F7F7F5] text-[#111111] shadow-xs"
          >
            <Store className="size-4 sm:size-5" />
          </div>
          <span className="font-mono text-[10px] text-[#575752] text-center">
            Shops
          </span>
        </div>
      </div>

      {/* Center hub */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        <div
          ref={coreRef}
          className="flex size-14 sm:size-16 items-center justify-center rounded-2xl border-2 border-[#111111] bg-[#111111] text-[#F7F7F5] shadow-md"
        >
          <span className="font-display text-xs sm:text-sm font-bold tracking-tight">
            LF
          </span>
        </div>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#111111]">
          LOCALFIT Core
        </span>
      </div>

      {/* Right column: Destinations */}
      <div className="relative z-10 flex flex-col gap-10 sm:gap-12">
        <div className="flex flex-col items-center gap-1.5">
          <div
            ref={mapRef}
            className="flex size-11 sm:size-12 items-center justify-center rounded-xl border border-[#C83E2B]/35 bg-[#FDF2F0] text-[#C83E2B] shadow-xs"
          >
            <MapPin className="size-4 sm:size-5" />
          </div>
          <span className="font-mono text-[10px] text-[#575752] text-center bg-white/90 px-1 rounded">
            Map Discovery
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div
            ref={verifiedRef}
            className="flex size-11 sm:size-12 items-center justify-center rounded-xl border border-[#111111]/20 bg-[#F7F7F5] text-[#111111] shadow-xs"
          >
            <ShieldCheck className="size-4 sm:size-5" />
          </div>
          <span className="font-mono text-[10px] text-[#575752] text-center bg-white/90 px-1 rounded">
            Verified Index
          </span>
        </div>
      </div>

      <AnimatedBeam
        containerRef={containerRef}
        fromRef={shoppersRef}
        toRef={coreRef}
        curvature={-28}
        reverse={reverse}
        duration={duration}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={scoutsRef}
        toRef={coreRef}
        curvature={0}
        reverse={reverse}
        duration={duration}
        delay={0.4}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={ownersRef}
        toRef={coreRef}
        curvature={28}
        reverse={reverse}
        duration={duration}
        delay={0.8}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={coreRef}
        toRef={mapRef}
        curvature={32}
        reverse={reverse}
        duration={duration}
        delay={0.3}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={coreRef}
        toRef={verifiedRef}
        curvature={-32}
        reverse={reverse}
        duration={duration}
        delay={0.7}
      />
    </div>
  )
}

export function MagicUiShowcasePage() {
  // Global showcase controls
  const [previewFrame, setPreviewFrame] = useState<PreviewFrameMode>("desktop")
  const [simulateReducedMotion, setSimulateReducedMotion] = useState(false)
  const [simulateLoading, setSimulateLoading] = useState(false)

  // Per-component interactive state
  const [magicCardMode, setMagicCardMode] = useState<MagicCardDemoMode>("gradient")
  const [textPreset, setTextPreset] = useState<TextAnimationPreset>("blurInUp")
  const [textReplayKey, setTextReplayKey] = useState(0)
  const [blurReplayKey, setBlurReplayKey] = useState(0)
  const [dockMagnify, setDockMagnify] = useState(true)
  const [activeDockItem, setActiveDockItem] = useState("Map")
  const [checkins, setCheckins] = useState<CheckinItem[]>(INITIAL_CHECKINS)
  const [listReplayKey, setListReplayKey] = useState(0)
  const [extraCounter, setExtraCounter] = useState(0)
  const [beamReverse, setBeamReverse] = useState(false)
  const [beamSpeed, setBeamSpeed] = useState(4.5)
  const [shimmerDuration, setShimmerDuration] = useState("3.2s")
  const [shimmerAccent, setShimmerAccent] = useState<"#111111" | "#C83E2B">("#111111")
  const [rainbowVariant, setRainbowVariant] = useState<"default" | "outline">("default")
  const [gridSquares, setGridSquares] = useState(32)
  const [gridOpacity, setGridOpacity] = useState(0.24)
  const [lastInteractionNote, setLastInteractionNote] = useState<string>(
    "All 10 official MIT Magic UI components installed under src/components/magicui/."
  )

  const metaBySlug = useMemo(() => {
    const map = new Map<string, MagicUiComponentMeta>()
    for (const item of MAGIC_UI_COMPONENTS) {
      map.set(item.slug, item)
    }
    return map
  }, [])

  const handleAddCheckin = () => {
    const template = EXTRA_CHECKIN_POOL[extraCounter % EXTRA_CHECKIN_POOL.length]
    const nextItem: CheckinItem = {
      ...template,
      id: `chk-live-${Date.now()}-${extraCounter}`,
    }
    setExtraCounter((c) => c + 1)
    setCheckins((prev) => [...prev, nextItem])
    setLastInteractionNote(`Appended live check-in at ${template.shop}.`)
  }

  const handleResetCheckins = () => {
    setCheckins(INITIAL_CHECKINS)
    setListReplayKey((k) => k + 1)
    setLastInteractionNote("Replayed community check-ins feed.")
  }

  const dockItems = [
    { label: "Discover", icon: Compass },
    { label: "Map", icon: MapPin },
    { label: "Shops", icon: Store },
    { label: "Check-ins", icon: Camera },
    { label: "Saved", icon: Bookmark },
  ]

  const isMobileFrame = previewFrame === "mobile"

  return (
    <AppShell>
      <MotionConfig reducedMotion={simulateReducedMotion ? "always" : "user"}>
        <div
          data-reduced-motion={simulateReducedMotion ? "true" : "false"}
          className="space-y-8 pb-16"
        >
          {/* Editorial Dev Header */}
          <header className="rounded-xl border border-[#E3E3DD] bg-white p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded border border-[#C83E2B]/35 bg-[#C83E2B]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A83020]">
                  DEV ONLY · /__dev/magic-ui-showcase
                </span>
                <span className="inline-flex items-center rounded border border-[#E3E3DD] bg-[#F7F7F5] px-2.5 py-0.5 font-mono text-[11px] text-[#575752]">
                  FREE-FIRST · 10 MIT Components
                </span>
              </div>
              <Link
                to="/"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#D8D8D1] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] transition-colors"
              >
                Return to Current Homepage
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="space-y-2 max-w-3xl">
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#111111]">
                LOCALFIT — Magic UI Component Showcase
              </h1>
              <p className="text-sm sm:text-base text-[#575752] leading-relaxed">
                Product Owner review bench for the 10 approved open-source Magic UI components
                installed in <code className="font-mono text-xs text-[#111111]">src/components/magicui/</code>.
                Existing Homepage, Discovery, Map, and Shop Detail screens remain untouched pending approval.
              </p>
            </div>

            {/* Global Showcase Controls */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E3E3DD] pt-4">
              <div className="inline-flex rounded-lg border border-[#D8D8D1] bg-[#F7F7F5] p-1">
                <button
                  type="button"
                  onClick={() => setPreviewFrame("desktop")}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    previewFrame === "desktop"
                      ? "bg-[#111111] text-[#F7F7F5]"
                      : "text-[#575752] hover:text-[#111111]"
                  }`}
                >
                  <Monitor className="size-3.5" />
                  Desktop Preview
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFrame("mobile")}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    previewFrame === "mobile"
                      ? "bg-[#111111] text-[#F7F7F5]"
                      : "text-[#575752] hover:text-[#111111]"
                  }`}
                >
                  <Smartphone className="size-3.5" />
                  Mobile 390px Frame
                </button>
              </div>

              <button
                type="button"
                aria-pressed={simulateReducedMotion}
                onClick={() => setSimulateReducedMotion((v) => !v)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                  simulateReducedMotion
                    ? "border-[#C83E2B] bg-[#C83E2B] text-white"
                    : "border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB]"
                }`}
              >
                <Layers className="size-3.5" />
                Reduced Motion: {simulateReducedMotion ? "Simulated ON" : "System"}
              </button>

              <button
                type="button"
                aria-pressed={simulateLoading}
                onClick={() => setSimulateLoading((v) => !v)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                  simulateLoading
                    ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                    : "border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB]"
                }`}
              >
                <RefreshCw className="size-3.5" />
                Loading Skeletons: {simulateLoading ? "ON" : "OFF"}
              </button>
            </div>

            {/* Jump Nav */}
            <nav
              aria-label="Jump to Magic UI component"
              className="flex flex-wrap gap-1.5 border-t border-[#E3E3DD] pt-4"
            >
              {MAGIC_UI_COMPONENTS.map((comp) => (
                <a
                  key={comp.slug}
                  href={`#component-${comp.slug}`}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#E3E3DD] bg-[#F7F7F5] px-2.5 py-1 text-xs text-[#111111] hover:border-[#111111] hover:bg-white transition-colors"
                >
                  <span className="font-mono text-[10px] text-[#C83E2B]">
                    {comp.index}
                  </span>
                  <span>{comp.name}</span>
                </a>
              ))}
            </nav>

            <div className="rounded-lg border border-[#E3E3DD] bg-[#F7F7F5] px-3.5 py-2.5 font-mono text-[11px] text-[#575752]">
              Status: {lastInteractionNote}
            </div>
          </header>

          {/* 01. BENTO GRID */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("bento-grid")!}
            previewFrame={previewFrame}
          >
            {simulateLoading ? (
              <div
                className={`grid w-full gap-4 ${
                  isMobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"
                }`}
              >
                <div className="h-72 rounded-xl bg-[#EAEAE4] animate-pulse md:col-span-2" />
                <div className="h-72 rounded-xl bg-[#EAEAE4] animate-pulse" />
                <div className="h-72 rounded-xl bg-[#EAEAE4] animate-pulse" />
                <div className="h-72 rounded-xl bg-[#EAEAE4] animate-pulse md:col-span-2" />
              </div>
            ) : (
              <BentoGrid
                className={
                  isMobileFrame
                    ? "grid-cols-1 auto-rows-[18rem]"
                    : "grid-cols-1 md:grid-cols-3 auto-rows-[19rem] sm:auto-rows-[21rem]"
                }
              >
                <BentoCard
                  name="Vintage"
                  className={isMobileFrame ? "col-span-1" : "col-span-1 md:col-span-2"}
                  Icon={Store}
                  description="Japanese selvedge denim, 90s workwear and archive outerwear tucked inside District 1 heritage apartments."
                  href="/category/vintage"
                  cta="Explore Vintage"
                  background={
                    <div className="absolute inset-0">
                      <img
                        src={vintageArchiveImg}
                        alt="Saigon vintage archive racks"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-white/15" />
                    </div>
                  }
                />
                <BentoCard
                  name="Thrift"
                  className="col-span-1"
                  Icon={Compass}
                  description="Curated secondhand gems across Nguyen Dinh Chieu and Phu Nhuan alleys."
                  href="/category/thrift"
                  cta="Browse Thrift"
                  background={
                    <div className="absolute inset-0">
                      <img
                        src={thriftAlleyImg}
                        alt="Saigon alleyway thrift store"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-white/20" />
                    </div>
                  }
                />
                <BentoCard
                  name="Streetwear"
                  className="col-span-1"
                  Icon={Navigation}
                  description="Independent graphic capsules, boxy silhouettes and Saigon skate flagships."
                  href="/category/streetwear"
                  cta="View Streetwear"
                  background={
                    <div className="absolute inset-0">
                      <img
                        src={heroStreetwearImg}
                        alt="Saigon streetwear editorial"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-white/20" />
                    </div>
                  }
                />
                <BentoCard
                  name="Local Brands"
                  className={isMobileFrame ? "col-span-1" : "col-span-1 md:col-span-2"}
                  Icon={Sparkles}
                  description="Pattern-driven Ho Chi Minh City studios crafting small-batch tailoring, knitwear and contemporary silhouettes."
                  href="/category/local-brand"
                  cta="Discover Local Brands"
                  background={
                    <div className="absolute inset-0">
                      <img
                        src={localBrandStudioImg}
                        alt="Saigon local brand studio showroom"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-white/15" />
                    </div>
                  }
                />
              </BentoGrid>
            )}
          </ComponentShowcaseFrame>

          {/* 02. MAGIC CARD */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("magic-card")!}
            previewFrame={previewFrame}
            controls={
              <>
                <span className="font-mono text-[11px] text-[#787872]">
                  Highlight Mode:
                </span>
                {(["gradient", "orb"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMagicCardMode(m)
                      setLastInteractionNote(`Switched Magic Card mode to "${m}".`)
                    }}
                    className={`min-h-[34px] rounded border px-2.5 text-xs font-medium capitalize transition-colors ${
                      magicCardMode === m
                        ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                        : "border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </>
            }
          >
            <div
              className={`grid gap-4 ${
                isMobileFrame ? "grid-cols-1" : "grid-cols-1 md:grid-cols-3"
              }`}
            >
              {simulateLoading
                ? FEATURED_SHOPS.map((shop) => (
                    <div
                      key={shop.name}
                      className="rounded-xl border border-[#E3E3DD] bg-white p-3 space-y-3"
                    >
                      <div className="aspect-[4/3] w-full rounded-lg bg-[#EAEAE4] animate-pulse" />
                      <div className="h-4 w-2/3 rounded bg-[#EAEAE4] animate-pulse" />
                      <div className="h-3 w-full rounded bg-[#EFEFEB] animate-pulse" />
                    </div>
                  ))
                : FEATURED_SHOPS.map((shop) => (
                    <MagicCard
                      key={shop.name}
                      mode={magicCardMode}
                      className="rounded-xl shadow-xs"
                    >
                      <article className="flex h-full flex-col">
                        <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#E3E3DD]">
                          <img
                            src={shop.image}
                            alt={shop.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#787872]">
                              <span>{shop.district}</span>
                              <span className="text-[#C83E2B]">{shop.category}</span>
                            </div>
                            <h3 className="font-display text-lg font-semibold text-[#111111]">
                              {shop.name}
                            </h3>
                            <p className="text-xs text-[#575752] leading-relaxed">
                              {shop.note}
                            </p>
                          </div>
                          <div className="flex items-center justify-between border-t border-[#E3E3DD] pt-3 text-xs">
                            <span className="font-mono text-[#111111] tabular-nums">
                              {shop.priceRange}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-[#111111]">
                              Inspect
                              <ArrowRight className="size-3.5" />
                            </span>
                          </div>
                        </div>
                      </article>
                    </MagicCard>
                  ))}
            </div>
          </ComponentShowcaseFrame>

          {/* 03. TEXT ANIMATE */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("text-animate")!}
            previewFrame={previewFrame}
            controls={
              <>
                <span className="font-mono text-[11px] text-[#787872]">Preset:</span>
                {(["blurInUp", "fadeIn", "slideUp", "blurIn"] as const).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setTextPreset(preset)
                        setTextReplayKey((k) => k + 1)
                        setLastInteractionNote(`Replayed Text Animate with "${preset}".`)
                      }}
                      className={`min-h-[34px] rounded border px-2.5 font-mono text-[11px] transition-colors ${
                        textPreset === preset
                          ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                          : "border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB]"
                      }`}
                    >
                      {preset}
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => {
                    setTextReplayKey((k) => k + 1)
                    setLastInteractionNote("Replayed Text Animate headline.")
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#D8D8D1] bg-white px-2.5 text-xs font-medium text-[#111111] hover:bg-[#EFEFEB]"
                >
                  <RefreshCw className="size-3.5" />
                  Replay
                </button>
              </>
            }
          >
            <div className="rounded-xl border border-[#E3E3DD] bg-white p-6 sm:p-10 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                HO CHI MINH CITY · INDEPENDENT FASHION INDEX
              </p>
              <TextAnimate
                key={`${textPreset}-${textReplayKey}`}
                as="h3"
                by="word"
                animation={textPreset}
                startOnView={false}
                duration={0.45}
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#111111] leading-[1.12] max-w-2xl"
              >
                Discover Saigon’s Independent Fashion Underground.
              </TextAnimate>
              <p className="text-sm text-[#575752] max-w-xl">
                Verified alley boutiques, heritage apartment vintage archives, and local studio
                showrooms mapped block by block.
              </p>
            </div>
          </ComponentShowcaseFrame>

          {/* 04. BLUR FADE */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("blur-fade")!}
            previewFrame={previewFrame}
            controls={
              <button
                type="button"
                onClick={() => {
                  setBlurReplayKey((k) => k + 1)
                  setLastInteractionNote("Replayed Blur Fade editorial lookbook reveal.")
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#D8D8D1] bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#EFEFEB]"
              >
                <RefreshCw className="size-3.5" />
                Replay Stagger Reveal
              </button>
            }
          >
            <div
              className={`grid gap-4 ${
                isMobileFrame
                  ? "grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {simulateLoading
                ? LOOKBOOK_GALLERY.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border border-[#E3E3DD] bg-white p-2.5 space-y-2.5"
                    >
                      <div className="aspect-[3/4] w-full rounded-lg bg-[#EAEAE4] animate-pulse" />
                      <div className="h-3.5 w-3/4 rounded bg-[#EAEAE4] animate-pulse" />
                    </div>
                  ))
                : LOOKBOOK_GALLERY.map((item, idx) => (
                    <BlurFade
                      key={`${item.title}-${blurReplayKey}`}
                      delay={0.08 * idx}
                      duration={0.45}
                      inView={false}
                    >
                      <figure className="overflow-hidden rounded-xl border border-[#E3E3DD] bg-white">
                        <div className="aspect-[3/4] w-full overflow-hidden">
                          <img
                            src={item.image}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <figcaption className="p-3 space-y-0.5">
                          <p className="font-display text-sm font-semibold text-[#111111] truncate">
                            {item.title}
                          </p>
                          <p className="font-mono text-[11px] text-[#787872] truncate">
                            {item.subtitle}
                          </p>
                        </figcaption>
                      </figure>
                    </BlurFade>
                  ))}
            </div>
          </ComponentShowcaseFrame>

          {/* 05. DOCK */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("dock")!}
            previewFrame={previewFrame}
            controls={
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDockMagnify((v) => !v)
                    setLastInteractionNote(
                      `Dock hover magnification ${!dockMagnify ? "enabled" : "disabled"}.`
                    )
                  }}
                  className={`min-h-[34px] rounded border px-3 text-xs font-medium transition-colors ${
                    dockMagnify
                      ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                      : "border-[#D8D8D1] bg-white text-[#111111]"
                  }`}
                >
                  Magnification: {dockMagnify ? "ON" : "OFF"}
                </button>
                <span className="font-mono text-[11px] text-[#575752]">
                  Active Shortcut: <strong className="text-[#111111]">{activeDockItem}</strong>
                </span>
              </>
            }
          >
            <div className="rounded-xl border border-[#E3E3DD] bg-white px-4 py-8 sm:p-10 text-center space-y-5">
              <p className="mx-auto max-w-lg text-xs text-[#575752]">
                Policy: Optional desktop quick navigation utility only. On mobile viewports,
                LOCALFIT preserves its dedicated mobile bottom navigation bar.
              </p>
              <div className="w-full overflow-x-auto py-3">
                <Dock
                  iconSize={isMobileFrame ? 40 : 44}
                  iconMagnification={isMobileFrame ? 48 : 60}
                  disableMagnification={!dockMagnify || isMobileFrame}
                  direction="middle"
                >
                  {dockItems.map(({ label, icon: Icon }) => {
                    const isActive = activeDockItem === label
                    return (
                      <DockIcon
                        key={label}
                        className={
                          isActive
                            ? "bg-[#111111] text-[#F7F7F5]"
                            : "bg-[#F7F7F5] text-[#111111] hover:bg-[#EFEFEB]"
                        }
                        onClick={() => {
                          setActiveDockItem(label)
                          setLastInteractionNote(`Selected Dock shortcut: ${label}.`)
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={label}
                        title={label}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            setActiveDockItem(label)
                          }
                        }}
                      >
                        <Icon className="size-5" />
                      </DockIcon>
                    )
                  })}
                </Dock>
              </div>
              <div className="flex flex-wrap justify-center gap-2 font-mono text-[11px] text-[#787872]">
                {dockItems.map(({ label }) => (
                  <span
                    key={label}
                    className={
                      activeDockItem === label ? "font-semibold text-[#C83E2B]" : ""
                    }
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </ComponentShowcaseFrame>

          {/* 06. ANIMATED LIST */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("animated-list")!}
            previewFrame={previewFrame}
            controls={
              <>
                <button
                  type="button"
                  onClick={handleAddCheckin}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#111111] bg-[#111111] px-3 text-xs font-medium text-[#F7F7F5] hover:bg-[#2a2a2a]"
                >
                  <Plus className="size-3.5" />
                  Push New Check-in
                </button>
                <button
                  type="button"
                  onClick={handleResetCheckins}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#D8D8D1] bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#EFEFEB]"
                >
                  <RefreshCw className="size-3.5" />
                  Replay Feed
                </button>
              </>
            }
          >
            <div className="mx-auto max-w-xl">
              {simulateLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-[#E3E3DD] bg-white p-4 space-y-2"
                    >
                      <div className="h-3.5 w-1/3 rounded bg-[#EAEAE4] animate-pulse" />
                      <div className="h-3 w-full rounded bg-[#EFEFEB] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : (
                <AnimatedList
                  key={listReplayKey}
                  delay={850}
                  className="w-full"
                >
                  {checkins.map((item) => (
                    <div
                      key={item.id}
                      className="w-full rounded-xl border border-[#E3E3DD] bg-white p-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-sm font-semibold text-[#111111]">
                              {item.shop}
                            </span>
                            {item.verified ? (
                              <CheckCircle2
                                className="size-3.5 text-[#C83E2B] shrink-0"
                                aria-label="Verified check-in"
                              />
                            ) : null}
                          </div>
                          <p className="font-mono text-[11px] text-[#787872]">
                            {item.handle} · {item.district}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#787872] shrink-0 tabular-nums">
                          {item.timeAgo}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#575752] leading-relaxed">
                        {item.note}
                      </p>
                    </div>
                  ))}
                </AnimatedList>
              )}
            </div>
          </ComponentShowcaseFrame>

          {/* 07. ANIMATED BEAM */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("animated-beam")!}
            previewFrame={previewFrame}
            controls={
              <>
                <button
                  type="button"
                  onClick={() => {
                    setBeamReverse((v) => !v)
                    setLastInteractionNote(
                      `Animated Beam flow direction: ${!beamReverse ? "Reverse" : "Forward"}.`
                    )
                  }}
                  className="min-h-[34px] rounded border border-[#D8D8D1] bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#EFEFEB]"
                >
                  Direction: {beamReverse ? "Reverse" : "Forward"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBeamSpeed((s) => (s === 4.5 ? 2.5 : 4.5))
                  }
                  className="min-h-[34px] rounded border border-[#D8D8D1] bg-white px-3 font-mono text-[11px] text-[#111111] hover:bg-[#EFEFEB]"
                >
                  Duration: {beamSpeed}s
                </button>
                <span className="font-mono text-[11px] text-[#787872]">
                  Editorial diagram only — never placed over MapLibre map tiles.
                </span>
              </>
            }
          >
            <LocalfitEcosystemBeam reverse={beamReverse} duration={beamSpeed} />
          </ComponentShowcaseFrame>

          {/* 08. SHIMMER BUTTON */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("shimmer-button")!}
            previewFrame={previewFrame}
            controls={
              <>
                <span className="font-mono text-[11px] text-[#787872]">Tone:</span>
                <button
                  type="button"
                  onClick={() => setShimmerAccent("#111111")}
                  className={`min-h-[34px] rounded border px-2.5 text-xs font-medium ${
                    shimmerAccent === "#111111"
                      ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                      : "border-[#D8D8D1] bg-white text-[#111111]"
                  }`}
                >
                  Obsidian Ink
                </button>
                <button
                  type="button"
                  onClick={() => setShimmerAccent("#C83E2B")}
                  className={`min-h-[34px] rounded border px-2.5 text-xs font-medium ${
                    shimmerAccent === "#C83E2B"
                      ? "border-[#C83E2B] bg-[#C83E2B] text-white"
                      : "border-[#D8D8D1] bg-white text-[#111111]"
                  }`}
                >
                  Saigon Brick
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setShimmerDuration((d) => (d === "3.2s" ? "1.8s" : "3.2s"))
                  }
                  className="min-h-[34px] rounded border border-[#D8D8D1] bg-white px-2.5 font-mono text-[11px] text-[#111111]"
                >
                  Speed: {shimmerDuration}
                </button>
              </>
            }
          >
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E3E3DD] bg-white p-8 text-center">
              <p className="text-xs text-[#575752] max-w-md">
                Reserved for one primary discovery CTA per screen so visual hierarchy remains
                disciplined alongside standard LOCALFIT buttons.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <ShimmerButton
                  background={shimmerAccent}
                  shimmerDuration={shimmerDuration}
                  onClick={() =>
                    setLastInteractionNote("Clicked Shimmer Button: Explore Saigon Map.")
                  }
                >
                  <MapPin className="size-4" />
                  <span>Explore Saigon Map</span>
                  <ArrowRight className="size-4" />
                </ShimmerButton>
              </div>
            </div>
          </ComponentShowcaseFrame>

          {/* 09. RAINBOW BUTTON */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("rainbow-button")!}
            previewFrame={previewFrame}
            controls={
              <>
                <span className="font-mono text-[11px] text-[#787872]">Variant:</span>
                {(["default", "outline"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setRainbowVariant(v)}
                    className={`min-h-[34px] rounded border px-2.5 text-xs font-medium capitalize ${
                      rainbowVariant === v
                        ? "border-[#111111] bg-[#111111] text-[#F7F7F5]"
                        : "border-[#D8D8D1] bg-white text-[#111111]"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </>
            }
          >
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E3E3DD] bg-white p-8 text-center">
              <p className="text-xs text-[#575752] max-w-md">
                <strong>Editorial Guidance:</strong> Showcase-only optional accent CTA.
                Avoid excessive use across production discovery, directory, or map views to
                preserve LOCALFIT’s restrained Saigon print aesthetic.
              </p>
              <div className="relative z-10 py-2">
                <RainbowButton
                  variant={rainbowVariant}
                  onClick={() =>
                    setLastInteractionNote(
                      `Clicked Rainbow Button (${rainbowVariant} variant — showcase only).`
                    )
                  }
                >
                  <Sparkles className="size-4" />
                  <span>Featured Editorial Drop</span>
                </RainbowButton>
              </div>
            </div>
          </ComponentShowcaseFrame>

          {/* 10. ANIMATED GRID PATTERN */}
          <ComponentShowcaseFrame
            meta={metaBySlug.get("animated-grid-pattern")!}
            previewFrame={previewFrame}
            controls={
              <>
                <button
                  type="button"
                  onClick={() => setGridSquares((n) => (n === 32 ? 16 : 32))}
                  className="min-h-[34px] rounded border border-[#D8D8D1] bg-white px-2.5 font-mono text-[11px] text-[#111111]"
                >
                  Active Squares: {gridSquares}
                </button>
                <button
                  type="button"
                  onClick={() => setGridOpacity((o) => (o === 0.24 ? 0.14 : 0.24))}
                  className="min-h-[34px] rounded border border-[#D8D8D1] bg-white px-2.5 font-mono text-[11px] text-[#111111]"
                >
                  Max Opacity: {gridOpacity}
                </button>
              </>
            }
          >
            <div className="relative overflow-hidden rounded-xl border border-[#E3E3DD] bg-white px-6 py-12 sm:px-10 sm:py-16">
              <AnimatedGridPattern
                numSquares={gridSquares}
                maxOpacity={gridOpacity}
                duration={3.5}
                repeatDelay={0.8}
                className="[mask-image:radial-gradient(460px_circle_at_center,white,transparent)]"
              />
              <div className="relative z-10 mx-auto max-w-xl text-center space-y-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C83E2B]">
                  ARCHITECTURAL EDITORIAL BACKDROP
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
                  Every alley, staircase & showroom across Ho Chi Minh City.
                </h3>
                <p className="text-sm text-[#575752]">
                  Subtle drafting-grid texture adds depth behind editorial hero headers while
                  keeping foreground typography razor-sharp. Never overlaid on live street maps.
                </p>
              </div>
            </div>
          </ComponentShowcaseFrame>

          {/* Reference-Only Pro Inspiration Notice */}
          <section className="rounded-xl border border-[#E3E3DD] bg-white p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#787872]">
                FREE-FIRST LICENSE BOUNDARY · REFERENCE ONLY
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#111111]">
                Pro Templates & Sections (Design Inspiration Only — Not Installed)
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {PRO_REFERENCE_INSPIRATION.map((entry) => (
                <div
                  key={entry.reference}
                  className="rounded-lg border border-[#E3E3DD] bg-[#F7F7F5] p-4 space-y-2"
                >
                  <p className="font-display text-sm font-semibold text-[#111111]">
                    {entry.reference}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#575752] list-disc pl-4">
                    {entry.extractedConcepts.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      </MotionConfig>
    </AppShell>
  )
}
