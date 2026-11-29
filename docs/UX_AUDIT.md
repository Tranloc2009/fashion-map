# LOCALFIT — UX & Engineering Quality Audit (Before & After)

This document records the comprehensive UX, accessibility, visual craft, and React performance audit conducted after installing and reading the three official design and engineering skills:

- `frontend-design` (`anthropics/skills`)
- `web-design-guidelines` (`vercel-labs/agent-skills`)
- `vercel-react-best-practices` (`vercel-labs/agent-skills`)

---

## 1. Visual Craft & Editorial Restraint (`frontend-design`)

| Dimension | Before Enhancement | After Enhancement |
| --- | --- | --- |
| **Palette & Brand Voice** | Strong warm alabaster (`#F7F7F5`) + obsidian ink (`#121212`) + terracotta (`#C84B31`) foundation, but some secondary surfaces lacked consistent hairline rhythm and focus ring tokens. | Formalized `focusRing`, `motion`, and `touch` tokens in `src/config/designTokens.ts` and synced `<meta name="theme-color" content="#F7F7F5" />` in `index.html`. |
| **Typography & Microcopy** | Mixed ASCII `...` ellipses in search placeholders and loading strings; Unicode arrows (`→`) in several buttons/links instead of crisp vector icons. | Standardized typographic ellipsis (`…`) across placeholders (`Search Saigon shops…`, `Locating…`), replaced text arrows with aligned Lucide `ArrowRight` icons, and protected brand wordmark with `translate="no"`. |
| **Above-the-Fold Mobile Hero** | On `360x800` mobile, generous vertical spacing pushed the editorial lead photograph to the bottom edge of the fold. | Tightened mobile hero spacing (`mt-4`, `mt-6`, `mt-6 pt-5`) and added `priority` loading (`loading="eager"`, `fetchPriority="high"`) so both headline and lead photography anchor the first viewport. |
| **Shop Photo Gallery Symmetry** | 2-photo listings used `grid-cols-2` for the single secondary photo on mobile `390px`, leaving an awkward empty right half-column. | Switched 2-photo secondary layout to `grid-cols-1 sm:grid-cols-2`, eliminating the orphan column while preserving multi-photo grids for 3+ photos. |
| **Business Portal Completeness** | `/business/profile`, `/business/deals`, and `/business/analytics` rendered static placeholder empty states with no interactive utility. | Upgraded all three tabs into interactive UI/UX Demo Preview workspaces (Storefront Profile Draft Editor, validated Drops & Deals Composer, and non-fabricated Demo Catalog Snapshot table). |

---

## 2. Accessibility & Interaction Hygiene (`web-design-guidelines`)

| Audit Area | Finding Before | Resolution Applied |
| --- | --- | --- |
| **Keyboard Skip Navigation** | No skip-to-content bypass link in `AppShell.tsx`. | Added `"Skip to main content"` link targeting `<main id="main-content" tabIndex={-1}>`. Verified present across all 37 Playwright route/viewport checks. |
| **Touch Target Compliance** | Small buttons (`sm`), card icon buttons, map floating controls, portal nav items, and like buttons fell below `44px` on touch screens. | Enforced `min-h-[44px]` / `h-11 w-11` on `< 1024px` across `Button`, `ShopCard`, `LocalfitMap`, `FilterButtonGroup`, `PortalLayout`, `Toast`, `ShopProfilePage`, `CommunityPages`, and `AuthAndProfilePages`. |
| **Modal Focus & Scroll Lock** | `Modal` and `LightboxModal` lacked body scroll locking and focus restoration when closed. | Added `document.body.style.overflow = 'hidden'` scroll lock, `overscroll-contain`, initial focus entry on open, and focus restoration to the triggering element on close. Added `Escape` close support to `BottomSheet`. |
| **Form Validation & Semantics** | Missing `name`, `autoComplete`, `spellCheck={false}` on technical inputs; validation errors did not shift focus to the first invalid control or bind `aria-invalid` / `aria-live="polite"`. | Updated `Input.tsx` with `aria-invalid` and `id="${id}-error"` live regions; wired focus-first-error handling in `ShopProfilePage`, `CommunityPages` (`SubmitShopPage`), `AuthAndProfilePages`, and `BusinessPages`. |
| **Destructive Action Safeguards** | Admin `Reject` button in `/admin/submissions` mutated submission status immediately on a single click. | Added a dedicated **Confirm Submission Rejection** `Modal` requiring explicit confirmation before marking a submission as rejected. Verified in Playwright Round 1. |
| **Icon & Button Labels** | Check-in like buttons lacked unique contextual `aria-label`s; decorative icons lacked `aria-hidden="true"`. | Added unique contextual `aria-label` attributes (`"Like check-in by [Author]"`) and `aria-hidden="true"` on decorative icons. |

