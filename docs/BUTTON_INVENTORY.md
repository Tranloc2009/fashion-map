# LOCALFIT — Unified Button & Interactive Control Inventory

**Last Audited:** 2026-11-29  
**Audit Scope:** Global Navigation, Homepage (UI-01), Discovery & Search (UI-02), Interactive Map (UI-03), Shop Detail, and Community  
**Dead Controls Found (`href="#"`, empty `onClick`, unimplemented actions):** `0`

---

## 1. Global Header, Mobile Nav & Footer (`AppShell.tsx`, `GlobalSearch.tsx`, `UserMenu.tsx`)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `NAV-SKIP` | Skip to main content | Top focusable | Jumps focus to `#main-content` | Verified |
| `NAV-LOGO` | `LOCALFIT` wordmark | Desktop & Mobile header | Navigates to `/` | Verified |
| `NAV-DISCOVER` | `Discover` | Desktop header | Navigates to `/discover` (active underline state) | Verified |
| `NAV-MAP` | `Map` | Desktop header & Mobile bottom nav | Navigates to `/map` | Verified |
| `NAV-SHOPS` | `Shops` | Desktop header & Mobile bottom nav | Navigates to `/shops` | Verified |
| `NAV-CHECKINS` | `Check-ins` | Desktop header & Mobile bottom nav | Navigates to `/checkins` | Verified |
| `NAV-COLLECTIONS` | `Collections` | Desktop header | Navigates to `/collections` | Verified |
| `NAV-SEARCH-INPUT` | Global Search combobox | Desktop header & Mobile overlay | Live Vietnamese/English suggestions + recent searches; Enter → `/discover?q=...` | Verified |
| `NAV-SEARCH-CLEAR` | Clear search (`X`) | Inside Global Search | Clears query & restores focus | Verified |
| `NAV-SEARCH-RECENT` | Recent query / Remove / Clear all | Global Search dropdown | Runs saved query or updates `localfit:recent-searches:v1` | Verified |
| `NAV-CONTRIBUTE` | `Contribute` CTA | Desktop header | Navigates to `/contributors` | Verified |
| `NAV-ACCOUNT` | `Account` (`UserMenu`) | Desktop & Mobile header | Opens menu: Saved Shops (`/profile/saved`), Collections (`/profile/collections`), Submit Shop (`/submit-shop`), Role switcher (demo) | Verified |
| `MOB-SEARCH-OPEN` | Search icon button | Mobile header | Opens full mobile search overlay | Verified |
| `MOB-TAB-HOME` | `Home` | Mobile bottom nav | Navigates to `/` | Verified |
| `MOB-TAB-ACCOUNT` | `Account` | Mobile bottom nav | Navigates to `/profile/saved` | Verified |
| `FOOTER-LINKS` | About, Privacy, Terms, Explore, Districts, Categories, Portals | Footer (hidden on `/map`) | All 19 links navigate to valid in-app routes | Verified |

---

## 2. Homepage (UI-01 — `HomePage.tsx` & `ShopCard.tsx`)

| Control ID | Element / Label | Action / Target | Status |
| :--- | :--- | :--- | :--- |
| `HOME-HERO-SEARCH` | Hero `GlobalSearch` + `Search` submit | Navigates to `/discover?q=...` (persists to recent searches) | Verified |
| `HOME-HERO-MAP` | `Explore Map` | Navigates to `/map` | Verified |
| `HOME-HERO-DISCOVER` | `Discover Shops` | Navigates to `/discover` | Verified |
| `HOME-CAT-01..08` | 8 Category Shortcuts (`Vintage`, `Secondhand`, `Thrift`, `Streetwear`, `Local Brand`, `Sneakers & Skate`, `Accessories`, `Y2K`) | Navigate to filtered `/discover?category=...`, `?style=...`, or `?q=...` | Verified |
| `HOME-VIEW-ALL-*` | Section View-All links (Trending, Hidden Gems, Budget Hunter, Weekend Hunt, Check-ins, Collections, New Shops) | Navigate to sorted/filtered `/discover`, `/routes`, `/checkins`, `/collections`, `/shops` | Verified |
| `CARD-OPEN` | Shop card image / title | Navigates to `/shop/:slug` | Verified |
| `CARD-PREVIEW` | Quick preview (`Eye`) | Opens `ShopPreviewPanel` modal | Verified |
| `CARD-SHARE` | Share (`Share2`) | Copies shop URL + triggers live toast | Verified |
| `CARD-SAVE` | Save (`Bookmark`, `aria-pressed`) | Toggles `savedShopSlugs` in `localStorage` + toast | Verified |
| `HOME-CHECKIN-LIKE` | Check-in heart toggle | Optimistically toggles like count + API call | Verified |
| `HOME-CHECKIN-OPEN` | Check-in card | Navigates to `/checkins?post=:id` | Verified |
| `HOME-COLLECTION-OPEN` | Collection card | Navigates to `/collections?slug=:slug` | Verified |
| `HOME-ROUTE-OPEN` | Weekend Hunt route card | Navigates to `/routes/:slug` | Verified |
| `HOME-CONTRIB-CTA` | `Become a Contributor` / `Submit a Shop` | Navigate to `/contributors` and `/submit-shop` | Verified |

