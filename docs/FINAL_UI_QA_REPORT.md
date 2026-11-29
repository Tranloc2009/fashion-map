# LOCALFIT — Final UI, Responsive, Accessibility & Performance QA Report

**Date:** 2026-11-29  
**Browser:** Headless Chromium (`playwright-cli`)  
**Audited Against:** `.agents/skills/frontend-design/SKILL.md`, `.agents/skills/web-design-guidelines/SKILL.md`, `.agents/skills/vercel-react-best-practices/SKILL.md`

---

## 1. 7-Viewport Responsive Audit Matrix (28 Page Checks)

Every viewport width was audited on Homepage (`/`), Discovery & Search (`/discover`), Interactive Map (`/map`), and Shop Detail (`/shop/khu-14-vintage-archive`).

| Viewport Width | `/` Overflow | `/discover` Overflow | `/map` Overflow | `/shop/:slug` Overflow | Broken Images | Dead Links | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **360px** (Small Android) | `false` (`360/360`) | `false` (`360/360`) | `false` (`360/360`) | `false` (`360/360`) | `0` | `0` | **PASS** |
| **390px** (iPhone 14/15) | `false` (`390/390`) | `false` (`390/390`) | `false` (`390/390`) | `false` (`390/390`) | `0` | `0` | **PASS** |
| **430px** (iPhone Pro Max) | `false` (`430/430`) | `false` (`430/430`) | `false` (`430/430`) | `false` (`430/430`) | `0` | `0` | **PASS** |
| **768px** (Tablet Portrait) | `false` (`768/768`) | `false` (`768/768`) | `false` (`768/768`) | `false` (`768/768`) | `0` | `0` | **PASS** |
| **1024px** (Tablet Landscape) | `false` (`1024/1024`) | `false` (`1024/1024`) | `false` (`1024/1024`) | `false` (`1024/1024`) | `0` | `0` | **PASS** |
| **1280px** (Laptop) | `false` (`1280/1280`) | `false` (`1280/1280`) | `false` (`1280/1280`) | `false` (`1280/1280`) | `0` | `0` | **PASS** |
| **1440px** (Desktop Wide) | `false` (`1440/1440`) | `false` (`1440/1440`) | `false` (`1440/1440`) | `false` (`1440/1440`) | `0` | `0` | **PASS** |

- **Mobile Map Interactions (`390px`):** Verified `DraggableBottomSheet` preview open for `Khu 14 Vintage Archive`, floating search/filter/Map-List toggle (`mobileMapListToggle: true`), and zero overlap with the `60px` bottom navigation bar.
- **Mobile Discovery Above-the-Fold (`390px`):** Verified first shop card (`Khu 14 Vintage Archive`) renders above the fold (`top: 549px < 844px` viewport height) with 1-tap `Filters` drawer expansion.

---

## 2. Visual & Design System Consistency Audit

- **Brand Tone:** Consistent warm editorial Streetwear × Urban Discovery × Modern Map visual system across UI-01, UI-02, and UI-03 (`#F7F7F5` canvas, `#FFFFFF` cards, `#111111` ink, `#C83E2B` burnt sienna accent, `#E3E3DD` borders).
- **Zero-Pill Discipline:** Static metadata (category, district, open hours, price range, active deal text) uses crisp typographic hierarchy and dot separators—zero gratuitous pill tags.
- **Typography & Tabular Numerals:** Display headings (`Space Grotesk`), readable body (`Plus Jakarta Sans`), and tabular VND prices/coordinates/counts (`JetBrains Mono` + `tabular-nums`) remain consistent across Homepage, Discovery, Map sidebar, Preview Card, and Shop Profile.
- **MapLibre Visual Verification:** Live CARTO Positron Saigon street tiles (`HO CHI MINH CITY`, `BEN THANH`, `TÂN ĐỊNH`, `XUÂN HÒA`) rendered with category-colored markers, active double-ring marker highlight, zoom/locate/reset controls, and legend bar.

---

## 3. Accessibility Audit (`web-design-guidelines`)

- **Skip Link & Landmarks:** `<a href="#main-content">Skip to main content</a>`, semantic `<header>`, `<nav aria-label="Primary navigation">`, `<main id="main-content">`, `<footer>`.
- **Keyboard & Combobox Semantics:** `GlobalSearch` and `DiscoveryExplorer` implement WAI-ARIA `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `ArrowDown`/`ArrowUp`/`Home`/`End`/`Enter`/`Escape`, plus focus-out blur dismissal.
- **Icon-Only & Toggle Controls:** Every Save, Share, Quick Preview, Close, Search, and Map Zoom/Locate button carries explicit `aria-label` and `aria-pressed` where stateful.
- **Touch Targets:** Mobile buttons, bottom navigation tabs, filter toggles, and header controls meet `>= 44px` (`min-h-[44px]`) touch sizing.
- **Reduced Motion:** `prefers-reduced-motion` respected globally in `src/index.css`.

---

## 4. Performance Audit (`vercel-react-best-practices`)

- **Parallel Data Fetching (`async-parallel`):** `useAppState` fetches `/api/shops`, `/api/taxonomy`, and `/api/deals` concurrently via `Promise.all`; `HomePage` fetches routes, check-ins, and collections concurrently via `Promise.allSettled`.
- **O(1) Indexed Lookups (`js-set-map-lookups`):** `shopBySlugMap`, `dealsByShopSlug`, `savedShopSet`, `likedCheckinSet`, and `claimedTaskSet` prevent linear `.find()` scans inside list renders.
- **Non-Blocking Search (`rerender-transitions`):** `DiscoveryExplorer` uses `useDeferredValue(query)` so keystrokes remain instant while filtering/sorting.
- **Stable MapLibre Instance:** `LocalfitMap` mounts MapLibre GL JS once and diffs GeoJSON via `computeShopIdsSignature`, preventing map re-initialization on filter or selection changes.
- **Versioned Client Storage (`client-localstorage-schema`):** All client persistence uses versioned keys (`localfit:recent-searches:v1`, `localfit:saved-shops:v1`, `localfit:map-state:v1`) wrapped in `try/catch` guards.
