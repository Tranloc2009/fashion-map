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

## 4. Shop Detail Experience (`/shop/:slug`, UI-04 — `ShopProfilePage.tsx`, `shopDetailEngine.ts`)

Redesigned into a decision-oriented editorial store profile with **13 structured sections** (`data-section`) and **12 verified controls** (`data-control`):

1. **Cover Gallery (`cover-gallery`)**: `16/10` storefront hero with inline `SHOP-PREVIOUS-IMAGE` / `SHOP-NEXT-IMAGE` stepping, unified storefront + community photo counter (`1 / N`), caption overlay, `SHOP-GALLERY` fullscreen trigger (`View photo` / `All N photos`), and selectable thumbnail strip.
2. **Shop Identity (`shop-identity`)**: Sticky desktop rail with live HCMC open/closed status (UTC+7), district link, star rating summary, store H1 & tagline, typical VND price snapshot, trust badges, primary `SHOP-DIRECTIONS`, `SHOP-SAVE`, `SHOP-SHARE`, `SHOP-CHECKIN`, `Add List`, `SHOP-SUGGEST-EDIT`, `SHOP-REPORT`, and `Claim listing` (when unclaimed).
3. **Category & Style Tags (`category-styles`)**: Direct links to `/discover?category=...` and `/discover?style=...` (with clean `Y2K` acronym casing).
4. **Price Range (`price-range`)**: Transparent VND band, tier label, last-updated date & observation source summary, explicit non-uniform pricing disclaimer (*"Observed VND range varies by garment category, fabric weight, condition, and vintage rarity—not all items in-store cost the same."*), and itemized observed rack prices.
5. **Rating Summary (`rating-summary`)**: Live average out of 5.0, decision label, 5★–1★ distribution bars, review/check-in/save totals, and `SHOP-WRITE-REVIEW`.
6. **Address (`address`)**: Full HCMC street & floor/alley address, exact coordinates, `Open on Map`, `SHOP-COPY-ADDRESS`, and `SHOP-DIRECTIONS`.
7. **Opening Hours (`opening-hours`)**: Live HCMC GMT+7 status + full 7-day schedule highlighting today.
8. **Social Links (`social-links`)**: Sanitized external links for Instagram, Website, and clickable Phone (with Suggest Edit prompt when empty).
9. **Overview (`overview`)**: Editorial store description, active in-store deal callout (when present), and **Trust Provenance Ledger** explicitly distinguishing **Verified Information**, **Owner Claimed**, **Community Submitted**, and **Needs Update** (triggered at 30+ days since last check).
10. **Community Photos (`community-photos`)**: Dedicated shopper sighting photo grid clicking directly into `LightboxModal` at the photo's unified index.
11. **Check-ins (`check-ins`)**: Live community notes feed with like toggle and `SHOP-CHECKIN` modal composer.
12. **Reviews (`reviews`)**: Live shopper reviews feed with `SHOP-WRITE-REVIEW` modal composer.
13. **Similar Shops (`similar-shops`)**: 3 related HCMC stores ranked by category, shared styles, district, and Haversine distance (`SHOP-SIMILAR` cards).

---

## 5. Authentication & User Profile (`/login`, `/register`, `/profile*`, UI-05 — `AuthPages.tsx`, `ProfilePages.tsx`, `authProfileEngine.ts`)

