# LOCALFIT — Unified Integration Architecture Plan

**Date:** 2026-11-29  
**Objective:** Unify UI-01 (Homepage & Navigation), UI-02 (Discovery & Search), and UI-03 (Interactive Map) onto a single domain model, shared search/filter engine, coherent URL contract, and unified editorial design system.

---

## 1. Shared Core Modules

1. **Canonical Domain Model (`src/types/domain.ts`)**
   - Single `Shop`, `Category`, `StyleTag`, `Area`, `Checkin`, `Collection`, `ShoppingRoute`, and `Deal` contract across frontend and Express API.
2. **Unified Search & Vietnamese Normalization Engine (`src/lib/searchEngine.ts`)**
   - `normalizeVietnameseSearch(text)`: Unicode NFD diacritic removal + `đ/Đ → d` + Ho Chi Minh City alias normalization (`Quận 1`/`Q.1`/`Q1` → `district 1`, `Quận 3`/`Q3` → `district 3`, `Thảo Điền` → `thao dien`, `Phú Nhuận` → `phu nhuan`, `Bình Thạnh` → `binh thanh`, `Sài Gòn` → `saigon`, `TP.HCM`/`HCM` → `ho chi minh city`).
   - `matchesVietnameseQuery(query, fields)`: Tokenized multi-word matching used identically by Homepage `GlobalSearch`, Discovery `DiscoveryExplorer`, Map `MapPage`, and Express `/api/shops` & `/api/geocode`.
   - `PriceFilterValue` & `isPriceFilterMatch`: Adds explicit `under-200k` (`shop.priceMinVnd <= 200_000`) alongside `budget`, `mid`, `premium`, and `luxury`.
   - Recent Searches Storage (`localfit:recent-searches:v1`): Versioned `localStorage` adapter storing up to 6 accent-deduplicated queries with individual removal and clear-all support.
   - URL Builders: `buildDiscoveryQueryString(state)` and `buildMapHandoffUrl(state)` guarantee lossless filter handoffs between Homepage, Discovery, and Map.
3. **Spatial & Map State Engine (`src/lib/mapEngine.ts`, `src/lib/mapState.ts`)**
   - `filterShops` & `sortShops` support category, style, district, price (`under-200k` included), Vietnamese query, visible map bounds, `openNowOnly`, `verifiedOnly`, `maxDistanceKm`, and `distance` sorting.
   - `resolveInitialMapState(searchParams, persisted)`: Applies explicit URL query params when arriving from Discovery `"Open on Map"` or Shop Detail `"View on map"`, and automatically restores full `sessionStorage` state (`localfit:map-state:v1`: camera center/zoom, active filters, query, `selectedShopSlug`) when returning to `/map` cleanly.
4. **Application State (`src/hooks/useAppState.tsx`)**
   - Parallel-fetches `/api/shops`, `/api/taxonomy`, and `/api/deals` on startup.
   - Exposes O(1) lookup maps (`shopBySlugMap`, `dealsByShopSlug`, `savedShopSet`, `likedCheckinSet`, `claimedTaskSet`).
   - Persists guest & member saved shops in `localStorage` (`localfit:saved-shops:v1`).

---

## 2. Cross-Module URL & Navigation Contract

| From | Action | Target URL | State Preserved |
| :--- | :--- | :--- | :--- |
| Homepage Hero / Header Search | Enter query (e.g. `Thảo Điền`) | `/discover?q=Th%E1%BA%A3o%20%C4%90i%E1%BB%81n` | Query persisted in Recent Searches + Discovery filters immediately |
| Homepage Category Shortcut | Click `Thrift` / `Y2K` / `Vintage` | `/discover?category=thrift` / `?style=y2k` | Category or style pre-selected on Discovery |
| Homepage Budget Hunter | Click `View budget spots` | `/discover?price=under-200k&sort=price-asc` | Under 200K + lowest price sort active |
| Homepage Hero CTA | Click `Explore Map` | `/map` | Restores last Map session or opens default HCMC view |
| Discovery Explorer | Click `Open on Map` / `View these N on map` | `/map?q=...&category=...&price=...&area=...&openNow=...&verified=...&sort=...` | All active Discovery filters & query applied on MapLibre canvas |
| Interactive Map | Click `View Profile` in `ShopPreviewPanel` | `/shop/:slug` (with `state: { fromMap: true }`) | Map camera, filters, and `selectedShopSlug` saved in `sessionStorage` |
| Shop Detail | Click `Back to map` | `/map` | Previous Map camera, filters, and `ShopPreviewPanel` restored cleanly |
| Any `ShopCard` / Shop Detail | Click `Save` → Account → `Saved Shops` | `/profile/saved` | Saved shop persisted in `localStorage` (`localfit:saved-shops:v1`) |

---

## 3. Navigation Shell & Viewport Budget

- **Desktop (`>= 1024px`):** Single sticky `64px` top bar (`LOCALFIT`, `Discover`, `Map`, `Shops`, `Check-ins`, `Collections`, `GlobalSearch`, `Contribute`, `UserMenu`). Footer hidden on `/map` so map fills `calc(100dvh - 64px)`.
- **Mobile (`< 1024px`):** Sticky `52px` compact header (`LOCALFIT`, Search button opening full search overlay, compact `UserMenu`) + fixed `60px` 5-tab bottom navigation (`Home`, `Map`, `Shops`, `Check-ins`, `Account`). Map fills `calc(100dvh - 112px)` cleanly with zero overlap.