---

## 3. React & Bundle Performance (`vercel-react-best-practices`)

| Optimization Rule | Before | After (Measured) |
| --- | --- | --- |
| **Route-Level Code Splitting (`bundle-dynamic-imports`)** | All routes including MapLibre GL JS (`MapPage`) and Supabase client (`AuthAndProfilePages`) loaded eagerly in the initial bundle. | Wrapped secondary routes in `React.lazy` + `<Suspense fallback={<RouteFallback />}>` in `src/App.tsx`, keeping `HomePage` eager. `MapPage-*.js` (`1.3 MB`) and `AuthAndProfilePages-*.js` (`760 KB`) are now deferred off the initial `/` load. |
| **O(1) State Lookups (`js-set-map-lookups`)** | Repeated `.includes()` / `.find()` linear scans over `savedShopIds`, `likedCheckinIds`, `claimedTaskIds`, and `shops` across cards and panels. | Memoized `shopBySlugMap` (`Map`), `savedShopSet`, `likedCheckinSet`, and `claimedTaskSet` (`Set`) inside `useAppState.tsx` and stabilized provider context `value` via `useMemo`. |
| **Referential Stability & Memoization (`rerender-memo`, `rerender-functional-setstate`)** | Unmemoized `ShopCard` and unstable callback closures triggered unnecessary re-renders on filter/like interactions. | Wrapped `ShopCard` in `React.memo`, stabilized `toggleLocalCheckinLike` and `toggleClaimTask` with refs, and memoized `ToastProvider` context value. |
| **Responsive Search Typing (`rerender-transitions`)** | Filtering catalog lists directly on every keystroke in `/discover` and `/map`. | Added `useDeferredValue(query)` in `DiscoverAndDirectoryPages.tsx` and `MapPage.tsx` to keep text input responsive under rapid typing. |
| **Cached Intl Formatters & Compositor Motion** | Repeated inline date/number formatting; non-compositor transitions on toasts. | Created cached `Intl.DateTimeFormat` (`formatShortDate`) and `Intl.NumberFormat` (`formatNumber`) helpers in `src/lib/formatters.ts` (covered by unit tests); migrated `Toast` animations to compositor-only `transform`/`opacity` via Motion `AnimatePresence`. |

---

## 4. Browser Critique & Fix Loop (Round 1 -> Round 2)

Visual inspection of real Playwright screenshots at `1440px`, `768px`, `390px`, and `360px` surfaced three concrete polish defects in Round 1, all fixed and re-verified in Round 2:

1. **Mobile `390px` 2-Photo Gallery Imbalance** (`ShopProfilePage.tsx`): Fixed orphan right column using `shop.photos.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'`.
2. **Mobile `390px` Breadcrumb Wrapping** (`ShopProfilePage.tsx`): Tightened top bar copy to single-line `Back to directory` / `View on map` with `whitespace-nowrap`.
3. **Mobile `360px` Hero Fold Rhythm & Modal Focus Lifecycle** (`HomePage.tsx`, `Primitives.tsx`): Compressed top spacing so the hero storefront photo anchors the initial `360x800` fold, and added explicit modal focus entry + focus restoration + `160ms` exit transition.

Round 2 Playwright verification confirmed **0 high/medium defects**, **0px horizontal overflow**, and **0 console errors or warnings**.

---

## 5. UI-10 Complete Interaction, Responsive, Visual, Accessibility & Performance Audit