1. **Sign In (`/login`)**: 2-column editorial layout pairing guest-first reassurance (*"No account needed to explore"* with `Browse directory` & `Open Saigon map` shortcuts) with an honest **Demo Mode — Local UI Preview Only** disclosure banner, `Email` + `Password` fields, `Show`/`Hide` password toggle, `Remember session` toggle, `Sign in (Demo Preview)` submit, `Forgot password?` modal flow, `Create account` link, and an isolated **Development Tool — Demo Role Switcher**.
2. **Create Account (`/register`)**: Full 6-field registration form (`Display name`, `Username` with auto-sanitization, `Email`, `Password` with live 4-segment strength indicator, `Confirm password`, and `Terms acceptance` linking to `/terms` & `/privacy`) validated via `registerSchema`, plus the same explicit Demo Mode honesty notice.
3. **Profile Overview (`/profile`)**: Displays `Avatar` (deterministic initials badge), `Display name`, `@username`, `Bio`, explicit **Demo Preview Session** notice (for signed-in demo users) or non-blocking **Guest Explorer** onboarding prompt (for guests), 4-metric strip (`Saved Shops`, `Check-ins`, `Collections`, `Badges`), and quick preview sections for saved stores, recent check-ins, collections, and badges.
4. **Profile Sub-Routes (`/profile/saved`, `/profile/checkins`, `/profile/collections`, `/profile/badges`)**:
   - **Saved Shops (`/profile/saved`)**: Accessible to guests (device-local bookmarks) and signed-in members alike.
   - **Check-in History (`/profile/checkins`)**: Lists community check-ins with quick navigation back to shops.
   - **Collections (`/profile/collections`)**: Displays curated & personal shopping shortlists with inline `+ New List` creation.
   - **Badges (`/profile/badges`)**: Displays 5 Saigon explorer milestone badges (`First Find`, `Alleyway Scout`, `District Hopper`, `Curator`, `Budget Hunter`) with live unlock progress bars.
5. **Account Settings (`/profile/settings`)**:
   - **Guest UX Rule**: Public discovery never forces login, while `/profile/settings` explicitly gates personal account settings behind an accessible onboarding card (`Sign in`, `Create account`, or `Continue exploring as guest`).
   - **5 Structured Settings Sections** (signed in): `Personal information` (`settings-personal`), `Privacy` (`settings-privacy`), `Notifications` (`settings-notifications`), `Location permissions` (`settings-location`), and `Account preferences` (`settings-account`), followed by the clearly separated **Development Functionality — Demo Role Switcher**.

---

## 6. Community & Check-in Experience (`/checkins`, `/checkin/create`, `/profile/checkins`, UI-06 — `CheckinsFeedPage.tsx`, `CreateCheckinPage.tsx`, `CheckinCard.tsx`, `checkinEngine.ts`)

1. **Community Check-in Feed (`/checkins`)**:
   - **6 Feed Views**: `Latest`, `Popular`, `Nearby` (activates only when location permission & coordinates are available, with clear permission request, denied/retry states, and District 1 demo preview), `Vintage`, `Streetwear`, and `Local Brand`, plus a secondary method filter (`All methods`, `GPS (Simulated)`, `Community Unverified`).
   - **Honest Demo Engagement**: Seed counts remain modest and an inline privacy/demo notice clearly explains that counts reflect starter examples and local session actions only (zero fabricated viral statistics).
   - **Post Actions (`CheckinCard`)**: Every card supports `Like`, expandable inline `Comment` thread + composer, `Share` (link copy), `Save` (persisted locally), and `Report` (validated moderation dialog).
2. **Check-in Composer (`/checkin/create`)**:
   - **Two Separate Methods**: `GPS Verified (Simulated Prototype)` with location permission request, loading spinner, accuracy readout (`±X m`), storefront proximity eligibility (`≤250 m`), permission-denied + retry states, and explicit disclosure that no real backend Verified badge is issued; and `Community Unverified` requiring zero GPS access.
   - **All 9 Required Controls**: `CHECKIN-SELECT-SHOP` (Vietnamese/English searchable shop modal), `CHECKIN-ADD-PHOTO` (with local HTML Canvas EXIF/GPS metadata stripping), `CHECKIN-REMOVE-PHOTO`, `CHECKIN-GPS`, `CHECKIN-COMMUNITY`, `CHECKIN-VISIBILITY` (`Public`, `Friends`, `Private`), `CHECKIN-SAVE-DRAFT` (`localfit:checkin-draft:v1`), `CHECKIN-PUBLISH`, and `CHECKIN-CANCEL` (unsaved changes confirmation dialog).
   - **Strict Location Privacy**: Exact GPS coordinates are never stored on or returned by public check-in posts — only shop name and coarse HCMC district are published.
