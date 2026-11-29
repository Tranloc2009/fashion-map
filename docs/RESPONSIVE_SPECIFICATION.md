# LOCALFIT — Responsive Specification & Verified Viewport Matrix

This specification documents LOCALFIT's responsive layout rules, breakpoint architecture, touch-target standards, sticky chrome ceilings, and actual measured Playwright verification results across all 7 required target viewports.

---

## 1. Breakpoint System (Tailwind CSS 4)

| Tier | Viewport Widths Tested | Primary Navigation Pattern | Content Layout Pattern |
| --- | --- | --- | --- |
| **Compact Mobile** | `360x800`, `390x844` | `52px` top header + `60px` fixed bottom bar (`5` primary tabs) | Single-column editorial flow; `16px` horizontal padding; `BottomSheet` for map selection |
| **Large Mobile** | `430x932` | `52px` top header + `60px` fixed bottom bar | Single-column editorial flow with wider imagery and balanced 2-column compact action rows |
| **Tablet Portrait** | `768x1024` | `52px` top header + `60px` bottom nav (`lg:hidden`) | 2-column shop grids (`sm:grid-cols-2`), balanced 2-photo shop galleries, split filter bars |
| **Small Desktop / Tablet Landscape** | `1024x768` | `64px` top header (`lg:flex`), bottom nav hidden (`0px`) | 2–3 column grids, split-pane `/map` explorer (list sidebar + MapLibre canvas), portal left sidebar |
| **Standard Desktop** | `1280x800` | `64px` top header, bottom nav hidden | 3-column storefront grids, generous `1280px` editorial container, persistent map inspector |
| **Wide Desktop** | `1440x900` | `64px` top header, bottom nav hidden | Max-width `1360px` centered editorial canvas (`#F7F7F5` surround), high-impact split hero and full-bleed map workspace |

---

## 2. Measured Playwright Verification Matrix (All 7 Viewports)

Automated Playwright sweeps inspected 37 viewport/route combinations across `/`, `/map`, `/shop/khu-14-vintage-archive`, `/discover`, `/routes`, `/checkins`, `/profile/collections`, `/contributor/dashboard`, `/admin/submissions`, `/business/dashboard`, and `/business/deals`.

| Viewport | Header Height | Bottom Nav Height | Total Sticky Chrome | Sticky Chrome % (Ceiling `<= 15%`) | Horizontal Overflow (`scrollWidth - innerWidth`) | Broken Images | Skip Link Present |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `360x800` | `52px` | `60px` | `112px` | **14.0%** (PASS) | `0px` | `0` | Yes |
| `390x844` | `52px` | `60px` | `112px` | **13.3%** (PASS) | `0px` | `0` | Yes |
| `430x932` | `52px` | `60px` | `112px` | **12.0%** (PASS) | `0px` | `0` | Yes |
| `768x1024` | `52px` | `60px` | `112px` | **10.9%** (PASS) | `0px` | `0` | Yes |
| `1024x768` | `64px` | `0px` | `64px` | **8.3%** (PASS) | `0px` | `0` | Yes |
| `1280x800` | `64px` | `0px` | `64px` | **8.0%** (PASS) | `0px` | `0` | Yes |
| `1440x900` | `64px` | `0px` | `64px` | **7.1%** (PASS) | `0px` | `0` | Yes |

- **Aggregate Sweep Result**: `totalChecks: 37`, `overflowCount: 0`, `brokenCount: 0`, `stickyViolations: 0`, `missingSkipCount: 0`, **Console Errors: 0**, **Console Warnings: 0**.

---

## 3. Touch Target & Mobile Ergonomics Rules

1. **Minimum 44px Hit Targets (`< 1024px`)**:
   - All `Button` sizes (`sm`, `md`, `lg`) enforce `min-h-[44px]` on mobile and tighten only at `lg:` breakpoints.
   - `ShopCard` Quick View and Bookmark icon controls render at `44x44px` (`h-11 w-11 lg:h-9 lg:w-9`) on mobile.
   - `LocalfitMap` floating controls (Locate, Zoom In, Zoom Out, Reset) render at `44x44px` (`h-11 w-11 lg:h-10 lg:w-10`).
   - `FilterButtonGroup` chips, `<select>` filter inputs, portal nav tabs, check-in like buttons, toast dismiss buttons, and collection remove controls all enforce `>= 44px` mobile touch height.
2. **Tap & Scroll Hygiene (`src/index.css`)**:
   - `touch-action: manipulation` prevents 300ms double-tap zoom delay on interactive controls.
   - `-webkit-tap-highlight-color: rgba(18, 18, 18, 0.08)` provides crisp, subtle tactile feedback without jarring blue flashes.
   - `scroll-margin-top: 5.5rem` on section headings prevents sticky header occlusion when jumping to anchors or validation targets.
   - `Modal` and `LightboxModal` lock `document.body.style.overflow = 'hidden'` while open and apply `overscroll-contain` to scrollable bodies.

---

## 4. Page-Specific Responsive Adaptations

### Home (`/`)
- **Mobile (`360px`–`430px`)**: Tightened hero vertical rhythm (`mt-4`, `mt-6`, `mt-6 pt-5`) so the `Newsreader` editorial headline, primary Saigon Map CTA, and the priority-loaded hero storefront photograph (`fetchPriority="high"`, `loading="eager"`) are all clearly visible within the initial mobile fold.
- **Desktop (`1024px`–`1440px`)**: Asymmetric 12-column editorial hero pairing generous typographic breathing room on the left with full-bleed architectural photography on the right.

### Interactive Map (`/map`)
- **Mobile (`< 1024px`)**: Uses `fullBleed` shell without extraneous bottom padding (`pb-20` removed on `fullBleed` to prevent dead vertical scroll beneath the map); provides a prominent `44px` **Map / List** segmented toggle; selecting a marker opens a `BottomSheet` preview card with `Escape` key dismissal.
- **Desktop (`>= 1024px`)**: Persistent two-pane split layout pairing the scrollable, filterable shop sidebar on the left with the full-height MapLibre GL JS canvas (or Saigon Cartographic Fallback) on the right.

### Shop Profile (`/shop/:slug`)
- **Mobile (`360px`–`430px`)**:
  - Top breadcrumb bar uses compact, single-line `whitespace-nowrap` labels (`Back to directory` / `View on map`) so it never wraps awkwardly across two lines on `390px` screens.
  - Photo gallery adapts intelligently to photo count: 2-photo listings use `grid-cols-1 sm:grid-cols-2` for the secondary photo so mobile viewports never display a half-empty two-column orphan slot.
  - Primary action bar (Save, Add to List, Check In, Share) stacks cleanly above the editorial details without clipping.
- **Desktop (`>= 1024px`)**: Two-column editorial profile with large lead photo + balanced secondary gallery on the left and sticky shop details, hours, map coordinates, and quick actions on the right.

### Portals (`/profile/*`, `/contributor/*`, `/admin/*`, `/business/*`)
- **Mobile (`< 1024px`)**: `PortalLayout` renders section navigation as a horizontally scrollable strip of `44px`-tall tabs (`overflow-x-auto`) with no page-level horizontal bleed. Data cards stack vertically with full-width action buttons.
- **Desktop (`>= 1024px`)**: Persistent `240px` left navigation rail paired with a clean workspace canvas and multi-column KPI/editor grids.
