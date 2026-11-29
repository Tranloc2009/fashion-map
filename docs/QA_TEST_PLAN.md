# LOCALFIT — QA Test Plan

## 1. Automated Verification Commands
- **TypeScript static check**: `npm run lint` (`tsc --noEmit`)
- **Production build**: `npm run build` (`vite build`)
- **Unit, route & migration tests**: `npm test` (`tsx --test ...`)
  - `src/lib/mapEngine.test.ts`: Provider style resolution, Haversine distance math, GeoJSON builder, clustering, external directions URL, VND formatting.
  - `src/lib/validators.test.ts`: Shop submission Zod schema, check-in schema, upload MIME/size limits, anti-self-approval rule (`canReviewSubmission`), URL sanitization.
  - `src/config/routes.test.ts`: Confirms all 51 specified routes across all 5 portals exist with unique paths.
  - `supabase/tests/migrationCheck.test.ts`: Confirms all 40 SQL tables, PostGIS `GEOGRAPHY(POINT, 4326)`, GIST index, RLS enablement, separated ledgers, and `chk_no_self_approval` exist in SQL migrations.

## 2. Browser & Responsive Verification Scenarios
1. **Desktop (`1440x900`)**:
   - Load `/`: Verify 3-zone top bar, hero split photography, 4-column index strip, featured shops grid, zero broken images, zero console errors.
   - Navigate to `/map`: Verify MapLibre GL JS surface, category filter toggling, location geocoding search, shop selection preview panel, and external directions URL.
   - Open `/shop/khu-14-vintage-archive`: Verify gallery, opening hours, VND price observations, Save bookmark toggle, and live Check-in form submission.
   - Submit `/submit-shop`: Verify empty submission surfaces field errors; valid submission returns confirmation ID and appears in `/admin/submissions`.
   - Test Admin anti-self-approval: Verify contributor cannot review own submission, while Admin role can approve/reject.
2. **Mobile (`390x844`)**:
   - Verify zero horizontal scroll, 4-tab fixed bottom nav, mobile sticky height <= 15%, Map/List toggle on `/map`, and mobile `BottomSheet` shop preview.