3. **Profile Check-in History (`/profile/checkins`)**:
   - Displays `All Visible`, `My Visits`, and `Saved Posts` tabs using the unified `CheckinCard` with visibility labels (`Public`, `Friends only`, `Private`) and a direct `New Check-in` CTA.

---

## 7. Contributor Network (`/contributors`, `/contributors/invite/:token`, `/contributor/*`, UI-07 — `ContributorRecruitmentPage.tsx`, `ContributorInvitationPage.tsx`, `TaskDetailPanel.tsx`, `ContributorPages.tsx`, `contributorEngine.ts`)

1. **Public Recruitment (`/contributors`)**:
   - Presents `Mission`, `Field Responsibilities`, `Contributor Benefits`, `Reward Policy & Ledger Separation`, live `Open Saigon Campaigns`, quick Invitation Code lookup, and a Zod-validated `Application Form` (`POST /api/contributors/applications`).
2. **Invitation Flow (`/contributors/invite` & `/contributors/invite/:token`)**:
   - Handles all 6 states: `Invitation landing`, `Valid token`, `Expired token`, `Revoked token`, `Usage limit reached`, and validated `Registration` (`POST /api/contributors/invitations/:token/register`) activating a clearly labeled Demo Mode contributor preview session without storing passwords.
3. **Contributor Dashboard (`/contributor/dashboard`)**:
   - Displays all 7 operational & balance views: `Active tasks`, `Assigned campaigns`, `Completed tasks`, `Pending reviews`, `Approved submissions`, `Points` (non-monetary), and `Monetary rewards (DEMO)` — strictly separated and never merged.
4. **Tasks & Task Detail (`/contributor/tasks`)**:
   - Master-detail queue with status/campaign filtering. `TaskDetailPanel` displays `Task description`, `Assigned area`, `Required evidence`, `Deadline`, separate `Reward` (`+pts` vs. `VND · DEMO`), `Completion criteria`, and all 7 controls (`Accept Task`, `Start Task`, `Upload Evidence`, `Save Draft`, `Submit`, `Edit`, `View Feedback`).
5. **Submissions & Admin Review States (`/contributor/submissions`)**:
   - Supports and filters all 5 Admin Review States (`Submitted`, `Under Review`, `Needs Revision`, `Approved`, `Rejected`) with specific moderator feedback, next-step guidance, and an inline `Revise & Resubmit` flow for revisions.
6. **Dual Reward Ledgers (`/contributor/rewards`) & Campaigns (`/contributor/campaigns`)**:
   - Permanently separates **1. Points Ledger** (`contributor_points_ledger`, non-monetary) and **2. Monetary Reward Ledger** (`contributor_reward_ledger`, campaign payouts). Covers all 6 monetary states (`Pending`, `Approved`, `Payable`, `Paid`, `Rejected`, `Disputed`), with every prototype monetary amount explicitly tagged `DEMO`.

---

## 8. Admin Control Center (UI-08 — All 16 `/admin/*` Routes)

Implemented via `src/features/admin/AdminPages.tsx`, `AdminShopManager.tsx`, `AdminContributorsAndInvites.tsx`, `AdminCampaignsAndTasks.tsx`, `AdminModerationViews.tsx`, `AdminRewardsAndQuality.tsx`, and `src/lib/adminEngine.ts`:

1. **Dashboard (`/admin`)**: Displays all 8 clearly labeled **Demo Mode statistics** (`Total Shops`, `Verified Shops`, `Pending Submissions`, `Active Campaigns`, `Contributors`, `Check-ins`, `Reports`, `Reward Budget (DEMO)`) plus Campaign Budget Alerts and Data Quality Watchlist.
2. **Shop Management (`/admin/shops`)**: Full Search, Category/Status/Verification filters, Create/Edit modals (`adminShopFormSchema`), View link, Archive (confirmed) & Restore, and `?edit=:slug` deep-link support.
3. **Users, Contributors, Applications & Invitations (`/admin/users`, `/admin/contributors`, `/admin/applications`, `/admin/invitations`)**: Searchable user directory, contributor standing actions (`Approve`, `Reject`, `Suspend`, `Reactivate`, `View Profile`, `Assign Campaign`), application decisions, and invitation management (`Create`, `Copy link`, `Set expiry`, `Set usage limit`, `Revoke`).
4. **Campaigns & Tasks (`/admin/campaigns`, `/admin/tasks`)**: Campaign CRUD, `Pause`/`Resume`/`Close`, `Assign Contributors`, live DEMO budget utilization bars & threshold warnings (`>=75%`, `>=90%`, `>=100%`), and task creation.
5. **Moderation (`/admin/submissions`, `/admin/checkins`, `/admin/reviews`, `/admin/reports`)**: Submission review with `Approve`, `Reject`, `Request Changes`, `View Evidence`, `Add Reviewer Note`, and strict anti-self-approval (`reviewer_id ≠ submitted_by`); check-in/review visibility toggles; report resolution triage.
6. **Rewards & Manual Payout Simulation (`/admin/rewards`, `/admin/payouts`)**: Separate `Points Ledger`, `Monetary Ledger (DEMO)`, `Approval Queue`, `Dispute Management`, and `Manual Payout Simulation (DEMO)` — every financial mutation requires explicit confirmation + written audit reason (`adminFinancialActionSchema`).
7. **Data Quality & Settings (`/admin/data-quality`, `/admin/settings`)**: Audits all 6 categories (`Duplicate Shops`, `Missing Information`, `Stale Hours`, `Stale Prices`, `Invalid Coordinates`, `Missing Photos`) with every issue linking to `/shop/:slug` and `/admin/shops?edit=:slug`; integration & policy governance view on `/admin/settings`.

---

## 9. Shop Owner Portal (UI-09 — `/business/claim`, `/business/dashboard`, `/business/profile`, `/business/deals`, `/business/analytics`)

Implemented via `src/features/business/BusinessPages.tsx`, `BusinessClaimView.tsx`, `BusinessDashboardAndAnalytics.tsx`, `BusinessProfileEditor.tsx`, `BusinessDealManager.tsx`, `src/lib/businessEngine.ts`, and `server/data/businessSeed.ts`:

1. **Claim Shop (`/business/claim`)**: Collects `Shop selection`, `Owner name`, `Work email`, `Phone`, `Proof of ownership`, and optional proof attachment; supports `Save Draft` and `Submit Claim` plus a status tracker covering all 6 lifecycle states (`Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`, `Needs More Information`).
2. **Dashboard (`/business/dashboard`)**: Displays `Managed shops`, live `Profile completeness` meters & checklists, `Recent activity`, `Check-ins`, read-only `Reviews` (with explicit Review Integrity policy — shop owners cannot remove legitimate community reviews), `Saves (DEMO)`, and `Direction clicks (DEMO)`.
3. **Profile Editor (`/business/profile`)**: Enables owners to `Edit description` & tagline, `Update hours` (all 7 days), `Update social links` (Instagram, safe `http`/`https` website URL, phone), `Upload photos` (EXIF-stripped via Canvas), `Update price observations` (VND min–max), `Preview changes` in a live Storefront Preview modal, and save directly to the Demo catalog.
4. **Deal Manager (`/business/deals`)**: Supports `Create deal`, `Edit deal`, `Upload banner` (EXIF-stripped), `Set start and end date`, `Preview` modal, `Publish demo`, `Pause`, and `Expire`. Published DEMO deals are synced to public `/deals` and clearly marked `DEMO`.
5. **Analytics (`/business/analytics`)**: Displays all 5 clearly labeled `DEMO` prototype statistics (`Profile views`, `Map impressions`, `Saves`, `Directions clicks`, `Community activity`) with an aligned 5-card KPI bar, discovery funnel visualization, and per-shop breakdown table.

