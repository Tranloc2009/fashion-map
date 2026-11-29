# LOCALFIT — Design System Foundation

**Direction:** Streetwear Editorial × Modern Map Interface  
**Skills Applied:** `frontend-design` (`anthropics/skills`), `web-design-guidelines` (`vercel-labs/agent-skills`), `vercel-react-best-practices` (`vercel-labs/agent-skills`)

---

## 1. Color Tokens (60-30-10 Discipline)
Defined in `src/index.css` (`@theme`) and exported in `src/config/designTokens.ts` (preserved without breaking changes):

- **Canvas (60%)**: `#F7F7F5` (warm chalk neutral; also synced via `<meta name="theme-color" content="#F7F7F5" />`)
- **Structural Surfaces (30%)**: `#FFFFFF` (cards/sheets), `#EFEFEB` (muted surface), `#FAF9F7` (editorial inset), `#E3E3DD` (hairline borders), `#D8D8D1` (control borders)
- **Ink**: `#111111` (primary), `#575752` (secondary), `#787872` (tertiary)
- **Accent (10%)**: `#C83E2B` (vermilion editorial accent & destructive/saved states), `#1D4ED8` (cobalt utility highlight), `#166534` (verified / open-now status), `#92400E` (advisory warning)
- **Category Map Markers**: Vintage `#B45309`, Thrift `#15803D`, Secondhand `#0F766E`, Streetwear `#111111`, Local Brand `#C83E2B`, Avant-Garde `#3730A3`

---

## 2. Typography (2+1 Pairing)
- **Display**: `Bricolage Grotesque` (weights 500/600/700, `text-wrap: balance`, `clamp(2.25rem, 4vw, 3.5rem)` hero display)
- **Body**: `Plus Jakarta Sans` (weights 400/500/600/700, 14–16px prose & UI controls)
- **Mono**: `JetBrains Mono` (`tabular-nums` strictly for VND price bands, coordinates, metrics, dates, and ledger tables)
- **Typographic Conventions**:
  - Real typographic ellipsis (`…`) in placeholders and loading states.
  - Locale-consistent `Intl.DateTimeFormat` (`formatShortDate`) and `Intl.NumberFormat` (`formatNumber`) via `src/lib/formatters.ts`.
  - Lucide `ArrowRight` / `ArrowLeft` vector icons instead of raw ASCII/Unicode arrow text suffixes.

---

## 3. Motion, Focus & Touch Tokens (Additive)
Added cleanly in `src/config/designTokens.ts` and `src/index.css`:

- **Motion (`DESIGN_TOKENS.motion`)**:
  - `editorialEase`: `[0.16, 1, 0.3, 1]`
  - `fastMs`: `150`, `standardMs`: `220`, `sheetMs`: `240`
  - Compositor-only animations (`transform`, `opacity`) wrapped in `<MotionConfig reducedMotion="user">` with CSS `@media (prefers-reduced-motion: reduce)` fallback.
- **Focus Ring (`DESIGN_TOKENS.focusRing`)**:
  - Global `:focus-visible` outline (`2px solid #111111`, `2px` offset) plus form ring (`focus-visible:border-[#111111] focus-visible:ring-2 focus-visible:ring-[#111111]/15`).
  - Zero bare `focus:outline-none` on interactive form inputs.
- **Touch & Scroll Hygiene (`DESIGN_TOKENS.touch` + `src/index.css`)**:
  - `mobileMinPx: 44` (`min-h-[44px] min-w-[44px]` across mobile buttons, icon buttons, filter toggles, selects, and portal tabs).
  - `desktopMinPx: 40`.
  - `touch-action: manipulation` on interactive controls; `-webkit-tap-highlight-color: rgba(17, 17, 17, 0.08)`.
  - `scroll-margin-top: 5.5rem` on `h1, h2, h3, h4` for sticky header clearance.
  - `overscroll-contain` + body scroll locking on `Modal`, `LightboxModal`, and `BottomSheet`.

---

## 4. Editorial Restraint & Shell Rules
- **Zero-Pill Metadata**: Render shop category, district, open/closed status, verified badge, and dates as unboxed inline text separated by `·`.
- **Interactive Filter Buttons**: Category and feed filters use native `<button aria-pressed>` controls with crisp ink inversion (`#111111` active).
- **3-Zone Sticky Shell**:
  - Desktop (`>= 1024px`): `64px` sticky top bar (Brand wordmark `translate="no"` | 5 centered links | Sign in / Account CTA) — `7.1%–8.3%` of viewport height.
  - Mobile (`< 1024px`): `52px` top bar + `60px` fixed 4-tab bottom nav (`112px` aggregate = `12.0%–14.0%`, strictly below the `15%` viewport cap across `360px`, `390px`, `430px`, and `768px`).
- **Skip Navigation**: Visually hidden `"Skip to main content"` link focused on first `Tab` press, targeting `<main id="main-content" tabIndex={-1}>`.