---

## 3. Discovery & Search (UI-02 — `DiscoverAndDirectoryPages.tsx`)

| Control ID | Element / Label | Action / Target | Status |
| :--- | :--- | :--- | :--- |
| `DISC-SEARCH-INPUT` | Search combobox (`input[name="q"]`) | Live Vietnamese accent-insensitive filtering + autocomplete & recent searches dropdown | Verified |
| `DISC-SEARCH-SUBMIT` | `Search` button | Submits query, records recent search, syncs URL `?q=` | Verified |
| `DISC-SEARCH-CLEAR` | Clear query (`X`) | Clears query and syncs URL | Verified |
| `DISC-FILTER-TOGGLE` | `Filters (N)` toggle | Expands/collapses advanced filter panel (collapsed by default on `<768px` mobile) | Verified |
| `DISC-CAT-TABS` | Category tabs (`All Categories`, `Vintage`, `Thrift`, `Secondhand`, `Streetwear`, `Local Brand`, `Avant-Garde`) | Filters directory + updates URL `?category=` | Verified |
| `DISC-PRICE-SELECT` | `Price Band` select (`Any`, `Under 200K VND`, `Budget`, `Mid`, `Premium`, `Luxury`) | Filters by price band + updates URL `?price=` | Verified |
| `DISC-UNDER-200K` | `Under 200K` quick button (`aria-pressed`) | One-tap toggle for `price=under-200k` | Verified |
| `DISC-AREA-SELECT` | `District` select | Filters by HCMC district (`?area=`) | Verified |
| `DISC-STYLE-SELECT` | `Style` select | Filters by fashion style tag (`?style=`) | Verified |
| `DISC-DIST-SELECT` | `Distance` select (`Any`, `2 km`, `5 km`, `10 km`) | Filters shops within Haversine radius | Verified |
| `DISC-SORT-SELECT` | `Sort By` (`Featured`, `Most Check-ins`, `Highest Rated`, `Lowest Price`, `Nearest`) | Re-orders results (`?sort=`) | Verified |
| `DISC-OPEN-NOW` | `Open now (Saigon)` checkbox | Filters live open status (UTC+7) | Verified |
| `DISC-VERIFIED` | `Field verified` checkbox | Filters contributor-verified shops | Verified |
| `DISC-LOCATE` | `Use my location` button | Requests browser geolocation (graceful HCMC center fallback on denial) | Verified |
| `DISC-APPLY` | `Apply Filters` button | Commits URL state + live result toast | Verified |
| `DISC-CLEAR` | `Clear filters` / Empty-state `Clear search & filters` | Resets all filters and restores full 12-store catalog | Verified |
| `DISC-CHIP-REMOVE` | Active filter chip `×` buttons | Removes individual filter and re-syncs URL | Verified |
| `DISC-OPEN-MAP` | `Open on Map` & `View these N on map` | Navigates to `/map?...` carrying every active filter | Verified |

---

## 4. Interactive Map (UI-03 — `MapPage.tsx`, `LocalfitMap.tsx`, `MapFilterPanel.tsx`, `DraggableBottomSheet.tsx`)