### 5.1 Full Route & Button Sweep (All 51 Registered Routes + 3 Sub-Routes = 54 Routes)
- **Routes Audited in Chromium (`1440x900`)**: All **54** routes (22 public/auth/invite routes + 32 authenticated User, Contributor, Admin, and Business portal routes).
- **Route Registry Hygiene**: Updated the 15 legacy `implementedStatus: 'foundation_scaffold'` flags in `src/config/routes.ts` to `'functional'`; all **51/51** registered routes are now functional.
- **Button Audit**: Inspected **300** static `<button>`/`<Button>` definitions, **157** links, **30** forms, and **752** rendered buttons. Found and fixed **6** keyboard-dead `onMouseDown`-only recent-search controls (`GlobalSearch.tsx`, `DiscoverAndDirectoryPages.tsx`). Remaining dead controls: **0**.

### 5.2 Responsive 7-Breakpoint Audit (`360px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`)
- **Initial Sweep (77 route × viewport checks across 11 major routes)**: Surfaced 3 real horizontal overflow defects:
  1. `/checkins` at `360px` (`+32px` overflow) and `390px` (`+2px` overflow) — method filter bar (`All methods`, `GPS (Simulated)`, `Community Unverified`) lacked `flex-wrap`. **Fixed** in `CheckinsFeedPage.tsx` (`flex-wrap`, `max-w-full`, mobile touch targets).
  2. `/admin` at `1024px` (`+17px` overflow) — 4-column KPI grid squeezed beside the 240px sidebar. **Fixed** in `AdminPages.tsx` (`sm:grid-cols-2 xl:grid-cols-4`).
- **Post-Fix Sweep (63 route × viewport checks across all 7 widths)**: **0 overflows (`0px`)**, **0 broken images**, and verified MapLibre canvas rendering at `360px` (`360×688`), `768px` (`768×912`), and `1440px` (`1000×836`).

### 5.3 Visual & Accessibility Audit Findings Fixed
1. **Missing `<h1>` Landmark on `/map`**: Pass 1 caught `hasH1: false` on `/map` (only 1 of 54 routes). Added `<h1 className="sr-only">Interactive Ho Chi Minh City Fashion Map</h1>` in `MapPage.tsx` -> **54/54 routes** now have a semantic `<h1>`.
2. **Dialog `Tab` / `Shift+Tab` Focus Trap**: Pass 2 empirically confirmed keyboard `Tab` escaped `Modal` (`escapedModalBeforeFix: true`). Added `trapFocusInContainer` plus focus entry, body scroll lock, and focus restoration across `Modal`, `LightboxModal`, and `BottomSheet` in `Primitives.tsx`. Post-fix verification confirmed `escapedForward: false`, `escapedBackward: false`, `closedOnEscape: true`.
3. **Contributor Application ARIA Validation Semantics**: Added `aria-invalid`, `aria-describedby`, and `role="alert"` error elements across all 6 validated fields in `ContributorRecruitmentPage.tsx` and normalized placeholder ellipsis (`…`).
4. **Visual Screenshot Inspection**: Inspected live Chromium screenshots across `360px` Home, `360px` Check-ins (post-fix), `768px` Discover, `1024px` Admin (post-fix), `1440px` Map, and `1440px` Shop Profile — confirmed clean warm-alabaster editorial hierarchy, aligned cards, readable VND typography, and uncluttered map controls.

### 5.4 Performance Findings
- **Route Code Splitting**: `React.lazy` splits heavy route chunks (`MapPage` / MapLibre GL JS, `AdminPages`, `BusinessPages`, `ContributorPages`, `AuthAndProfilePages`) off the initial `/` entry bundle.
- **Measured Dev-Server Navigation Latency (54 routes)**: Average cold full-reload inspection time `960ms` (mostly Vite on-demand module transforms in dev); `/map` was slowest on cold load due to WebGL/MapLibre initialization. Client-side SPA transitions and search filtering (`useDeferredValue`) remain instantaneous with `0` console errors, `0` page errors, and `0` failed requests.
- **Image Loading**: Priority hero/lead photos use `loading="eager"` + `fetchPriority="high"`, secondary gallery/card photos use `loading="lazy"` + `decoding="async"`, and user-uploaded images strip EXIF via Canvas.
