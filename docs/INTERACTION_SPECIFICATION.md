# LOCALFIT — Interaction Specification

Defines state transitions, keyboard behavior, form validation rules, animation budgets, and feedback contracts across LOCALFIT.

---

## 1. Navigation, Global Search & User Menu Flows
- **Skip Navigation**: First `Tab` on any route reveals `"Skip to main content"`, shifting focus to `<main id="main-content" tabIndex={-1}>`.
- **Desktop & Mobile Active Navigation States**:
  - Desktop primary links (`Discover`, `Map`, `Shops`, `Check-ins`, `Collections`) render `aria-current="page"`, `#111111` SemiBold text, and a `2px` bottom ink bar when active.
  - Mobile fixed 5-tab bottom navigation (`Home`, `Map`, `Shops`, `Check-ins`, `Account`) renders `#C83E2B` active icon + SemiBold label (`aria-current="page"`).
- **Global Search (`GlobalSearch.tsx` + `src/lib/homepageEngine.ts`)**:
  - **Focus**: Focusing the desktop input (or opening the mobile Search sheet) opens the suggestions popover (`role="listbox"`) seeded with popular Saigon stores and categories.
  - **Input**: Typing filters shops (name, tagline, category, district, address, styles), categories, districts, and collections instantaneously.
  - **Keyboard Navigation**: `ArrowDown`, `ArrowUp`, `Home`, and `End` cycle highlighted suggestions with wrap-around and update `aria-activedescendant`; `Escape` dismisses the popover (or closes the mobile search dialog).
  - **Enter**: Navigates directly to the highlighted suggestion's route, or submits to `/shops?q=<query>` when no single suggestion is highlighted.
  - **Clear**: Clicking the `Clear search` (`X`) button resets the query, restores popular suggestions, and returns focus to the input.
  - **No-Result State**: Unmatched queries render an accessible `role="status"` empty state inside the popover with `Reset search` and `Browse all shops` actions.
- **User Menu (`UserMenu.tsx`)**:
  - Clicking `Account` (desktop) or the compact `User` icon (mobile) toggles an accessible `role="menu"` dropdown (`Escape` or outside click closes).
  - Guests can explore without forced registration while still seeing their live `Saved Shops` count, `My Collections`, `Check-in Log`, `Submit a Shop`, plus optional `Sign in` / `Register` links.
- **ShopCard Actions (`ShopCard.tsx`)**:
  - Clicking the photo or title opens `/shop/:slug`.
  - `Save` toggles `savedShopSet` with immediate fill change (`#C83E2B`), `aria-pressed`, and toast confirmation.
  - `Share` copies the canonical `/shop/:slug` URL via `navigator.clipboard` (with safe fallback) and dispatches a confirmation toast.
  - `Quick Preview` opens `ShopPreviewPanel` inside `Modal`.
- **Homepage Deep Links**:
  - Category shortcuts open `/category/:slug`; Explore Map opens `/map`; Discover Shops opens `/discover`; Collection cards open `/collections?slug=:slug` (highlighting that collection); Check-in cards open `/checkins?post=:id` (highlighting that post); Contributor CTAs open `/contributors` or `/submit-shop`.
- **Route Transitions & Scroll Restoration**: Secondary routes load via `React.lazy` + `<Suspense fallback={<RouteFallback />}>`. `ScrollToTop` resets viewport to `top: 0` on pathname change, and headings apply `scroll-margin-top: 5.5rem`.

---

## 2. Overlays, Dialogs & Sheets
| Overlay | Open Trigger | Close Triggers | Scroll & Focus Contract |
| :--- | :--- | :--- | :--- |
| **Mobile Search Dialog** | `Open search` button in mobile header (`< 1024px`) | `Escape`, `Close search` (`X`), or selecting a result | Locks `document.body.style.overflow`, auto-focuses search combobox on open, restores body scroll on close. |
| **Quick View `Modal`** | `Eye` button on `ShopCard` | `Escape`, backdrop click, `Close` button | Locks `document.body.style.overflow`, `overscroll-contain`, focuses modal panel on open, restores trigger focus on close. |
| **Add to List `Modal`** | `Add to List` button on `/shop/:slug` | `Escape`, backdrop click, `Close` button | Same dialog lock & focus-restore contract; toggles membership instantly with toast confirmation. |
| **Confirm Reject `Modal`** | `Reject` button on `/admin/submissions` | `Cancel`, `Escape`, backdrop click, `Confirm Reject` | Prevents accidental destructive moderation; calls `handleReview(id, 'rejected')` only on explicit confirmation. |
| **`LightboxModal`** | Clicking any photo on `/shop/:slug` | `Escape`, backdrop click, `Close` button | Locks body scroll; `ArrowLeft`/`ArrowRight` cycles photos; displays `index / total` counter (`tabular-nums`). |
| **Mobile `BottomSheet`** | Tapping a map pin or store row on `/map` (`< 1024px`) | `Escape`, backdrop click, `Close` button | Expand/collapse toggle (`72vh` ↔ `90vh`); `overscroll-contain`. |

---

## 3. Search, Filtering & Map Interactions
- **Deferred Filtering**: `/shops` and `/map` wrap the search `query` in `useDeferredValue(query)` so input typing stays 60fps while `filterShops` + `sortShops` recompute.
- **URL Sync**: `/map` syncs `category`, `area`, and `route` into `URLSearchParams` (`replace: true`), while `/discover` and `/shops` read initial `?q=`, `?category=`, `?price=`, `?sort=`, and `?area=` params cleanly.
- **Map Clustering & Selection**:
  - MapLibre GeoJSON source (`cluster: true`, `clusterRadius: 46`, `clusterMaxZoom: 14`) expands clusters on click (`getClusterExpansionZoom`).
  - Clicking an individual pin highlights the `#111111` selection ring, centers via `easeTo`, opens the desktop sidebar `ShopPreviewPanel` or mobile `BottomSheet`.
  - When offline/headless WebGL tiles time out, `LocalfitMap` degrades seamlessly to its interactive Saigon Cartographic Fallback with clickable category-colored markers.
- **Browser Geolocation**: Requested strictly on-demand via the `Crosshair` button (`aria-label="Center map on my current location"`). Permission denial shows a non-blocking status toast/banner and stays centered on District 1.

---

## 4. Forms, Validation & Feedback
- **Validation Policy**: All forms use `noValidate` + explicit Zod schemas (`src/lib/validators.ts`) or length checks; never silently substitute fallback values for empty required inputs.
- **Focus-First-Error**: Submitting an invalid form on `/login`, `/register`, `/shop/:slug` (check-in, review, inline collection), `/submit-shop`, `/profile/collections`, `/business/claim`, or `/business/deals` programmatically moves focus to the first invalid input and announces the error via `aria-live="polite"`.
- **Toast Feedback**: State-changing actions (save/unsave, add/remove collection, check-in publish, review publish, task claim/release, moderation review, business preview draft/drop) dispatch concise toasts via `ToastProvider` (`aria-live="polite"`, auto-dismiss `3.2s`, manual `44px` close button).

---

## 5. Motion & Reduced-Motion Rules
- Global `<MotionConfig reducedMotion="user">` wraps the router.
- `src/index.css` disables CSS animations/transitions and smooth scrolling under `@media (prefers-reduced-motion: reduce)`.
- Only GPU-composited properties (`transform`, `opacity`) animate (`Modal`, `Toast`, `BottomSheet`, `ShopCard` hover/tap, Hero entrance).