| Control ID | Element / Label | Action / Target | Status |
| :--- | :--- | :--- | :--- |
| `MAP-SEARCH` | Inline map search input + autocomplete | Vietnamese/English shop & area search + camera pan | Verified |
| `MAP-CAT-CHIPS` | Category quick tabs | Filters map markers & directory list | Verified |
| `MAP-FILTER-DRAWER` | `Filters` button + `MapFilterPanel` | District, Style, Price (`<200k`, `Budget`, `Mid`, `Premium`, `Luxury`), Open Now, Verified, Sort (`Nearest first` included), Reset | Verified |
| `MAP-LIST-TOGGLE` | Mobile `List` / `Map` toggle | Switches between full-screen MapLibre canvas and scrollable store list | Verified |
| `MAP-SEARCH-AREA` | `Search this area` floating button | Appears after manual pan/zoom; filters catalog to visible viewport bounds | Verified |
| `MAP-ZOOM-IN/OUT` | `+` / `−` map controls | Clamped smooth zoom (`MIN_MAP_ZOOM`..`MAX_MAP_ZOOM`) | Verified |
| `MAP-LOCATE` | Current location crosshair button | Geolocation lookup + user marker + honest permission feedback | Verified |
| `MAP-RESET-VIEW` | Reset HCMC camera button | Recenters map on Ho Chi Minh City | Verified |
| `MAP-TILE-RETRY` | `Retry street map` (fallback mode) | Re-initializes MapLibre tile load cleanly | Verified |
| `MAP-PREVIEW-*` | `ShopPreviewPanel` (`View Profile`, `Directions`, `Share`, `Save`, `Close`) | Opens Shop Detail (saving map session), external Google Maps directions, clipboard copy, save toggle, dismiss | Verified |
| `MAP-SHEET-SNAP` | `DraggableBottomSheet` handle & expand/collapse | Drags or taps between peek, mid, and full mobile sheet snaps | Verified |

---

## 5. Shop Detail Experience (UI-04 — `/shop/:slug`, `ShopProfilePage.tsx`, `LightboxModal`)

| Control ID | Element / Label | Action / Target | Status |
| :--- | :--- | :--- | :--- |
| `SHOP-BACK` | `Back to map` / `Back to directory` | Restores previous Map state (J04) or returns to `/discover` | Verified |
| `SHOP-VIEW-MAP` | `View on map` | Opens `/map?shop=:slug` focused on the store | Verified |
| `SHOP-SAVE` | `Save` / `Saved` (`aria-pressed`) | Toggles saved state in `localStorage` (`localfit:saved-shops:v1`), persists across reload + toast | Verified |
| `SHOP-SHARE` | `Share` | Copies canonical `/shop/:slug` URL via Clipboard API (with fallback) + live toast | Verified |
| `SHOP-DIRECTIONS` | `Get Directions` / `Directions` | Opens safe HTTPS Google Maps walking route for exact store lat/lng (`target="_blank"`) | Verified |
| `SHOP-COPY-ADDRESS` | `Copy address` / `Copied` | Copies exact street address to clipboard + visual copied state + toast | Verified |
| `SHOP-GALLERY` | Cover photo, `All N photos` / `View photo`, Community Photo tiles | Opens fullscreen `LightboxModal` image viewer at clicked index | Verified |
| `SHOP-NEXT-IMAGE` | Inline cover `›` & Lightbox `›` | Advances to next storefront/community photo with circular wrap | Verified |
| `SHOP-PREVIOUS-IMAGE` | Inline cover `‹` & Lightbox `‹` | Steps to previous storefront/community photo with circular wrap | Verified |
| `SHOP-CHECKIN` | `Check In` / `Add Check-in` / `Log a visit` | Opens check-in modal, validates via `checkinSchema`, appends live check-in via `POST /api/checkins` | Verified |
| `SHOP-WRITE-REVIEW` | `Write Review` | Opens 1–5★ review modal, validates via `reviewSchema`, updates rating summary & reviews live via `POST /api/reviews` | Verified |
| `SHOP-REPORT` | `Report issue` | Opens issue report dialog, validates via `shopReportSchema`, submits via `POST /api/shops/:slug/report` (HTTP 201) | Verified |
| `SHOP-SUGGEST-EDIT` | `Suggest edit` / `Suggest an update` | Opens correction modal, validates via `shopEditSuggestionSchema`, submits via `POST /api/shops/:slug/suggest-edit` (HTTP 201) | Verified |
| `SHOP-SIMILAR` | Similar shop cards | Navigates directly to related HCMC `/shop/:relatedSlug` profile | Verified |
| `SHOP-ADD-LIST` | `Add List` | Opens collection picker & inline list creation modal | Verified |

