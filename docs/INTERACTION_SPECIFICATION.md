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

---

## 6. Authentication, Profile & Settings Interactions (UI-05 — `/login`, `/register`, `/profile*`)

1. **Client-Side Schema Validation (`src/lib/authProfileEngine.ts`):** All authentication, forgot-password, registration, and personal info forms validate via Zod schemas (`loginSchema`, `registerSchema`, `forgotPasswordSchema`, `personalInfoSchema`) with inline field errors (`aria-invalid`, `aria-describedby`, `role="alert"`).
2. **Password Visibility & Strength Feedback:** Every password field includes an accessible `Show` / `Hide` button (`aria-pressed`). `/register` computes live password strength (`Weak`, `Fair`, `Good`, `Strong`) checking 8+ characters, letter, number, and bonus complexity.
3. **Demo Mode Honesty & Safe Browser Storage:** Demo sign-in and registration explicitly disclose that they create a **local UI preview session** (not real server authentication). Raw passwords and fake auth tokens are never stored in `localStorage` or `sessionStorage`; only non-sensitive preview metadata (`name`, `handle`, `email`, `bio`, `role`) persists in `localStorage` when `Remember session` is checked or `sessionStorage` when unchecked.
4. **Forgot Password Modal:** Clicking `Forgot password?` on `/login` opens an inline modal with email validation, keyboard `Escape` dismissal, and a clear Demo Mode preview confirmation message.
5. **Guest-First Onboarding vs. Account-Required Actions:** Guests browse Homepage, Discovery, Map, Shop Profiles, and `/profile/saved` without login walls. Navigating to `/profile/settings` as a guest presents a clean Account-Required onboarding gate offering `Sign in`, `Create account`, or `Continue exploring as guest`.
6. **Settings Persistence & Mobile Tab Auto-Scroll:** Saving `Personal information` updates the active profile immediately across `/profile` and `UserMenu`; toggling `Privacy`, `Notifications`, `Location permissions`, or `Account preferences` persists to `localfit:user-preferences:v1`. On mobile viewports, `PortalLayout` automatically scrolls the active horizontal profile tab into view on route navigation.

---

## 7. Community & Check-in Interactions (UI-06 — `/checkins`, `/checkin/create`, `/profile/checkins`)

1. **Simulated GPS Flow vs. Community Unverified Flow:** Selecting `CHECKIN-GPS` requests browser geolocation, renders live loading/accuracy/eligibility or permission-denied/retry states, and enforces that GPS check-ins remain explicitly labeled `GPS Check-in (Simulated)` without issuing a real backend-verified badge. Selecting `CHECKIN-COMMUNITY` skips GPS completely and allows immediate manual posting labeled `Community Unverified`.
2. **Photo Upload & EXIF Privacy Stripping:** `CHECKIN-ADD-PHOTO` validates file MIME type (`JPEG`/`PNG`/`WebP`) and 5 MB limit via `validateUploadFile`, then re-encodes the image through an offscreen `<canvas>` (`stripImageMetadataViaCanvas`) to strip EXIF GPS tags and camera metadata before previewing or posting.
3. **Draft Persistence & Unsaved-Changes Guard:** `CHECKIN-SAVE-DRAFT` persists form state in `localStorage` (`localfit:checkin-draft:v1`) and auto-restores on revisit. `CHECKIN-CANCEL` checks `hasUnsavedCheckinChanges` and prompts via an accessible modal (`Keep editing`, `Save draft & leave`, `Discard & leave`) when edits exist.
4. **Public GPS Privacy Enforcement:** Both client (`CreateCheckinPage.tsx`) and Express server (`POST /api/checkins` + `sanitizePublicCheckin`) strictly drop any raw `lat`/`lng` fields so exact GPS coordinates are never exposed in public posts or `/api/checkins` responses.
5. **Feed Sorting & 5 Post Actions:** All 6 feed tabs (`Latest`, `Popular`, `Nearby`, `Vintage`, `Streetwear`, `Local Brand`) filter and sort cleanly via `filterAndSortCheckins`. Each `CheckinCard` supports optimistic `Like`, inline validated `Comment` threads, `Share` URL copy, persisted `Save`, and validated `Report` dialogs.

---

## 8. Contributor Network Interactions (UI-07 — `/contributors`, `/contributors/invite/:token`, `/contributor/*`)

1. **Public Application & Invitation Token State Machine (`src/lib/contributorEngine.ts`):** Recruitment applications validate through `contributorApplicationSchema` before submitting to `POST /api/contributors/applications`. Invitation tokens evaluate deterministically on both server and client (`evaluateInvitationToken`) across `Valid`, `Expired`, `Revoked`, `Usage Limit Reached`, and `Not Found`, allowing registration only when `canRegister === true` and never storing or echoing raw passwords.
2. **Task Lifecycle & Local Evidence Drafts:** Selecting a task on `/contributor/tasks` updates URL state (`?task=<id>`) and enables valid transitions (`Accept Task` -> `Start Task` -> `Upload Evidence` with Canvas EXIF stripping -> `Save Draft` to `localfit:contributor-task-drafts:v1` -> `Submit`, plus `Edit` and `View Feedback` on `Needs Revision` or reviewed tasks).
3. **Strict Dual-Ledger Separation & DEMO Labeling:** `summarizeDualLedgers` computes non-monetary Community Points separately from Monetary Reward Ledger states (`Pending`, `Approved`, `Payable`, `Paid`, `Rejected`, `Disputed`). Balances are never merged, and every prototype monetary figure displays `DEMO`.
4. **Admin Review State Feedback & Revision Loop:** `/contributor/submissions` renders tailored moderator feedback and next-step guidance for every state (`Submitted`, `Under Review`, `Needs Revision`, `Approved`, `Rejected`), and allows contributors to submit inline revisions on `Needs Revision` entries while keeping server-side anti-self-approval (`canReviewSubmission`) enforced.

