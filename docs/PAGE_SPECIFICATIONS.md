# LOCALFIT — Unified Page Specifications (UI-01 + UI-02 + UI-03)

**Last Updated:** 2026-11-29  
**Design System:** Editorial Streetwear × Urban Discovery × Modern Map (`#F7F7F5` stone canvas, `#111111` ink, `#C83E2B` burnt sienna accent, `#E3E3DD` hairline borders; Space Grotesk + Plus Jakarta Sans + JetBrains Mono)

---

## 1. Homepage (`/`, UI-01 — `HomePage.tsx`)

| # | Section | Image Ratio | Cards / Layout | Responsive Behavior | Loading / Empty / View-All |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | **Editorial Hero** | `16/10` (mobile), full-height column (`>=430px` desktop) | 2-column editorial split: headline, concise HCMC explainer, inline `GlobalSearch`, `Explore Map` + `Discover Shops` CTAs, guest note + hero photo | 1-col stack (`360px–1023px`), 12-col split (`1024px+`) | Priority image load (`loading="eager"`) |
| 1 | **Browse by Category** | Typographic color-indexed cards | **8 Category Shortcuts**: `Vintage`, `Secondhand`, `Thrift`, `Streetwear`, `Local Brand`, `Sneakers & Skate`, `Accessories`, `Y2K` | 2-col (`360px–639px`), 4-col (`640px+`) | View-all → `/discover` |
| 2 | **Trending Shops** | `4/3` | 3 `ShopCard`s ranked by check-ins & saves | 1-col → 2-col → 3-col | `ShopGridSkeleton` / `EmptyState` / `/discover?sort=checkins` |
| 3 | **Hidden Gems** | `3/2` | 3 visually distinct upstairs/alleyway `ShopCard`s | 1-col → 2-col → 3-col | `ShopGridSkeleton` / `EmptyState` / `/discover?sort=rating` |
| 4 | **Budget Hunter** | `4/3` | 3 shops starting under 200K VND | 1-col → 2-col → 3-col | `ShopGridSkeleton` / `EmptyState` / `/discover?price=under-200k&sort=price-asc` |
| 5 | **Weekend Hunt** | Editorial itinerary cards | 3 walkable HCMC shopping routes | 1-col → 3-col | `SkeletonBlock` / `EmptyState` / `/routes` |
| 6 | **Latest Community Check-ins** | `4/3` | 3 live shopper restock/fit notes with like toggle | 1-col → 3-col | `SkeletonBlock` / `EmptyState` / `/checkins` |
| 7 | **Featured Collections** | Editorial list cards | 3 curated shop shortlists | 1-col → 3-col | `SkeletonBlock` / `EmptyState` / `/collections` |
| 8 | **New Shops** | `4/5` | 4 recently mapped HCMC stores | 1-col → 2-col → 4-col | `ShopGridSkeleton` / `EmptyState` / `/shops` |
| 9 | **Contributor Recruitment** | Editorial banner | Field scout callout (`Become a Contributor` + `Submit a Shop`) | Stacked CTA on mobile, row on desktop | Navigates to `/contributors` & `/submit-shop` |
| 10 | **Footer** | 4-column structured links | Brand/Legal, Explore Saigon, Districts & Categories, Community & Portals | 1-col → 2-col → 4-col | Hidden on `/map` |

---

## 2. Discovery & Shop Directory (`/discover` & `/shops`, UI-02 — `DiscoverAndDirectoryPages.tsx`)

- **Header:** Page title (`Discover Stores` / `Saigon Shop Directory`), concise Vietnamese/English filter explainer, primary `"Open on Map"` handoff CTA (plus `"Submit Missing Shop"` on `/shops`).
- **Search Bar:** WAI-ARIA combobox supporting Vietnamese with/without accents, live autocomplete (Shops, Categories, Districts, Styles), persisted Recent Searches (`localfit:recent-searches:v1`), keyboard navigation, clear button, `Search` submit, and `Filters (N)` toggle.
- **Category Tabs:** Horizontal scrollable tabs for `All Categories` + all 6 HCMC fashion categories.
- **Advanced Filter Panel:** Expanded by default on `>= 768px`, collapsed by default on `< 768px` (ensuring first shop card renders above the fold on mobile). Includes `Price Band` (with `Under 200K VND`), `District`, `Style`, `Distance` (`2/5/10 km` + `Use my location`), `Sort By` (`Featured`, `Check-ins`, `Rating`, `Lowest Price`, `Nearest`), quick `Under 200K` toggle, `Open now`, `Field verified`, `Clear filters`, and `Apply Filters`.
- **Results Bar & Grid:** Accurate `Showing X of Y stores` counter, removable active filter chips, inline `"View these X on map →"` link, responsive 1/2/3-column `ShopCard` grid (`4/3` ratio, hover second photo, active deal cue, optional distance readout), and clean no-result recovery state.

---

## 3. Interactive Map (`/map`, UI-03 — `MapPage.tsx`)

- **Desktop (`>= 1024px`):** Full viewport height (`calc(100dvh - 64px)`). Left `360px` searchable store list + category quick tabs + expandable `MapFilterPanel` (`<200k` included); right full-bleed MapLibre GL JS street map with category-colored markers, clustering, top-right zoom/locate/reset controls, bottom-left legend, top-center loading indicator (`lg:top-5`), and floating bottom-right `ShopPreviewPanel`.
- **Mobile (`< 1024px`):** Full viewport height (`calc(100dvh - 112px)` between `52px` header and `60px` bottom nav). Floating search + filter + `List`/`Map` toggle bar, MapLibre canvas, and `DraggableBottomSheet` for store list & `ShopPreviewPanel`.
- **State Persistence:** Saves camera, filters, query, and `selectedShopSlug` to `sessionStorage` (`localfit:map-state:v1`) and restores seamlessly on return from `/shop/:slug`.

---

## 4. Shop Profile (`/shop/:slug` — `ShopDetailPage.tsx`)

- Back navigation (`Back to map` when opened from `/map`, otherwise `Back to directory`) + `View on map` CTA.
- Responsive photo gallery (1-photo editorial frame or 2-photo stacked/split grid with lightbox expand).
- Store identity, live HCMC open/closed status (UTC+7), field-verified badge, exact street address & coordinates, VND price band, Instagram handle, style tags, `Get Directions`, `Save` (`localStorage`-persisted), `Add to List`, and `Share Link` (clipboard + toast).
- Full Saigon weekly opening hours, observed rack prices, community check-ins, and nearby stores.
