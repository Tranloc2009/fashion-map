# LOCALFIT — Pre-Enhancement Design, Accessibility & React Architecture Audit

**Skills Applied:**
1. `frontend-design` (`.agents/skills/frontend-design/SKILL.md` + built-in constitution)
2. `web-design-guidelines` (`.agents/skills/web-design-guidelines/references/command.md`)
3. `vercel-react-best-practices` (`.agents/skills/vercel-react-best-practices/SKILL.md`)

---

## 1. File-by-File Findings (Terse Web Design Guidelines Format)

### `index.html`
- `index.html:6` — Missing `<meta name="theme-color" content="#F7F7F5" />` matching chalk canvas surface.

### `src/index.css`
- `src/index.css:21` — Missing `touch-action: manipulation` and intentional `-webkit-tap-highlight-color` on interactive elements.
- `src/index.css:29` — Missing `scroll-margin-top` on heading anchors (`scroll-mt-20`).
- `src/index.css:34` — Global focus rule uses `outline-color` only; needs crisp `:focus-visible` ring guarantee without suppressing keyboard indicators.

### `src/components/layout/AppShell.tsx`
- `src/components/layout/AppShell.tsx:33` — Missing Skip-to-main-content link (`<a href="#main-content">`) and `<main id="main-content">` landmark target.
- `src/components/layout/AppShell.tsx:41` — Brand wordmark `LOCALFIT` missing `translate="no"`.
- `src/components/layout/AppShell.tsx:68` — Top bar CTA `min-h-[38px]` falls below `44px` mobile touch target guideline (`min-h-[44px] lg:min-h-[40px]`).
- `src/components/layout/AppShell.tsx:79` — On fullscreen `/map`, `<main>` applies `pb-20` which leaves extra scroll below map container; should omit `pb-20` when `fullBleed` is true.

### `src/components/ui/Button.tsx`
- `src/components/ui/Button.tsx:24` — `size="sm"` uses `min-h-[38px]`; on coarse/mobile viewports should be `min-h-[44px] sm:min-h-[38px]` to preserve 44px touch targets.
- `src/components/ui/Button.tsx:43` — `transition-colors` omits `transform` despite `active:scale-[0.99]`; should list `transition-[background-color,border-color,color,transform]`.

### `src/components/ui/Input.tsx`
- `src/components/ui/Input.tsx:31` — Uses `focus:outline-none` without a high-contrast `focus-visible:ring-2` replacement; needs `focus-visible:ring-2 focus-visible:ring-[#111111]/15 focus-visible:border-[#111111]`.
- `src/components/ui/Input.tsx:69` — Same `focus:outline-none` issue on `Textarea`.
- `src/components/ui/Input.tsx:12` — `FormField` error `<p>` should have an `id={`${id}-error`}` so controls can bind `aria-describedby` / `aria-invalid`.

### `src/components/ui/Primitives.tsx`
- `src/components/ui/Primitives.tsx:75` — `Modal` scroll container missing `overscroll-contain` (`overscroll-behavior: contain`).
- `src/components/ui/Primitives.tsx:265` — `BottomSheet` scroll container missing `overscroll-contain`; close & expand buttons need explicit `cursor-pointer`.
- `src/components/ui/Primitives.tsx:410` — `ResilientImage` missing `loading="lazy"` / `decoding="async"` default and `priority` (`fetchPriority="high"`) option for hero/above-the-fold photography.
- `src/components/ui/Primitives.tsx:294` — `FilterButtonGroup` buttons use `min-h-[40px]`; upgrade to `min-h-[44px] sm:min-h-[40px]` for mobile tap comfort.

### `src/components/ui/Toast.tsx`
- `src/components/ui/Toast.tsx:36` — Toasts appear/disappear abruptly without `AnimatePresence` compositor entry/exit; dismiss button `p-1` is smaller than 44px touch target.

### `src/components/shops/ShopCard.tsx`
- `src/components/shops/ShopCard.tsx:65` — Quick preview & bookmark buttons are `min-h-[40px] min-w-[40px]`; upgrade to `min-h-[44px] min-w-[44px]`.
- `src/components/shops/ShopCard.tsx:11` — Not wrapped in `React.memo` (`vercel-react-best-practices`: `rerender-memo`), causing unnecessary re-renders when unrelated modal/filter state updates.

