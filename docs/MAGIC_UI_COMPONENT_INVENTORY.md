# LOCALFIT — Magic UI Component Inventory

All 10 components below are official MIT-licensed Magic UI open-source components installed locally under `src/components/magicui/` with full source ownership and upstream MIT license attribution headers preserved in every file.

## Component Catalog

### 01. Bento Grid (`@magicui/bento-grid`)
- **Official Registry**: `https://magicui.design/r/bento-grid.json`
- **Official Docs**: https://magicui.design/docs/components/bento-grid
- **Source File**: `src/components/magicui/bento-grid.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `lucide-react`, `react`
- **LOCALFIT Use Case**: Discovery mosaic for Vintage, Thrift, Streetwear, and Local Brands.
- **Usage Tier**: Core Editorial
- **LOCALFIT Adaptations**:
  - Replaced `@radix-ui/react-icons` with existing `lucide-react` `ArrowRight`.
  - Replaced shadcn `button` import with native accessible editorial CTA link so `src/components/ui/Button.tsx` was untouched.
  - Added Saigon hairline borders (`#E3E3DD`) and warm white readability scrims over photography.

### 02. Magic Card (`@magicui/magic-card`)
- **Official Registry**: `https://magicui.design/r/magic-card.json`
- **Official Docs**: https://magicui.design/docs/components/magic-card
- **Source File**: `src/components/magicui/magic-card.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Featured shop cards and curated Ho Chi Minh City discovery spotlights.
- **Usage Tier**: Core Editorial
- **LOCALFIT Adaptations**:
  - Tuned default gradient/orb palette from neon purple/pink to Saigon brick (`#C83E2B`), ink (`#111111`), and chalk (`#EFEFEB`).
  - Added `--color-background` and `--color-border` aliases in `src/index.css`.
  - Added `useReducedMotion()` guard that disables pointer tracking and renders a crisp static `#FFFFFF` hairline card.

