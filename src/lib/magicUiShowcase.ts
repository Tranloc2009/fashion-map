/**
 * Pure metadata catalog and dev-route guard for the LOCALFIT Magic UI Showcase.
 * Kept framework-agnostic so unit tests can verify installation inventory
 * and production isolation without mounting React.
 */

export type MagicUiUsageTier =
  | "Core Editorial"
  | "Selective Enhancement"
  | "Optional Desktop Only"
  | "Showcase Only (Avoid Overuse)"

export interface MagicUiComponentMeta {
  index: string
  slug: string
  name: string
  registry: string
  docsUrl: string
  registryJsonUrl: string
  sourcePath: string
  license: "MIT"
  installMethod: "shadcn CLI (@magicui registry)" | "Official registry JSON (adapted to avoid Button collision)"
  dependenciesAdded: string[]
  dependenciesReused: string[]
  localfitUseCase: string
  usageTier: MagicUiUsageTier
  reducedMotionBehavior: string
  loadingBehavior: string
  adaptations: string[]
}

export const MAGIC_UI_SHOWCASE_PATH = "/__dev/magic-ui-showcase"

export const MAGIC_UI_COMPONENTS: readonly MagicUiComponentMeta[] = [
  {
    index: "01",
    slug: "bento-grid",
    name: "Bento Grid",
    registry: "@magicui/bento-grid",
    docsUrl: "https://magicui.design/docs/components/bento-grid",
    registryJsonUrl: "https://magicui.design/r/bento-grid.json",
    sourcePath: "src/components/magicui/bento-grid.tsx",
    license: "MIT",
    installMethod: "Official registry JSON (adapted to avoid Button collision)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["lucide-react", "react"],
    localfitUseCase:
      "Editorial discovery mosaic highlighting Saigon Vintage, Thrift, Streetwear, and Local Brands.",
    usageTier: "Core Editorial",
    reducedMotionBehavior:
      "Hover transform shifts collapse to instant state transitions; CTA remains immediately visible and readable.",
    loadingBehavior:
      "Supports asymmetric 3-column bento skeleton cards matching exact 22rem card height to prevent CLS.",
    adaptations: [
      "Replaced @radix-ui/react-icons ArrowRightIcon with lucide-react ArrowRight.",
      "Replaced shadcn button dependency with native editorial anchor link to preserve existing src/components/ui/Button.tsx.",
      "Aligned surface borders (#E3E3DD), ink contrast (#111111 / #575752), and Saigon photography readability scrims.",
    ],
  },
  {
    index: "02",
    slug: "magic-card",
    name: "Magic Card",
    registry: "@magicui/magic-card",
    docsUrl: "https://magicui.design/docs/components/magic-card",
    registryJsonUrl: "https://magicui.design/r/magic-card.json",
    sourcePath: "src/components/magicui/magic-card.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Interactive hover highlight container for featured Ho Chi Minh City shop cards and curated discoveries.",
    usageTier: "Core Editorial",
    reducedMotionBehavior:
      "Disables pointer-tracking radial gradient and floating orb; renders crisp static #FFFFFF surface with #E3E3DD hairline border.",
    loadingBehavior:
      "Wraps standard card skeleton placeholders with fixed 4:3 image ratio and neutral hairline border.",
    adaptations: [
      "Replaced neon purple/pink defaults with LOCALFIT brick (#C83E2B), ink (#111111), and warm chalk (#EFEFEB).",
      "Mapped --color-background and --color-border semantic tokens in src/index.css.",
      "Added Motion useReducedMotion() bypass so hover tracking never runs under reduced motion.",
    ],
  },
  {
    index: "03",
    slug: "text-animate",
    name: "Text Animate",
    registry: "@magicui/text-animate",
    docsUrl: "https://magicui.design/docs/components/text-animate",
    registryJsonUrl: "https://magicui.design/r/text-animate.json",
    sourcePath: "src/components/magicui/text-animate.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Restrained word-level reveal for Homepage hero headlines using Bricolage Grotesque display typography.",
    usageTier: "Core Editorial",
    reducedMotionBehavior:
      "Renders semantic HTML heading tag (h1/h2/p) immediately at full opacity with zero blur or vertical offset.",
    loadingBehavior:
      "Not gated on async data for static editorial copy; falls back to single-line display skeleton when copy is remote.",
    adaptations: [
      "Retained accessible sr-only full string + aria-hidden segment spans from upstream.",
      "Added explicit useReducedMotion() short-circuit returning plain semantic element.",
      "Paired with LOCALFIT Bricolage Grotesque tight editorial tracking.",
    ],
  },
  {
    index: "04",
    slug: "blur-fade",
    name: "Blur Fade",
    registry: "@magicui/blur-fade",
    docsUrl: "https://magicui.design/docs/components/blur-fade",
    registryJsonUrl: "https://magicui.design/r/blur-fade.json",
    sourcePath: "src/components/magicui/blur-fade.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: [],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Staggered scroll-in framing for Saigon boutique lookbook photography and neighborhood editorial strips.",
    usageTier: "Core Editorial",
    reducedMotionBehavior:
      "Bypasses blur filter and offset completely; images and cards mount crisp and visible immediately.",
    loadingBehavior:
      "Supports aspect-locked shimmer skeletons while photography decodes.",
    adaptations: [
      "Added useReducedMotion() immediate-render branch returning a standard div.",
      "Exported BlurFadeProps type for typed editorial wrappers.",
      "Removed zero-value dependency overhead (uses existing motion/react directly).",
    ],
  },
  {
    index: "05",
    slug: "dock",
    name: "Dock",
    registry: "@magicui/dock",
    docsUrl: "https://magicui.design/docs/components/dock",
    registryJsonUrl: "https://magicui.design/r/dock.json",
    sourcePath: "src/components/magicui/dock.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["class-variance-authority", "clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react", "lucide-react"],
    localfitUseCase:
      "Optional desktop-only floating quick switcher (Discover, Map, Shops, Check-ins, Saved). Never replaces mobile bottom navigation.",
    usageTier: "Optional Desktop Only",
    reducedMotionBehavior:
      "Automatically forces disableMagnification=true; renders fixed 44px icon targets with calm #EFEFEB hover background.",
    loadingBehavior:
      "Static navigation chrome; no async skeleton required.",
    adaptations: [
      "Styled frosted white surface (bg-white/95), hairline border (#E3E3DD), and crisp charcoal shadow.",
      "Switched pointer coordinate tracking from e.pageX to e.clientX so magnification aligns accurately on scrolled pages and preview frames.",
      "Raised default iconSize from 40px to 44px for WCAG touch/click target comfort and wired useReducedMotion().",
    ],
  },
  {
    index: "06",
    slug: "animated-list",
    name: "Animated List",
    registry: "@magicui/animated-list",
    docsUrl: "https://magicui.design/docs/components/animated-list",
    registryJsonUrl: "https://magicui.design/r/animated-list.json",
    sourcePath: "src/components/magicui/animated-list.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Live community check-in stream surfacing recent Saigon shop visits, verified photos, and field notes.",
    usageTier: "Selective Enhancement",
    reducedMotionBehavior:
      "Cancels interval timer and spring scale pop-in; renders complete check-in list immediately in final order.",
    loadingBehavior:
      "Displays 3 stacked editorial row skeletons while initial community feed loads.",
    adaptations: [
      "Softened entry animation from scale(0) to restrained scale(0.94) + -8px slide for editorial composure.",
      "Fixed index clamping so dynamically appended check-ins reveal reliably without wrapping to index 0.",
      "Added useReducedMotion() immediate static stack mode.",
    ],
  },
  {
    index: "07",
    slug: "animated-beam",
    name: "Animated Beam",
    registry: "@magicui/animated-beam",
    docsUrl: "https://magicui.design/docs/components/animated-beam",
    registryJsonUrl: "https://magicui.design/r/animated-beam.json",
    sourcePath: "src/components/magicui/animated-beam.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Editorial architecture diagram explaining how Shoppers, Contributors, and Independent Shops connect through LOCALFIT Discovery. Never overlaid on the live MapLibre canvas.",
    usageTier: "Selective Enhancement",
    reducedMotionBehavior:
      "Replaces traveling SVG gradient pulse with a clean static dashed brick-accent architectural connector.",
    loadingBehavior:
      "Computes SVG geometry synchronously via ResizeObserver + window resize listener.",
    adaptations: [
      "Tuned default colors to LOCALFIT hairline (#D8D8D1) base path with brick (#C83E2B) to ink (#111111) signal pulse.",
      "Added window resize listener alongside ResizeObserver for responsive preview resizes.",
      "Added aria-hidden and useReducedMotion() static connector fallback.",
    ],
  },
  {
    index: "08",
    slug: "shimmer-button",
    name: "Shimmer Button",
    registry: "@magicui/shimmer-button",
    docsUrl: "https://magicui.design/docs/components/shimmer-button",
    registryJsonUrl: "https://magicui.design/r/shimmer-button.json",
    sourcePath: "src/components/magicui/shimmer-button.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Single primary hero discovery CTA (e.g. 'Explore Saigon Map') with subtle chalk-white edge shimmer on obsidian ink.",
    usageTier: "Selective Enhancement",
    reducedMotionBehavior:
      "Removes spinning conic-gradient spark layer and pauses CSS shimmer keyframes; retains solid #111111 CTA with crisp hover highlight.",
    loadingBehavior:
      "Supports disabled state with inline label swap while route/action transitions.",
    adaptations: [
      "Changed default radius from 100px pill to 8px architectural corner radius matching LOCALFIT buttons.",
      "Set default background to #111111, text to #F7F7F5, and enforced min-h-[44px] touch target.",
      "Added useReducedMotion() check and motion-reduce:animate-none classes.",
    ],
  },
  {
    index: "09",
    slug: "rainbow-button",
    name: "Rainbow Button",
    registry: "@magicui/rainbow-button",
    docsUrl: "https://magicui.design/docs/components/rainbow-button",
    registryJsonUrl: "https://magicui.design/r/rainbow-button.json",
    sourcePath: "src/components/magicui/rainbow-button.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: [
      "@radix-ui/react-slot",
      "class-variance-authority",
      "clsx",
      "tailwind-merge",
    ],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Optional showcase-only promotional CTA evaluated for special seasonal drops. Policy: avoid excessive use in production editorial pages.",
    usageTier: "Showcase Only (Avoid Overuse)",
    reducedMotionBehavior:
      "Freezes rainbow gradient translation via useReducedMotion() and motion-reduce:animate-none while keeping legible high-contrast button fill.",
    loadingBehavior:
      "Standard disabled opacity state when busy.",
    adaptations: [
      "Enforced 44px minimum height on default button size and sharp 8px editorial corners.",
      "Mapped foreground colors directly to high-contrast LOCALFIT ink (#F7F7F5 default, #111111 outline).",
      "Kept official Magic UI --color-1..5 CSS variables in src/index.css and added reduced-motion freeze.",
    ],
  },
  {
    index: "10",
    slug: "animated-grid-pattern",
    name: "Animated Grid Pattern",
    registry: "@magicui/animated-grid-pattern",
    docsUrl: "https://magicui.design/docs/components/animated-grid-pattern",
    registryJsonUrl: "https://magicui.design/r/animated-grid-pattern.json",
    sourcePath: "src/components/magicui/animated-grid-pattern.tsx",
    license: "MIT",
    installMethod: "shadcn CLI (@magicui registry)",
    dependenciesAdded: ["clsx", "tailwind-merge"],
    dependenciesReused: ["motion", "react"],
    localfitUseCase:
      "Subtle architectural drafting-grid backdrop behind editorial hero banners. Never overlaid on MapLibre tiles.",
    usageTier: "Selective Enhancement",
    reducedMotionBehavior:
      "Renders calm static SVG drafting grid lines only; suppresses animated pulsing cell squares.",
    loadingBehavior:
      "Pure SVG background with zero network latency; never blocks foreground text paint.",
    adaptations: [
      "Tuned default fill/stroke to restrained warm charcoal (#111111 at 8% opacity) and maxOpacity 0.25.",
      "Reduced default square count from 50 to 36 for lightweight mobile GPU budget.",
      "Added useReducedMotion() guard skipping square timer allocation entirely.",
    ],
  },
] as const

