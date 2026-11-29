# LOCALFIT — Component Inventory

Updated after applying `frontend-design`, `web-design-guidelines`, and `vercel-react-best-practices`.

| Component | Path | Purpose & UI/UX Upgrades |
| :--- | :--- | :--- |
| `Button` | `src/components/ui/Button.tsx` | Primary, secondary, ghost, danger button variants. Explicit `transition-[background-color,border-color,color,transform]`, `aria-busy`, `min-h-[44px]` mobile height on all sizes (`sm`/`md`/`lg`). |
| `FormField`, `Input`, `Select`, `Textarea` | `src/components/ui/Input.tsx` | Accessible form fields with `<label>`, `aria-invalid`, `id="${id}-error"` (`aria-live="polite"`), and `focus-visible` ink rings. |
| `Card` | `src/components/ui/Primitives.tsx` | Editorial hairline surface container (`#FFFFFF` + `#E3E3DD`). |
| `Modal` | `src/components/ui/Primitives.tsx` | Accessible `role="dialog" aria-modal="true"` with `AnimatePresence`, `Escape` close, backdrop click close, body scroll lock, `overscroll-contain`, automatic focus entry, and focus restoration on close. |
| `LightboxModal` | `src/components/ui/Primitives.tsx` | Fullscreen photography viewer (`aria-label="Storefront photography viewer"`) with keyboard `ArrowLeft`/`ArrowRight`/`Escape`, body scroll lock, and `44px` controls. |
| `BottomSheet` | `src/components/ui/Primitives.tsx` | Mobile-only (`lg:hidden`) expandable sheet (`72vh`/`90vh`) for `/map` previews with `Escape` close, `overscroll-contain`, and `44px` header buttons. |
| `FilterButtonGroup` | `src/components/ui/Primitives.tsx` | Horizontal scrollable `<button aria-pressed>` group (`min-h-[44px] sm:min-h-[40px]`). |
| `SkeletonBlock`, `ShopGridSkeleton` | `src/components/ui/Primitives.tsx` | Animated editorial loading placeholders with typographic `…` accessible label. |
| `EmptyState`, `ErrorState` | `src/components/ui/Primitives.tsx` | Consistent empty and retryable error states (`role="alert"`, `aria-live="polite"`). |
| `ResilientImage` | `src/components/ui/Primitives.tsx` | Zero-broken-image wrapper with `priority?: boolean` (`loading="eager"` + `fetchPriority="high"` for LCP hero images vs `loading="lazy"`), `decoding="async"`, `referrerPolicy="no-referrer"`, and editorial fallback card. |
| `ToastProvider`, `useToast` | `src/components/ui/Toast.tsx` | Compositor-only `AnimatePresence` + `motion.div` live toast stack with memoized context value and `44px` dismiss button. |
| `AppShell` | `src/components/layout/AppShell.tsx` | Accessible `"Skip to main content"` link, `<main id="main-content" tabIndex={-1}>`, 3-zone sticky top bar (`LOCALFIT` with `translate="no"`), 4-column sitemap footer, and mobile 4-tab bottom navigation. |
| `PortalLayout` | `src/components/layout/PortalLayout.tsx` | Responsive desktop sidebar / mobile horizontal tab strip (`min-h-[44px] lg:min-h-[40px]`) for User, Contributor, Admin, and Business portals. |
| `LocalfitMap` | `src/components/map/LocalfitMap.tsx` | MapLibre GL JS canvas (`CARTO Positron · Demo Map` fallback with optional Geoapify vector adapter), GeoJSON clustering, category markers, Browser Geolocation API, `44px` mobile map controls, and Saigon cartographic fallback. |
| `ShopCard` | `src/components/shops/ShopCard.tsx` | `React.memo`-wrapped 4:3 editorial shop card with O(1) `savedShopSet.has()`, dual-photo hover reveal, `44px` mobile Quick View & Bookmark icon buttons, and zero-pill metadata. |
| `ShopPreviewPanel` | `src/components/shops/ShopPreviewPanel.tsx` | Reusable store preview inside `Modal`, `/map` desktop sidebar, and mobile `BottomSheet` with live Saigon GMT+7 open status, external directions, Share, and Save actions. |
| `formatShortDate`, `formatNumber` | `src/lib/formatters.ts` | Cached `Intl.DateTimeFormat` and `Intl.NumberFormat` utilities covered by `src/lib/formatters.test.ts`. |
| `AppStateProvider`, `useAppState` | `src/hooks/useAppState.tsx` | Memoized context exposing O(1) `shopBySlugMap`, `savedShopSet`, `likedCheckinSet`, `claimedTaskSet`, stable ref-backed toggles, and production-safe demo role guard. |