### 03. Text Animate (`@magicui/text-animate`)
- **Official Registry**: `https://magicui.design/r/text-animate.json`
- **Official Docs**: https://magicui.design/docs/components/text-animate
- **Source File**: `src/components/magicui/text-animate.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Restrained word-level entrance for Homepage editorial display headlines (`Bricolage Grotesque`).
- **Usage Tier**: Core Editorial
- **LOCALFIT Adaptations**:
  - Added `useReducedMotion()` short-circuit rendering the plain semantic tag (`h1`/`h2`/`h3`/`p`) immediately with zero blur or motion.
  - Preserved upstream `sr-only` accessibility string and `aria-hidden` animated word spans.

### 04. Blur Fade (`@magicui/blur-fade`)
- **Official Registry**: `https://magicui.design/r/blur-fade.json`
- **Official Docs**: https://magicui.design/docs/components/blur-fade
- **Source File**: `src/components/magicui/blur-fade.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added none; Reused `motion`, `react`
- **LOCALFIT Use Case**: Staggered reveal for Saigon boutique lookbook imagery and editorial cards.
- **Usage Tier**: Core Editorial
- **LOCALFIT Adaptations**:
  - Added `useReducedMotion()` immediate crisp render without blur filter or offset.
  - Exported `BlurFadeProps` TypeScript interface.

### 05. Dock (`@magicui/dock`)
- **Official Registry**: `https://magicui.design/r/dock.json`
- **Official Docs**: https://magicui.design/docs/components/dock
- **Source File**: `src/components/magicui/dock.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `class-variance-authority`, `clsx`, `tailwind-merge`; Reused `motion`, `react`, `lucide-react`
- **LOCALFIT Use Case**: Optional desktop quick navigation utility. **Policy**: Never replaces LOCALFIT's mobile bottom navigation bar.
- **Usage Tier**: Optional Desktop Only
- **LOCALFIT Adaptations**:
  - Styled frosted white container (`bg-white/95 border-[#E3E3DD]`) matching LOCALFIT elevation tokens.
  - Fixed pointer alignment from `e.pageX` to `e.clientX` so magnification stays centered on scrolled pages and preview frames.
  - Raised default `iconSize` to `44px` and automatically disables magnification under `useReducedMotion()`.

### 06. Animated List (`@magicui/animated-list`)
- **Official Registry**: `https://magicui.design/r/animated-list.json`
- **Official Docs**: https://magicui.design/docs/components/animated-list
- **Source File**: `src/components/magicui/animated-list.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Live community check-ins feed showing recent verified shop visits across HCMC districts.
- **Usage Tier**: Selective Enhancement
- **LOCALFIT Adaptations**:
  - Restrained pop-in spring (`scale: 0.94`, `y: -8`) instead of `scale: 0` bounce.
  - Fixed index clamping for dynamically appended items.
  - Added `useReducedMotion()` immediate full-stack render with timers disabled.

### 07. Animated Beam (`@magicui/animated-beam`)
- **Official Registry**: `https://magicui.design/r/animated-beam.json`
- **Official Docs**: https://magicui.design/docs/components/animated-beam
- **Source File**: `src/components/magicui/animated-beam.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Editorial ecosystem diagram explaining how Shoppers, Field Scouts, and Independent Shops connect through LOCALFIT Discovery. **Policy**: Never placed over the interactive MapLibre map.
- **Usage Tier**: Selective Enhancement
- **LOCALFIT Adaptations**:
  - Tuned stroke & signal pulse defaults to `#D8D8D1` base path and `#C83E2B -> #111111` gradient.
  - Added window resize synchronization alongside `ResizeObserver`.
  - Added `aria-hidden="true"` and `useReducedMotion()` static dashed connector fallback.

### 08. Shimmer Button (`@magicui/shimmer-button`)
- **Official Registry**: `https://magicui.design/r/shimmer-button.json`
- **Official Docs**: https://magicui.design/docs/components/shimmer-button
- **Source File**: `src/components/magicui/shimmer-button.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Primary hero discovery CTA (`Explore Saigon Map`), capped at one primary shimmer CTA per view.
- **Usage Tier**: Selective Enhancement
- **LOCALFIT Adaptations**:
  - Replaced `100px` pill radius with `8px` architectural radius, `#111111` background, `#F7F7F5` ink, and `min-h-[44px]` touch target.
  - Suppressed spinning spark layer under `useReducedMotion()` and added `motion-reduce:animate-none`.

### 09. Rainbow Button (`@magicui/rainbow-button`)
- **Official Registry**: `https://magicui.design/r/rainbow-button.json`
- **Official Docs**: https://magicui.design/docs/components/rainbow-button
- **Source File**: `src/components/magicui/rainbow-button.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Optional showcase-only CTA for special drops. **Policy**: Avoid excessive use in production editorial pages.
- **Usage Tier**: Showcase Only (Avoid Overuse)
- **LOCALFIT Adaptations**:
  - Enforced `min-h-[44px]` default target and high-contrast `#F7F7F5` / `#111111` ink tokens.
  - Froze rainbow gradient movement under `useReducedMotion()` and `motion-reduce:animate-none`.

### 10. Animated Grid Pattern (`@magicui/animated-grid-pattern`)
- **Official Registry**: `https://magicui.design/r/animated-grid-pattern.json`
- **Official Docs**: https://magicui.design/docs/components/animated-grid-pattern
- **Source File**: `src/components/magicui/animated-grid-pattern.tsx`
- **License**: MIT (Copyright (c) Magic UI)
- **Dependencies**: Added `clsx`, `tailwind-merge`; Reused `motion`, `react`
- **LOCALFIT Use Case**: Subtle architectural drafting-grid texture behind editorial hero headers. **Policy**: Never overlaid on live map tiles.
- **Usage Tier**: Selective Enhancement
- **LOCALFIT Adaptations**:
  - Reduced default square count (`50 -> 36`) and opacity (`0.5 -> 0.25`) with subtle charcoal lines (`#111111/[0.08]`).
  - Added `useReducedMotion()` guard rendering static grid lines without animated rects.