---

## 6. Authentication & User Profile (UI-05 — `/login`, `/register`, `/profile*`, `AuthPages.tsx`, `ProfilePages.tsx`)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `AUTH-EMAIL` | `Email` input | `/login`, `/register` | Validated via `loginSchema` / `registerSchema` (Zod) | Verified |
| `AUTH-PASSWORD` | `Password` input | `/login`, `/register` | Validated (8+ chars; Register requires letter + number + live strength meter) | Verified |
| `AUTH-TOGGLE-PASSWORD` | `Show` / `Hide` password toggle (`aria-pressed`) | `/login`, `/register` | Toggles password masking between `password` and `text` | Verified |
| `AUTH-REMEMBER` | `Remember session on this browser` checkbox | `/login` | Controls whether local demo preview metadata persists in `localStorage` vs `sessionStorage` | Verified |
| `AUTH-SIGNIN` | `Sign in (Demo Preview)` | `/login` | Validates fields, creates local demo preview session (never stores raw password), navigates to `/profile` | Verified |
| `AUTH-FORGOT` | `Forgot password?` | `/login` | Opens accessible Forgot Password modal with `forgotPasswordSchema` validation and honest Demo Mode notice | Verified |
| `AUTH-CREATE-ACCOUNT` | `Create account` / `Sign in` links | `/login`, `/register` | Switches cleanly between `/register` and `/login` | Verified |
| `AUTH-REG-FIELDS` | `Display name`, `Username`, `Confirm password`, `Terms acceptance` | `/register` | Full Zod validation (`registerSchema`), username sanitization, password confirmation match, required `/terms` & `/privacy` agreement | Verified |
| `AUTH-DEMO-SWITCHER` | `Development Tool — Demo Role Switcher` (`Shopper`, `Contributor`, `Shop Owner`, `Admin`) | `/login`, `/register`, `/profile/settings` | Explicitly isolated development preview tool; never implies real authentication | Verified |
| `PROF-NAV` | `Overview`, `Saved Shops`, `Check-ins`, `Collections`, `Badges`, `Settings` | `/profile*` (`PortalLayout`) | Switches across all 6 profile sub-routes with auto-scroll of active tab on mobile | Verified |
| `PROF-SIGN-OUT` | `Sign out` | `/profile*` header & `UserMenu` | Clears demo preview session and returns cleanly to Guest Explorer mode | Verified |
| `PROF-COLLECTION-CREATE` | `+ New List` & modal form | `/profile/collections` | Creates personal collection list persisted locally | Verified |
| `SETTINGS-PERSONAL` | `Personal information` form (`Display name`, `Username`, `Email`, `Bio`, `Save personal info`) | `/profile/settings` | Validates via `personalInfoSchema` and updates profile immediately across header & `/profile` | Verified |
| `SETTINGS-PRIVACY` | `Privacy` toggles (`Profile visibility`, `Show check-in history`, `Show collections`, `Allow community mentions`) | `/profile/settings` | Persists immediately in `localfit:user-preferences:v1` | Verified |
| `SETTINGS-NOTIFICATIONS` | `Notifications` toggles (`Restock alerts`, `New check-ins`, `Collection updates`, `Weekly Saigon digest`) | `/profile/settings` | Persists immediately in `localfit:user-preferences:v1` | Verified |
| `SETTINGS-LOCATION` | `Location permissions` (`Check browser permission`, `Request Location Access`, `Default HCMC district`, `Nearby radius`, `Remember last map area`) | `/profile/settings` | Queries real browser geolocation/permissions API with honest denied/unsupported fallback | Verified |
| `SETTINGS-ACCOUNT` | `Account preferences` (`Price display`, `Map default view`, `Remember preview session`, `Reset preferences`) | `/profile/settings` | Updates display/session preferences or resets to defaults cleanly | Verified |

---

