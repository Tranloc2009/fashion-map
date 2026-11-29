# LOCALFIT — Unified Interaction Specification (UI-01 + UI-02 + UI-03)

**Last Updated:** 2026-11-29  
**Applies To:** Homepage, Global Search, Discovery & Directory, Interactive Map, Shop Profile, Saved List

---

## 1. Search & Vietnamese Normalization Interaction

- **Shared Engine (`src/lib/searchEngine.ts`):** Every search surface (Desktop Header `GlobalSearch`, Mobile Search Overlay, Homepage Hero `GlobalSearch`, Discovery `DiscoveryExplorer`, Map inline search, and Express `/api/shops` & `/api/geocode`) normalizes queries via Unicode NFD diacritic stripping, `đ/Đ → d`, and HCMC district alias expansion (`Quận 1`/`Q1` → `district 1`, `Thảo Điền` → `thao dien`, `Phú Nhuận` → `phu nhuan`, `Sài Gòn` → `saigon`).
- **Parity Guarantee:** Searching `"Thảo Điền"` and `"Thao Dien"` return the exact same shop list and result count across Homepage suggestions, Discovery results, and Interactive Map.
- **Keyboard Semantics:**
  - `Focus`: Opens dropdown showing Recent Searches (if stored) + popular/contextual suggestions.
  - `ArrowDown` / `ArrowUp` / `Home` / `End`: Cycles active suggestion (`aria-activedescendant`).
  - `Enter`: Navigates to highlighted suggestion OR submits full query to `/discover?q=...` and persists query to `localfit:recent-searches:v1` (max 6 entries, accent-deduplicated).
  - `Escape` or focus leaving container (`onBlur`): Dismisses dropdown cleanly without obscuring controls underneath.
  - Clear (`×`) button: Resets query immediately and returns focus to the input.
- **No-Result State:** Unmatched queries render an explicit empty state (`"No Saigon stores match this search"`) with a 1-click `"Clear search & filters"` recovery button that restores all 12 stores.

---

## 2. Discovery Filtering & Map Handoff Flow

1. **Instant + Explicit Apply:** Changing Category tabs, Price (`Under 200K` button or dropdown), District, Style, Distance, Open Now, Verified, or Sort updates results immediately via `useDeferredValue`, syncs URL query parameters (`?q=&category=&price=&area=&style=&dist=&openNow=&verified=&sort=`), and displays removable active filter chips. Clicking `Apply Filters` confirms the current result count with a live status toast.
2. **Mobile Above-the-Fold Behavior:** On viewports `< 768px`, the multi-select filter drawer starts collapsed so shop cards appear immediately above the fold; tapping `Filters (N)` expands/collapses all filter controls cleanly.
3. **Seamless Discovery → Map Handoff:** Clicking `"Open on Map"` or `"View these N on map"` constructs `/map?...` via `buildMapHandoffUrl`, preserving query, category, style, `under-200k` price band, district, `openNow`, `verified`, and sort directly onto the live MapLibre map.

---

## 3. Interactive Map & State Restoration Flow

1. **Single MapLibre Lifecycle:** `LocalfitMap` initializes MapLibre GL JS once and updates markers/clusters via `computeShopIdsSignature` diffing—no white flashes or reloads on filter changes.
2. **Selection & Preview:** Selecting any map marker, cluster leaf, or sidebar row highlights the store with a double-ring active marker, pans smoothly, and opens `ShopPreviewPanel` (floating bottom-right on desktop; `DraggableBottomSheet` on mobile).
3. **Area Search:** Manual user pan/zoom reveals `"Search this area"`; clicking constrains results to the visible viewport bounds.
4. **Honest Tile Failure Fallback:** If vector tiles fail or time out, an alert banner (`role="alert"`) offers `"Retry street map"` alongside a clearly labeled schematic directory fallback.
5. **Round-Trip Session Restoration (Journey 04):** Clicking `"View Profile"` from `ShopPreviewPanel` navigates to `/shop/:slug` with `{ fromMap: true }` while `sessionStorage` (`localfit:map-state:v1`) retains camera center/zoom, filters, query, and `selectedShopSlug`. Clicking `"Back to map"` restores the exact previous map state and preview card.

---

## 4. Guest-First Persistence (Save, Share, Recent Searches)

- **Zero Forced Registration:** Guests can browse Homepage, Discovery, Interactive Map, Shop Profiles, Routes, Collections, and Saved List (`/profile/saved`) without signing in.
- **Save Shop:** Clicking `Save` (`aria-pressed`) on any `ShopCard`, `ShopPreviewPanel`, or `ShopDetailPage` toggles `savedShopSlugs` in `localStorage` (`localfit:saved-shops:v1`), persists across page reloads, and immediately reflects in `/profile/saved`.
- **Share Link:** Clicking `Share` copies the canonical store URL via Clipboard API (with safe fallback) and surfaces an accessible confirmation toast (`role="status"`).

---

## 5. Shop Detail Experience Interactions (UI-04 — `/shop/:slug`)

1. **Unified Cover Gallery & Fullscreen Lightbox Viewer:** Inline `SHOP-NEXT-IMAGE` and `SHOP-PREVIOUS-IMAGE` cycle circularly across storefront and community check-in photos. Clicking the cover photo, `SHOP-GALLERY`, or any tile in `Community Photos` opens `LightboxModal` at that exact image with click arrows, thumbnail strip, and keyboard navigation (`ArrowRight`, `ArrowLeft`, `Escape` to close).
2. **Copy Address & Directions:** `SHOP-COPY-ADDRESS` copies the street address via Clipboard API, switches the button to `"Copied"` for 2.4s, and triggers a confirmation toast. `SHOP-DIRECTIONS` opens a sanitized HTTPS Google Maps walking directions link.
3. **Live Community Contributions:** `SHOP-CHECKIN` and `SHOP-WRITE-REVIEW` open validated modals (`checkinSchema`, `reviewSchema`), submit to Express API endpoints, and immediately prepend new check-ins/reviews while recalculating live check-in/review counts and average rating.
4. **Trust & Freshness Reporting:** `SHOP-REPORT` (`POST /api/shops/:slug/report`) and `SHOP-SUGGEST-EDIT` (`POST /api/shops/:slug/suggest-edit`) validate inputs via Zod schemas and return HTTP `201` with confirmation toasts. Stale listings (`>= 30` days since last update) surface a prominent `Needs Update` prompt linked directly to `SHOP-SUGGEST-EDIT`.
5. **Similar Shops Discovery Loop:** Clicking any `SHOP-SIMILAR` card transitions directly to `/shop/:relatedSlug`, resets scroll & gallery state, and loads the related store's complete profile.