export const PRO_REFERENCE_INSPIRATION = [
  {
    reference: "Mobile Template (Reference Only — Not Installed)",
    extractedConcepts: [
      "Compact thumb-friendly hero rhythm with single primary CTA above the fold.",
      "Tight 16px horizontal rhythm and stacked single-column feature cards at 360px–430px.",
    ],
  },
  {
    reference: "Startup Template (Reference Only — Not Installed)",
    extractedConcepts: [
      "Asymmetric Bento discovery grid pairing wide editorial hero tile with compact category tiles.",
      "Clear visual narrative flow from hero headline to live social proof and ecosystem diagram.",
    ],
  },
  {
    reference: "Pro Sections: Header, Hero, Feature Scroll, Feature Slideshow, Feature Cards (Reference Only)",
    extractedConcepts: [
      "Sticky hairline header with uncluttered navigation hierarchy.",
      "Editorial hero pairing Text Animate headline, subtle Animated Grid Pattern backdrop, and one Shimmer CTA.",
      "Feature cards recreated cleanly with free Magic Card + Blur Fade + Bento Grid without any Pro source.",
    ],
  },
] as const

/**
 * Pure guard used to verify development-only exposure of /__dev/magic-ui-showcase.
 * Returns true ONLY in Vite dev mode and never in production builds.
 */
export function isDevShowcaseEnabled(
  isDev: boolean,
  mode?: string
): boolean {
  if (!isDev) return false
  if (mode && mode.toLowerCase() === "production") return false
  return true
}