## 7. Community & Check-in Experience (UI-06 — `/checkins`, `/checkin/create`, `/profile/checkins`)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `CHECKIN-OPEN-COMPOSER` | `New Check-in` CTA | `/checkins`, `/profile/checkins` | Navigates to `/checkin/create` | Verified |
| `CHECKIN-SELECT-SHOP` | Searchable shop selector button & modal | `/checkin/create` | Opens Vietnamese/English searchable HCMC shop modal (`searchShopsForCheckin`) and binds `shopSlug` | Verified |
| `CHECKIN-ADD-PHOTO` | `Choose a photo from device` | `/checkin/create` | Opens file picker (`JPEG`/`PNG`/`WebP`, ≤5 MB), re-encodes via canvas to strip EXIF & GPS metadata | Verified |
| `CHECKIN-REMOVE-PHOTO` | `Remove photo` | `/checkin/create` | Clears attached image preview & resets file input | Verified |
| `CHECKIN-GPS` | `GPS Verified (Simulated)` method selector + `Request location` / `Retry location` | `/checkin/create` | Requests browser location, displays loading/accuracy/eligibility/denied states, clearly marks as Simulated Prototype (never issues real Verified badge) | Verified |
| `CHECKIN-COMMUNITY` | `Community Unverified` method selector | `/checkin/create` | Enables manual check-in without GPS requirement | Verified |
| `CHECKIN-VISIBILITY` | `Public` / `Friends` / `Private` selector | `/checkin/create` | Sets post visibility (`public` shows in `/checkins`; `friends`/`private` save to `/profile/checkins`) | Verified |
| `CHECKIN-SAVE-DRAFT` | `Save draft` | `/checkin/create` | Preserves local form state in `localStorage` (`localfit:checkin-draft:v1`) with auto-restore & discard | Verified |
| `CHECKIN-PUBLISH` | `Publish Check-in` | `/checkin/create` | Validates via `createCheckinPostSchema`, shows loading, strips exact GPS coordinates, publishes via `POST /api/checkins`, and updates feed | Verified |
| `CHECKIN-CANCEL` | `Cancel` | `/checkin/create` | Warns via accessible unsaved-changes dialog (`Keep editing`, `Save draft & leave`, `Discard & leave`) when dirty | Verified |
| `FEED-TABS` | `Latest`, `Popular`, `Nearby`, `Vintage`, `Streetwear`, `Local Brand` | `/checkins` | Switches feed sort/category; `Nearby` activates only with browser location permission or explicit District 1 demo preview | Verified |
| `POST-LIKE` | Like button (`aria-pressed`) | `CheckinCard` | Toggles like optimistically + `POST /api/checkins/:id/like` | Verified |
| `POST-COMMENT` | Comment button + inline drawer | `CheckinCard` | Expands comment thread & validates/submits comments via `POST /api/checkins/:id/comments` | Verified |
| `POST-SHARE` | Share button | `CheckinCard` | Copies `/checkins?post=:id` link to clipboard + live toast | Verified |
| `POST-SAVE` | Save button (`aria-pressed`) | `CheckinCard` | Persists saved post in `localStorage` (`localfit:saved-checkins:v1`) and surfaces under `/profile/checkins` `Saved Posts` | Verified |
| `POST-REPORT` | Report button + dialog | `CheckinCard` | Opens validated report modal (`checkinReportSchema`) and submits via `POST /api/checkins/:id/report` | Verified |

---

## 8. Contributor Network (UI-07 — `/contributors`, `/contributors/invite/:token`, `/contributor/*`)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `CONTRIB-APPLY-CTA` | `Apply to Contribute` | `/contributors` | Scrolls smoothly to `#contributor-apply` application form | Verified |
| `CONTRIB-INVITE-LINK` | `Redeem Invitation Code` | `/contributors` | Navigates to `/contributors/invite` | Verified |
| `CONTRIB-SUBMIT-APPLICATION` | `Submit Application` | `/contributors` | Validates via `contributorApplicationSchema` and submits via `POST /api/contributors/applications` | Verified |
| `INVITE-CHECK-TOKEN` | `Verify Token` | `/contributors/invite` | Evaluates token via `GET /api/contributors/invitations/:token` (`Valid`, `Expired`, `Revoked`, `Usage Limit Reached`, `Not Found`) | Verified |
| `INVITE-COMPLETE-REGISTRATION` | `Accept Invitation & Activate Contributor Portal` | `/contributors/invite/:token` | Validates via `invitationRegistrationSchema`, registers via `POST /api/contributors/invitations/:token/register`, activates Demo contributor preview without storing passwords | Verified |
| `TASK-ACCEPT` | `Accept Task` | `/contributor/tasks` | Transitions `open` task to `accepted` via `POST /api/contributor/tasks/:id/action` | Verified |
| `TASK-START` | `Start Task` | `/contributor/tasks` | Transitions `accepted` task to `in_progress` and unlocks field evidence composer | Verified |
| `TASK-UPLOAD-EVIDENCE` | `Upload Evidence` | `/contributor/tasks` | Opens file picker (`JPEG`/`PNG`/`WebP`, ≤5 MB), strips EXIF via Canvas, attaches preview | Verified |
| `TASK-SAVE-DRAFT` | `Save Draft` | `/contributor/tasks` | Persists field notes, stripped photos, and criteria checklist in `localStorage` (`localfit:contributor-task-drafts:v1`) | Verified |
| `TASK-SUBMIT` | `Submit` | `/contributor/tasks` | Validates via `taskEvidenceSchema`, updates task to `submitted`, and appends `Pending · DEMO` monetary entry | Verified |
| `TASK-EDIT` | `Edit` | `/contributor/tasks` | Reopens `needs_revision` or `submitted` tasks into `in_progress` for evidence updates | Verified |
| `TASK-VIEW-FEEDBACK` | `View Feedback` / `Hide Feedback` | `/contributor/tasks` | Toggles structured moderator feedback & next-step guidance panel | Verified |

