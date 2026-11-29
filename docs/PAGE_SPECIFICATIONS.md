# LOCALFIT — Page Specifications

Complete UI/UX specification across LOCALFIT’s 51 routes (grouped into Public Discovery, Shop Profiles, Community, User Profile, Contributor, Admin, and Business portals). All pages run in zero-key UI/UX Demo Mode without requiring external Supabase or Geoapify credentials.

---

## 1. Public Discovery & Editorial Landing

### 1.1 UI-01 Global Navigation & Homepage (`/`)
- **Purpose**: Editorial Saigon fashion discovery landing page communicating local shopping, community field notes, and map exploration immediately without forcing registration.
- **Global Desktop Header (`>= 1024px`, `64px` sticky)**:
  - **Left**: `LOCALFIT` wordmark (`/`), followed by 5 single-line `NavLink` items (`Discover` `/discover`, `Map` `/map`, `Shops` `/shops`, `Check-ins` `/checkins`, `Collections` `/collections`). Active state uses `aria-current="page"`, `#111111` SemiBold ink, and a `2px` bottom `#111111` rule; inactive uses `#575752` with `#D8D8D1` hover underline.
  - **Right**: Live `GlobalSearch` combobox (`Search shops, districts…`), `Contribute` CTA (`/contributors`, active `#EFEFEB` + `#111111` border), and `UserMenu` dropdown (`Account` / user first name, guest-accessible saved count & sign-in links).
- **Global Mobile Header & Dedicated Bottom Navigation (`< 1024px`)**:
  - **Top Bar (`52px` sticky)**: Compact `LOCALFIT` wordmark on left; `44x44` `Open search` trigger (launches fullscreen Mobile Search dialog) + `44x44` compact `UserMenu` on right.
  - **Bottom Nav (`60px` fixed, `lg:hidden`)**: 5 equal-width tabs (`Home` `/`, `Map` `/map`, `Shops` `/shops`, `Check-ins` `/checkins`, `Account` `/profile`) with `#C83E2B` active state. Total mobile sticky chrome = `112px` (`12.0%–14.0%`, strictly `<= 15%` cap at `360px`, `390px`, `430px`).
- **Hero Section**:
  - 12-col `items-stretch` editorial split: 5-col copy (`h1` `"Map the hidden racks of Saigon."`, concise 2-line product pitch, primary `Explore Map` CTA -> `/map`, secondary `Discover Shops` CTA -> `/discover`, inline Saigon neighborhood shortcuts) + 7-col priority-loaded editorial photography (`16:10` on mobile, full-height stretch on desktop) + 4-column editorial KPI strip below.
- **10 Homepage Sections Specification**:

| # | Section Title | Subtitle | Image Ratio | Cards | Card Layout | Responsive Behavior | Loading State | Empty State | View-All Action |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Shop by Category** | Six curated tiers of Ho Chi Minh City independent fashion. | Typographic card | 6 | Hairline editorial card with title, `tabular-nums` shop count, 2-line description | `2`-col mobile -> `3`-col tablet -> `6`-col desktop | 6 `SkeletonBlock` cards | `EmptyState` with catalog reload | `All categories` -> `/discover` |
| 2 | **Trending in Saigon** | Most checked-in and bookmarked stores across Ho Chi Minh City right now. | `4:3` | 3 | `ShopCard` (click detail, Quick View, Share, Save, category, district, live hours, VND band, address cue) | `1`-col mobile -> `2`-col `sm` -> `3`-col `lg` | `ShopGridSkeleton` (3) | `EmptyState` / `ErrorState` retry | `View all trending` -> `/shops?sort=checkins` |
| 3 | **Hidden Gems** | Second-floor heritage lofts, leafy courtyards, and low-key consignment rooms worth the stairs. | `3:2` | 3 | `ShopCard` (`3:2` wide editorial proportion; deduplicated from Trending top 3) | `1`-col mobile -> `2`-col `sm` -> `3`-col `lg` | `ShopGridSkeleton` (3) | `EmptyState` | `Explore hidden spots` -> `/discover?sort=rating` |
| 4 | **Budget Hunter** | Honest Saigon thrift racks and vintage staples with verified entry-level pricing. | `4:3` | 3 | `ShopCard` sorted by lowest observed VND minimum (`<= 400k VND`) | `1`-col mobile -> `2`-col `sm` -> `3`-col `lg` | `ShopGridSkeleton` (3) | `EmptyState` | `All budget stores` -> `/discover?price=budget` |
| 5 | **Weekend Hunt** | Curated walking and motorbike routes connecting apartment blocks, alleyways, and local studios. | `16:9` | 3 | Route card with lead stop photo, district/stops/minutes mono metadata, `Preview on Map` + `Stop details` | `1`-col mobile/tablet -> `3`-col `lg` | 3 `SkeletonBlock` (`h-80`) | `EmptyState` | `All weekend routes` -> `/routes` |
| 6 | **Latest Community Check-ins** | Live rack notes, Saturday bale drops, and floor sightings posted by Saigon shoppers. | `16:10` | 3 | Field-note card with storefront photo, author, method & date, shop link, note quote, `Open post` (`/checkins?post=:id`) & optimistic Like button | `1`-col mobile -> `3`-col `md+` | 3 `SkeletonBlock` (`h-72`) | `EmptyState` | `All check-ins` -> `/checkins` |
| 7 | **Featured Collections** | Hand-picked lists built around silhouettes, budgets, and Vietnamese pattern-makers. | `16:10` | 3 | Editorial list card with cover photo, curator + stop count, title, 2-line blurb, `Open collection` (`/collections?slug=:slug`) | `1`-col mobile -> `3`-col `md+` | 3 `SkeletonBlock` (`h-72`) | `EmptyState` | `Explore collections` -> `/collections` |
| 8 | **New on LOCALFIT** | Recently mapped and field-checked Ho Chi Minh City storefronts. | `4:3` | 4 | `ShopCard` sorted chronologically by `createdAt` descending | `1`-col mobile -> `2`-col `sm` -> `4`-col `lg` | `ShopGridSkeleton` (4) | `EmptyState` | `View full directory` -> `/shops` |
| 9 | **Help keep Saigon’s fashion map accurate.** (Contributor Recruitment) | Spot an upstairs thrift loft, verify weekend opening hours, or join active Ho Chi Minh City data campaigns… | Typographic editorial split | 1 panel (3 numbered points) | 12-col asymmetric white architectural card with `Join Contributors` (`/contributors`) + `Submit a Shop` (`/submit-shop`) | Stacked mobile -> `7/5` split `lg` | Static immediate paint | N/A | `Join Contributors` -> `/contributors` |
| 10 | **Footer** | 4-column Saigon directory, exploration, districts/categories, and community portal links. | None | 4 columns | Clean editorial multi-column footer + quiet copyright row (hidden on fullscreen `/map`) | `2`-col mobile -> `4`-col `md+` | Static immediate paint | N/A | Direct links to core routes |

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
