# LOCALFIT — Regression & End-to-End Test Report (Phase K)

**Date:** 2026-11-29  
**Environment:** Local Express + Vite dev server (`http://localhost:3000`), headless Chromium via `playwright-cli`, Node.js `node:test` + `tsx`

---

## 1. Automated Build, Typecheck & Unit Test Gates

| Gate | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| **TypeScript Lint** | `npm run lint` (`tsc --noEmit`) | **PASS** (0 errors) | Clean compile across all UI-01, UI-02, UI-03, and shared engine modules. |
| **Unit Tests** | `npm test` | **PASS** (43/43 tests, 0 failures) | Suites: `formatters.test.ts`, `homepageEngine.test.ts`, `mapEngine.test.ts`, `mapState.test.ts`, `searchEngine.test.ts`, `validators.test.ts`, `supabaseMigration.test.ts`. |
| **Production Build** | `npm run build` (`vite build`) | **PASS** | Clean production bundle generated with zero build warnings/errors. |

---

## 2. Cross-Module User Journeys Verified in Real Chromium (Round 2 Post-Fix)

| ID | Journey Description | Observed Browser Result | Status |
| :--- | :--- | :--- | :--- |
| **J01** | Homepage → Search Vietnamese WITH accents (`Thảo Điền`) → Discovery Results (verify identical to unaccented `Thao Dien`) → Shop Detail | Accented `Thảo Điền` returned **2 stores** (`Monolith Atelier`, `The Second Edit`); unaccented `Thao Dien` returned the **exact same 2 stores** (`identical: true`). Clicking first card opened `/shop/monolith-atelier` (`h1: "Monolith Atelier"`). | **PASS** |
| **J02** | Homepage → `Explore Map` → Select Shop (`Khu 14 Vintage Archive`) → `ShopPreviewPanel` → `View Profile` → Shop Detail | Live CARTO Positron map + markers rendered cleanly; clicking `Khu 14 Vintage Archive` opened `ShopPreviewPanel`; clicking `View Profile` navigated to `/shop/khu-14-vintage-archive` (`h1: "Khu 14 Vintage Archive"`). | **PASS** |
| **J03** | Discovery → Search `Vintage` → Filter `Under 200K` → Select District `Phu Nhuan` → `Apply Filters` → `Open on Map` | Discovery returned **2 matching stores** (`Kho Cu Workwear`, `PXL Thrift Club`); clicking `Open on Map` navigated to `/map?q=Vintage&price=under-200k&area=phu-nhuan` and rendered the **same 2 stores** on the Map. | **PASS** |
| **J04** | Map → Select Shop (`Khu 14 Vintage Archive`) → Shop Detail → `Back to map` → Restore Previous Map State | Returning via `Back to map` restored `/map` from `sessionStorage` with `ShopPreviewPanel` open on `Khu 14 Vintage Archive` and zero MapLibre errors. | **PASS** |
| **J05** | Homepage → Select Category (`Thrift`) → Discovery → Save Shop (`Lau Ba Thrift Loft`) → `/profile/saved` (after full reload) | Saving `Lau Ba Thrift Loft` persisted to `localStorage` (`localfit:saved-shops:v1`) and appeared immediately in `/profile/saved` for guest explorers even across full page reloads. | **PASS** |
| **J06** | Discovery → Search Nonexistent (`zzzznonexistentxyz`) → Empty State → `Clear` → Restore Results | Empty state displayed (`0` cards, `"No Saigon stores match this search"`); clicking Clear restored all **12** seeded HCMC stores. | **PASS** |
| **J07** | Shop Detail → Click `Share Link` → Copy Link Confirmation Toast | Clipboard copy triggered live toast `"Copied link for Monolith Atelier"` (`role="status"`). | **PASS** |

---

## 3. Defects Discovered in Round 1 QA & Fixed Before Round 2

1. **Saved Shops Not Persisting Across Page Reloads (Journey 05):** `useAppState` held `savedShopSlugs` in React state only. Fixed by persisting to versioned `localStorage` (`localfit:saved-shops:v1`); re-verified **PASS** in Round 2.
2. **Desktop Map Loading Pill Overlapping `ShopPreviewPanel` (`r1-map-1440.png`):** Vertical-center loading badge touched the left edge of the bottom-right preview card during initial tile load. Repositioned to `top-[136px] lg:top-5`; re-verified clean in `r2-map-1440.png`.
3. **Mobile Discovery Filter Panel Pushing Cards Below Fold (`r1-discover-390.png`):** On narrow screens (`390px`), expanded filter dropdowns pushed the first shop card below the fold. Changed initial `filtersExpanded` to `window.innerWidth >= 768`; re-verified in `r2-discover-390.png` (`firstCardTop: 549px`, visible above fold).
4. **Discovery Combobox Keyboard Focus Blur:** Added container `onBlur` dismissal on `searchBoxRef` so tabbing out of the search box closes the autocomplete overlay cleanly.
5. **TypeScript `Map` Identifier Shadowing (`HomePage.tsx`):** Aliased Lucide `Map` icon as `Map as MapIcon` so native `new Map(...)` compiles cleanly under `tsc --noEmit`.

---

## 4. Console, Network & Media Integrity

- **Console Errors:** `0` across all journeys and all 28 viewport×route checks.
- **Uncaught Page Errors:** `0`.
- **Failed API Requests (`>= 400`):** `0`.
- **Broken Images (`naturalWidth === 0`):** `0` across all tested pages and viewports.
- **Dead Links (`href="#"` or empty `href`):** `0`.
- **Recent Searches Persistence:** Confirmed `localStorage["localfit:recent-searches:v1"]` persisted `["zzzznonexistentxyz","Vintage","Thảo Điền"]`.