---

## 9. Admin Control Center (UI-08 — All 16 `/admin/*` Routes)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN-SHOP-CREATE` / `EDIT` / `VIEW` / `ARCHIVE` / `RESTORE` / `SEARCH` / `FILTER` | Shop Directory CRUD & status controls | `/admin/shops` | Creates/edits HCMC shops (`adminShopFormSchema`), opens `/shop/:slug`, archives with confirmation, restores, searches, filters by category/status/verification, supports `?edit=:slug` deep links | Verified |
| `ADMIN-CONTRIB-APPROVE` / `REJECT` / `SUSPEND` / `REACTIVATE` / `VIEW-PROFILE` / `ASSIGN-CAMPAIGN` | Contributor governance controls | `/admin/contributors`, `/admin/applications` | Manages contributor standing, inspects full scout profile modal, and assigns target campaigns | Verified |
| `ADMIN-INVITE-CREATE` / `COPY` / `EXPIRY` / `LIMIT` / `REVOKE` | Invitation token controls | `/admin/invitations` | Issues tokens (`adminInvitationCreateSchema`), copies invite URL, updates expiry/usage limit, revokes with confirmation | Verified |
| `ADMIN-CAMPAIGN-CREATE` / `EDIT` / `PAUSE` / `RESUME` / `CLOSE` / `ASSIGN` | Campaign lifecycle & roster controls | `/admin/campaigns` | Full campaign CRUD (`adminCampaignFormSchema`), budget usage progress bars & >=75%/90%/100% warnings, contributor assignment modal | Verified |
| `ADMIN-SUB-APPROVE` / `REJECT` / `REQUEST-CHANGES` / `VIEW-EVIDENCE` / `ADD-NOTE` | Submission review controls | `/admin/submissions` | Reviews submissions with evidence modal & reviewer notes; enforces strict anti-self-approval (`reviewer_id ≠ submitted_by`) | Verified |
| `ADMIN-REWARD-ACTION` & `ADMIN-PAYOUT-SIMULATE` | Reward Approval, Dispute Management & Manual Payout Simulation (DEMO) | `/admin/rewards`, `/admin/payouts` | Enforces `FinancialConfirmationModal` (explicit checkbox + written audit reason >=10 chars via `adminFinancialActionSchema`); logs DEMO audit trail and simulated payout batches | Verified |
| `ADMIN-DQ-LINKS` | 6-Category Data Quality toggles & `View Storefront` / `Fix in Shop Manager` links | `/admin/data-quality` | Covers all 6 categories (`Duplicate Shops`, `Missing Information`, `Stale Hours`, `Stale Prices`, `Invalid Coordinates`, `Missing Photos`), every issue linking to `/shop/:slug` and `/admin/shops?edit=:slug` | Verified |

---

## 10. Shop Owner Portal (UI-09 — `/business/claim`, `/business/dashboard`, `/business/profile`, `/business/deals`, `/business/analytics`)

