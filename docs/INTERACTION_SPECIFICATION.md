# LOCALFIT — Interaction Specification

Defines state transitions, keyboard behavior, form validation rules, animation budgets, and feedback contracts across LOCALFIT.

---

## 1. Navigation & Focus Flows
- **Skip Navigation**: First `Tab` on any route reveals `"Skip to main content"`, shifting focus to `<main id="main-content" tabIndex={-1}>`.
- **Route Transitions**: Secondary routes load via `React.lazy` + `<Suspense fallback={<RouteFallback />}>` inside `AppShell`, preventing stark white flashes and keeping `/` free of MapLibre (`1.3 MB`) and Supabase (`760 KB`) initial bundle weight.
- **Scroll Restoration**: `ScrollToTop` resets viewport to `top: 0` on pathname change. Headings apply `scroll-margin-top: 5.5rem` to clear the sticky header.
- **Keyboard Focus Visibility**: Every interactive control uses `:focus-visible` (`2px solid #111111`, `2px` offset) or form focus ring (`ring-2 ring-[#111111]/15`).

---

## 2. Overlays, Dialogs & Sheets
| Overlay | Open Trigger | Close Triggers | Scroll & Focus Contract |
| :--- | :--- | :--- | :--- |
| **Quick View `Modal`** | `Eye` button on `ShopCard` | `Escape`, backdrop click, `Close` button | Locks `document.body.style.overflow`, `overscroll-contain`, focuses modal panel on open, restores trigger focus on close. |
| **Add to List `Modal`** | `Add to List` button on `/shop/:slug` | `Escape`, backdrop click, `Close` button | Same dialog lock & focus-restore contract; toggles membership instantly with toast confirmation. |
| **Confirm Reject `Modal`** | `Reject` button on `/admin/submissions` | `Cancel`, `Escape`, backdrop click, `Confirm Reject` | Prevents accidental destructive moderation; calls `handleReview(id, 'rejected')` only on explicit confirmation. |
| **`LightboxModal`** | Clicking any photo on `/shop/:slug` | `Escape`, backdrop click, `Close` button | Locks body scroll; `ArrowLeft`/`ArrowRight` cycles photos; displays `index / total` counter (`tabular-nums`). |
| **Mobile `BottomSheet`** | Tapping a map pin or store row on `/map` (`< 1024px`) | `Escape`, backdrop click, `Close` button | Expand/collapse toggle (`72vh` ↔ `90vh`); `overscroll-contain`. |

---

## 3. Search, Filtering & Map Interactions
- **Deferred Filtering**: `/shops` and `/map` wrap the search `query` in `useDeferredValue(query)` so input typing stays 60fps while `filterShops` + `sortShops` recompute.
- **URL Sync**: `/map` syncs `category`, `area`, and `route` changes into `URLSearchParams` (`replace: true`) so filtered map views are shareable and reload-safe.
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