### `src/hooks/useAppState.tsx` & `src/App.tsx` (`vercel-react-best-practices`)
- `src/App.tsx:6` — All 11 route modules (including `maplibre-gl` via `MapPage`) are eagerly bundled (`bundle-dynamic-imports` violation). Route-level `React.lazy` + `<Suspense>` reduces initial `/` JS payload significantly.
- `src/hooks/useAppState.tsx:120` — `savedShopSlugs`, `likedCheckinIds`, `claimedTaskIds` perform repeated `Array.prototype.includes()` lookups (`js-set-map-lookups`); expose memoized `Set`s and `shopBySlugMap` (`Map`).
- `src/hooks/useAppState.tsx:221` — `toggleLocalCheckinLike` and `toggleClaimTask` capture array state in deps instead of functional `setState` (`rerender-functional-setstate`), destabilizing callbacks and context value.

### `src/features/map/MapPage.tsx` & `src/features/discovery/DiscoverAndDirectoryPages.tsx`
- `src/features/map/MapPage.tsx:79` — Search input filters synchronously on every keystroke; wrap query with `useDeferredValue` (`rerender-use-deferred-value`), add `autoComplete="off"`, `name="q"`, and typographic `…` placeholder.
- `src/features/map/MapPage.tsx:85` — `focus:outline-none` without `focus-visible:ring-2` replacement.
- `src/features/map/MapPage.tsx:162` — Mobile Map/List toggle buttons use `min-h-[36px]`; upgrade to `min-h-[42px]` so touch targets are comfortable at 360px–430px.
- `src/features/discovery/DiscoverAndDirectoryPages.tsx:194` — Directory search input missing `useDeferredValue`, `autoComplete="off"`, and `focus-visible:ring-2`.

### `src/features/shops/ShopProfilePage.tsx` & `src/features/community/CommunityPages.tsx`
- `src/features/shops/ShopProfilePage.tsx:393` — Uses raw `new Date(...).toLocaleDateString()` instead of `Intl.DateTimeFormat` (`web-design-guidelines`: Locale & i18n).
- `src/features/shops/ShopProfilePage.tsx:396` — Check-in like button is `min-h-[36px]`; upgrade to `min-h-[44px] sm:min-h-[38px]`.
- `src/features/community/CommunityPages.tsx:282` — Avoid template `→` arrow suffix on plain text links where crisp icon or direct CTA label works cleaner (`frontend-design`).

### `src/features/authentication/AuthAndProfilePages.tsx`
- `src/features/authentication/AuthAndProfilePages.tsx:114` — Email input lacks `name="email"`, `autoComplete="email"`, `spellCheck={false}`; password input lacks `name="password"` and `autoComplete={mode === 'login' ? 'current-password' : 'new-password'}`.
- `src/features/authentication/AuthAndProfilePages.tsx:36` — Validation error does not move focus to the first invalid field (`web-design-guidelines`: Forms).

### `src/features/admin/AdminPages.tsx` & `src/features/business/BusinessPages.tsx`
- `src/features/admin/AdminPages.tsx:313` — Destructive `Reject` moderation button executes immediately without confirmation (`web-design-guidelines`: Destructive actions need confirmation modal).
- `src/features/business/BusinessPages.tsx:166` — `profile`, `deals`, and `analytics` tabs render static empty states instead of interactive UI/UX demo editors clearly labeled as local preview mode.

---

## 2. Design Token Improvement Proposal (Part 5 Compliance)

**Decision:** Preserve all established brand tokens (`#F7F7F5` Canvas, `#FFFFFF` Surface, `#111111` Primary Ink, `#575752` Secondary Ink, `#C83E2B` Accent, `#1D4ED8` Cobalt; `Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`) without altering brand identity.

**Proposed Additive Token Enhancements (Non-Breaking):**
1. **Focus Ring Token (`focusRing`)**: `0 0 0 2px #F7F7F5, 0 0 0 4px #111111` — guarantees WCAG AA keyboard focus visibility over both chalk (`#F7F7F5`) and white (`#FFFFFF`) surfaces.
2. **Motion Curves & Durations (`motion`)**: Formalize `editorialEase: [0.16, 1, 0.3, 1]`, `fastMs: 150`, `standardMs: 220`, `sheetMs: 240` inside `src/config/designTokens.ts` so every component shares one rhythmic curve.
3. **Touch Target Tokens (`touch`)**: Formalize `mobileMinPx: 44`, `desktopMinPx: 40`, `mobileStickyCapPercent: 15` to keep responsive audits enforceable across breakpoints (`360px`–`1440px`).