| Control ID | Element / Label | Location | Action / Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| `BIZ-CLAIM-DRAFT` | `Save Draft` | `/business/claim` | Saves an in-progress ownership claim as `Draft` (`POST/PATCH /api/business/claims`) | Verified |
| `BIZ-CLAIM-SUBMIT` | `Submit Claim` / `Resubmit Claim` | `/business/claim` | Validates via `ownerClaimSchema` and creates/resubmits claim (`Submitted` state) with optional proof attachment reference | Verified |
| `BIZ-CLAIM-FILTER` | 6 Claim Status Tiles (`Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`, `Needs More Information`) | `/business/claim` | Filters tracker across all 6 lifecycle states; offers `Continue Draft` / `Provide Info & Resubmit` for editable states | Verified |
| `BIZ-DASH-COMMUNITY` | `Reviews` / `Check-ins` feed toggle | `/business/dashboard` | Displays independent community reviews & check-ins (strictly read-only — zero review delete/hide buttons) | Verified |
| `BIZ-PROF-HOURS` | 7-day Open/Closed toggles & `openTime`/`closeTime` pickers | `/business/profile` | Edits Ho Chi Minh City GMT+7 opening hours for the selected managed shop | Verified |
| `BIZ-PROF-UPLOAD` | `Upload Photo`, `Set Primary`, `Remove` | `/business/profile` | Validates JPEG/PNG/WebP ≤5 MB (`validateUploadFile`) and strips EXIF/GPS metadata via Canvas (`stripImageMetadataViaCanvas`) | Verified |
| `BIZ-PROF-PRICES` | `Add Price Observation`, item/min/max inputs, `Remove` | `/business/profile` | Updates realistic VND min–max price observations (`ownerProfileUpdateSchema`, blocks inverted ranges) | Verified |
| `BIZ-PROF-PREVIEW` / `SAVE` | `Preview Changes` & `Save Profile Changes` | `/business/profile` | Opens live Storefront Preview modal before persisting via `PATCH /api/business/shops/:slug/profile` | Verified |
| `BIZ-DEAL-COMPOSER` | `Upload Banner`, `Preview`, `Save Draft`, `Publish Demo` | `/business/deals` | Validates via `ownerDealSchema` (`endsAt >= startsAt`), strips banner EXIF, previews shopper deal card, saves draft or publishes `DEMO` deal | Verified |
| `BIZ-DEAL-ACTIONS` | `Preview`, `Edit`, `Publish Demo`, `Pause`, `Expire` | `/business/deals` | Loads deal into editor or transitions status via `POST /api/business/deals/:id/status` (published DEMO deals sync to `/deals`) | Verified |

---

## 11. UI-10 Complete Repository Button Audit (All 51 Registered Routes + 3 Sub-Routes)

- **Static Codebase Scan (JSX-aware across `src/`)**: **300** `<button>` / `<Button>` controls, **157** `<Link>` / `<NavLink>` / `<a>` links, and **30** `<form>` elements inspected.
- **Rendered DOM Audit (Chromium across all 54 routes)**: **752** rendered button instances inspected — **0** unnamed buttons (every icon button carries an explicit `aria-label`), **0** `href="#"` / `to="#"` dead anchors, **0** empty `onClick={() => {}}` handlers, **0** forms without `onSubmit`, and **0** unimplemented tabs.
- **Dead / Keyboard-Inaccessible Buttons Found & Fixed (6 -> 0)**:
  1. `GlobalSearch.tsx`: `Clear all` recent searches — bound only to `onMouseDown`, unreachable via keyboard `Enter`/`Space`. Fixed by preserving `onMouseDown={(e) => e.preventDefault()}` and moving action to `onClick`.
  2. `GlobalSearch.tsx`: Select recent search term button — same `onMouseDown`-only defect fixed via `onClick`.
  3. `GlobalSearch.tsx`: `Remove recent search <term>` button — same `onMouseDown`-only defect fixed via `onClick`.
  4. `DiscoverAndDirectoryPages.tsx`: `Clear all` recent searches — same `onMouseDown`-only defect fixed via `onClick`.
  5. `DiscoverAndDirectoryPages.tsx`: Select recent search term button — same `onMouseDown`-only defect fixed via `onClick`.
  6. `DiscoverAndDirectoryPages.tsx`: `Remove <term> from recent searches` button — same `onMouseDown`-only defect fixed via `onClick`.
- **Post-Fix Verification**: Static JSX-aware scan confirmed `deadCount: 0` across all 300 buttons; Chromium keyboard `Tab` + `Enter` verification confirmed both header and `/discover` recent-search removal and clear-all actions execute cleanly.
