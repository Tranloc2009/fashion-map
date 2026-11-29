# LOCALFIT — Page Specifications

Complete UI/UX specification across LOCALFIT’s 51 routes (grouped into Public Discovery, Shop Profiles, Community, User Profile, Contributor, Admin, and Business portals). All pages run in zero-key UI/UX Demo Mode without requiring external Supabase or Geoapify credentials.

---

## 1. Public Discovery & Editorial Landing

### 1.1 Homepage (`/`)
- **Purpose**: High-craft Saigon fashion index landing page driving users straight to `/map` and curated stores.
- **Layout**:
  - **Hero Split (12-col)**: 5-col typography/actions (`h1` Bricolage Grotesque, 2 balanced CTAs `Open Interactive Map` + `Browse Directory`, inline category counts) + 7-col eager-loaded LCP editorial photo (`priority` prop). Mobile `< lg` uses tightened vertical spacing so the hero photo enters the fold at `360px`/`390px`.
  - **Directory Metrics Strip**: Full-width 2×2 mobile / 4-col desktop editorial KPI band (`tabular-nums` JetBrains Mono).
  - **Featured Saigon Stores**: Instant `FilterButtonGroup` + 3-col `ShopCard` grid with Quick View `Modal` and Save bookmarking.
  - **Saigon Shopping Routes Preview**: 2-col curated itinerary cards linking directly to `/map?route=<slug>` and `/routes`.
  - **Neighborhood Index + Contributor CTA**: 7-col interactive Saigon district index (direct map pin links) + 5-col contributor card.
- **States**: Loading (`ShopGridSkeleton`), Error (`ErrorState` with retry), Empty (fallback filter), Interactive Quick View `Modal`.

### 1.2 Discover (`/discover`), Directory (`/shops`), Taxonomy (`/category/:slug`, `/style/:slug`, `/area/:slug`)
- **Purpose**: Structured browsing by garment category, style taxonomy, district, VND price tier, and search keyword.
- **Controls**:
  - `/discover`: `FilterButtonGroup` (Category) + Style, Price Tier, Sort `<select>` controls (`min-h-[44px] sm:min-h-[40px]`) + live result count.
  - `/shops`: `useDeferredValue`-backed search input (`name="q"`, `autoComplete="off"`, `…` placeholder) + Category, District, Sort selects.
  - Taxonomy routes: Filtered header with kicker, title, description, and direct deep-link (`View on interactive map`).

### 1.3 Interactive Map (`/map`)
- **Purpose**: Full-bleed Ho Chi Minh City map discovery workspace powered by MapLibre GL JS (`CARTO Positron · Demo Map`).
- **Layout**:
  - **Top Filter Toolbar**: Search/geocode input (`useDeferredValue` + `Locate` button), District select, Desktop Sort select, Mobile `Map` / `List (N)` segmented toggle (`min-h-[44px]`), horizontal category `FilterButtonGroup`, and dismissible deep-linked Route banner (`?route=<slug>`).
  - **Desktop Split (`>= 1024px`)**: `400px–430px` scrollable sidebar (store list ↔ animated `ShopPreviewPanel`) + full-height MapLibre canvas with floating `Zoom In`, `Zoom Out`, `Locate Me`, `Reset View` buttons, desktop category pin legend, and explicit `CARTO Positron · Demo Map` attribution.
  - **Mobile (`< 1024px`)**: Toggle between full-height Map canvas (with expandable `BottomSheet` on marker tap) and full-width List view.
- **Deep Links**: Supports `?category=`, `?area=`, `?route=`, and `?shop=`.

---

## 2. Shop Profile (`/shop/:slug`)
- **Purpose**: Complete editorial storefront dossier with photography, hours, rack pricing, check-ins, and reviews.
- **Layout**:
  - Single-row top breadcrumb (`Back to directory` | `View on map`).
  - **12-col Split**: 7-col interactive gallery (eager `priority` lead photo + responsive secondary grid using `grid-cols-1 sm:grid-cols-2` for 2-photo listings and `grid-cols-2` for 3+ photos; clicking any image launches `LightboxModal`) + 5-col sticky info card (metadata line, description, address & coordinates, VND band, Instagram, style links, `Get Directions`, `Save`, `Add to List` modal, `Share Link`).
  - **Hours & Rack Prices**: 2-col Saigon GMT+7 weekly schedule (today highlighted with live open/closed badge) + observed VND price band log.
  - **Community Check-ins & Reviews**: 5-col forms (`Log a Check-in`, `Write a Review` with 5-star `44px` buttons & Zod validation + focus-first-error) + 7-col live feeds with `Intl` formatted dates and `44px` mobile like toggles.
  - **More Stores Nearby**: 3-col related `ShopCard` grid.

---

## 3. Community & Editorial Routes
- `/collections`: 3-col editorial collections linking to member stores and `/profile/collections`.
- `/deals`: Active Saigon drops & check-in perks with validity dates and store CTAs.
- `/routes`: Multi-stop walking/motorbike itineraries with numbered stops, direct map route previews, and per-stop external directions.
- `/checkins`: Filterable (`All` / `GPS Check-ins` / `Community Notes`) community field log with optimistic likes and `Intl` date formatting.
- `/contributors`: Public field network overview + active Saigon campaigns with dual-ledger transparency.
- `/submit-shop`: Validated contributor intake form (auto-fills district coordinates, focuses first invalid field on error, queues into moderation demo store).
- `/about`, `/privacy`, `/terms`: Crisp single-column editorial & policy pages.

---

## 4. Authenticated & Role-Based Portals (`PortalLayout`)
- **Auth & Profile (`/login`, `/register`, `/profile/*` — 8 routes)**:
  - Accessible email/password forms (`autoComplete`, `spellCheck={false}`, focus-first-error).
  - Development-only Role Switcher strictly hidden in production (`isDemoRoleSimulationAllowed()`).
  - Profile Overview, Saved Shops, Check-in History, Personal Collections manager (create list, remove store), dynamic Saigon Explorer Badges, and Account Settings.
- **Contributor Portal (`/contributor/*` — 5 routes)**:
  - Dashboard KPIs (strictly separating non-monetary `contributor_points_ledger` from `contributor_reward_ledger`), Claim/Release Field Tasks, My Submissions status log, Dual-Ledger audit view, and Active Campaigns.
- **Admin Control Center (`/admin/*` — 16 routes)**:
  - Operations Overview, Shop Inventory table, Submission Moderation Queue (anti-self-approval check + **Confirmation Modal before destructive `Reject`**), Campaign Budgets, Dual-Ledger Audit, Data Quality Checks, Platform Integration Status (`/admin/settings` confirming paused external APIs & production demo-admin lock), and schema-backed governance views.
- **Shop Owner Portal (`/business/*` — 5 routes)**:
  - Dashboard of claimed Saigon stores, Ownership Claim form (validated + focus-first-error), interactive **Storefront Profile Editor** (UI/UX demo draft), interactive **Drops & Deals Manager** (draft & schedule preview drops), and **Storefront Engagement Overview** (non-fabricated catalog counts clearly labeled as demo snapshot).
