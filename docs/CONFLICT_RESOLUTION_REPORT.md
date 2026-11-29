# LOCALFIT — Merge Conflict Resolution Report (Phase B)

**Date:** 2026-11-29  
**Source Commits Reconciled:** `dcc6c16` (UI-01) × `39dcfec` (UI-03) + New Unified UI-02 Implementation

---

## 1. Root Cause of Overwritten Features

During conflict resolution on GitHub when merging UI-03 (`39dcfec`) after UI-01 (`dcc6c16`), the UI-03 snapshot overwrote **9 shared files** back to their pre-UI-01 (`0b0b1ac`) versions while leaving 4 brand-new UI-01 files orphaned on disk:

### Orphaned UI-01 Files Found on Disk (Not Imported Anywhere in `39dcfec`)
1. `src/components/layout/GlobalSearch.tsx`
2. `src/components/layout/UserMenu.tsx`
3. `src/lib/homepageEngine.ts`
4. `src/lib/homepageEngine.test.ts`

### 9 Shared Files Reverted by `39dcfec` & Reconciled
| File | What `39dcfec` Overwrote / Changed | Reconciliation Applied |
| :--- | :--- | :--- |
| `src/components/layout/AppShell.tsx` | Replaced UI-01's 5-item desktop nav, `GlobalSearch`, `Contribute` CTA, `UserMenu`, mobile search overlay, and 4-column footer with legacy 4-item nav (`Discover`, `Map`, `Routes`, `Community`) and simplified mobile bar. | Restored full UI-01 header, search overlay, `UserMenu`, `Contribute` CTA, and 4-column footer while preserving exact `52px` mobile / `64px` desktop header height and `60px` mobile bottom nav height required by `MapPage.tsx`. |
| `src/features/discovery/HomePage.tsx` | Reverted UI-01's 10-section homepage (Trending, Hidden Gems, Budget Hunter, Weekend Hunt, Check-ins, Collections, New Shops, Contributor CTA) back to legacy 6-section layout. | Restored all 10 UI-01 sections, added Hero inline `GlobalSearch variant="hero"`, and implemented all 8 requested Category Shortcuts (`Vintage`, `Secondhand`, `Thrift`, `Streetwear`, `Local Brand`, `Sneakers & Skate`, `Accessories`, `Y2K`). Fixed `Map` Lucide icon import collision (`Map as MapIcon`). |
| `src/components/shops/ShopCard.tsx` | Reverted `aspectRatio`, hover secondary-photo crossfade, `Quick preview`, `Share` button, and `formatShortLocationCue`. | Reconciled all UI-01 card features with optional `distanceKm` (for UI-02 distance sort/filter) and subtle unboxed active `Deal` indicator from `useAppState().dealsByShopSlug`. |
| `src/features/discovery/DiscoverAndDirectoryPages.tsx` | Reverted `?sort=` and `?price=` URL handling to baseline directory. | Replaced with full unified UI-02 `DiscoveryExplorer` (Autocomplete, Recent Searches, Vietnamese accent-insensitive search, `Under 200K`, District, Style, Distance + geolocation, Open Now, Verified, Sort, Apply/Clear, active chips, `"Open on Map"` handoff, mobile above-the-fold collapsible filters). |
| `src/features/community/CommunityPages.tsx` | Reverted `?slug=` collection highlight and `?post=` check-in highlight used by Homepage cards. | Restored `?slug=` and `?post=` query highlighting and scroll focus on `CollectionsPage` and `CheckinsPage`. |
| `package.json` | Dropped `src/lib/homepageEngine.test.ts` from `"test"` script when adding `mapState.test.ts`. | Unified `"test"` script to execute all 6 test suites (`formatters`, `homepageEngine`, `mapEngine`, `mapState`, `searchEngine`, `validators`, plus `supabaseMigration` — 43 total tests). |
| `docs/BUTTON_INVENTORY.md` | Overwrote UI-01 homepage/nav button rows with Map-only inventory. | Unified into complete cross-module inventory covering Global Nav, Homepage, Discovery/Search, Interactive Map, Shop Detail, and Community. |
| `docs/INTERACTION_SPECIFICATION.md` | Overwrote UI-01 search/card interaction specs with Map-only specs. | Unified into complete cross-module interaction specification covering UI-01, UI-02, and UI-03 end-to-end. |
| `docs/PAGE_SPECIFICATIONS.md` | Overwrote UI-01 homepage 10-section spec with Map-only spec. | Unified with complete Homepage, Discovery/Directory, Interactive Map, and Shop Profile specifications. |

---

## 2. Additional Cross-Module Fixes During Integration

1. **Map Filter & Search Parity (`src/components/map/MapFilterPanel.tsx`, `src/features/map/MapPage.tsx`, `src/lib/mapState.ts`):**
   - Added `under-200k` (`<200k`) price tier support and `distance` (`Nearest first`) sort support so Discovery `"Open on Map"` handoffs carry every filter accurately.
   - Upgraded Map inline search and `/api/geocode` to use `matchesVietnameseQuery` for accented & unaccented Vietnamese parity.
   - Kept UI-03's `sessionStorage` camera/filter/selection restoration 100% intact when returning to `/map` without query parameters.
2. **Guest Saved List Persistence (`src/hooks/useAppState.tsx`):**
   - Persisted `savedShopSlugs` in versioned `localStorage` (`localfit:saved-shops:v1`) so saving any shop from Homepage, Discovery, Map, or Shop Detail survives both client-side navigation and full page reloads on `/profile/saved`.
3. **Map Loading Indicator Overlap Fix (`src/components/map/LocalfitMap.tsx`):**
   - Repositioned `Loading Ho Chi Minh City street map…` from vertical center to `top-[136px] lg:top-5` so it never collides with the bottom-right `ShopPreviewPanel` on desktop.