---

## 9. Admin Control Center Interactions (UI-08 — All 16 `/admin/*` Routes)

1. **Clearly Identified Demo Operations Statistics:** `/admin` computes live in-memory metrics via `computeAdminDashboardMetrics` across all 8 required counters (`Total Shops`, `Verified Shops`, `Pending Submissions`, `Active Campaigns`, `Contributors`, `Check-ins`, `Reports`, `Reward Budget (DEMO)`) and labels them explicitly as Demo Mode statistics.
2. **Shop Lifecycle & Data Quality Deep-Linking:** `/admin/shops` validates edits via `adminShopFormSchema`, prompts before archiving, reloads the public catalog on every mutation, and honors `?edit=<slug>` query parameters from `/admin/data-quality` so every data quality issue opens directly into its storefront profile or Shop Editor modal.
3. **Strict Anti-Self-Approval (`canReviewSubmission`):** Both UI (`AdminSubmissionsView`) and Express (`POST /api/admin/submissions/:id/review`) enforce `reviewerId !== submittedBy` so no staff member or contributor can approve or decide their own submission.
4. **Financial Confirmation & Audit Trail (DEMO Only):** Every monetary reward mutation (`/admin/rewards`) and manual payout batch simulation (`/admin/payouts`) requires explicit confirmation checkbox + written audit reason (>=10 chars) via `adminFinancialActionSchema` and logs an immutable `FinancialAuditEntry` tagged `DEMO` — zero real payments occur during the UI prototype phase.
5. **Campaign Budget Governance:** `computeCampaignBudgetStatus` computes real-time utilization percentages and triggers explicit visual warnings at `>=75%` (Notice), `>=90%` (Critical), and `>=100%` (Exceeded) on both `/admin/campaigns` and the `/admin` dashboard.

---

## 10. Shop Owner Portal Interactions (UI-09 — All 5 `/business/*` Routes)

1. **6-State Ownership Claim Lifecycle:** `/business/claim` supports saving partial claims as `Draft`, full Zod validation (`ownerClaimSchema`) when submitting (`Submitted`), status-tile filtering across all 6 required states (`Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`, `Needs More Information`), and loading editable claims back into the form to resubmit updated evidence.
2. **Storefront Profile Editing & Live Preview:** `/business/profile` computes real-time completeness (`computeShopProfileCompleteness`), validates social links (blocking `javascript:` URLs via `sanitizeExternalUrl`) and VND ranges (`maxVnd >= minVnd`), strips EXIF/GPS metadata on uploaded photos (`stripImageMetadataViaCanvas`), renders a full Storefront Preview modal before commit, and updates the live Demo catalog via `PATCH /api/business/shops/:slug/profile`.
3. **Deal Manager State Machine (DEMO):** `/business/deals` enforces date ordering (`endsAt >= startsAt`) via `ownerDealSchema`, supports banner uploads with EXIF stripping, inline editing, shopper preview modal, and one-click transitions (`Publish Demo`, `Pause`, `Expire`). Only `published_demo` deals appear in public `/deals`.
4. **Independent Review Integrity & Explicit DEMO Analytics:** Shop owners have zero delete/hide controls or API endpoints for community reviews (`canOwnerRemoveCommunityReview` strictly returns `{ allowed: false }`). All storefront views, map impressions, saves, direction clicks, and community activity metrics on `/business/dashboard` and `/business/analytics` are tagged `isDemoMetrics: true` and explicitly labeled `DEMO`.

---

## 11. UI-10 Interaction & Accessibility Polish Standards

1. **Keyboard-Accessible Recent Searches & Autocomplete (`GlobalSearch.tsx`, `DiscoverAndDirectoryPages.tsx`):** Every recent-search control (`Clear all`, select term, remove term) and autocomplete option keeps `onMouseDown={(e) => e.preventDefault()}` solely to avoid premature input blur on pointer click while binding its action to `onClick` so keyboard (`Tab` + `Enter`/`Space`) and screen-reader users get identical behavior.
2. **Full Dialog Focus Management (`Primitives.tsx`):** `Modal`, `LightboxModal`, and `BottomSheet` enforce body scroll lock, initial focus entry, cyclic `Tab` / `Shift+Tab` focus trapping (`trapFocusInContainer`), `Escape` dismissal, and focus restoration to the triggering element on close.
3. **Complete Form Validation & Error-Recovery Semantics:** Every form across `/login`, `/register`, `/checkin/create`, `/submit-shop`, `/contributors`, `/business/claim`, `/business/profile`, `/business/deals`, and `/admin/*` validates client-side with explicit inline error announcements (`aria-invalid`, `aria-describedby`, `role="alert"`), rejects invalid MIME types and >5 MB uploads, guards against duplicate submission via `loading`/disabled submit controls, and warns before discarding dirty drafts (`CHECKIN-CANCEL`).
4. **Full Route Landmark & Reduced-Motion Compliance:** All 54 routes (51 registered routes + 3 sub-routes) expose `<header>`, `<main id="main-content">`, skip-to-main-content navigation, and a semantic `<h1>` (including `/map`). Both CSS (`@media (prefers-reduced-motion: reduce)`) and Framer Motion (`<MotionConfig reducedMotion="user">`) honor OS reduced-motion preferences.
