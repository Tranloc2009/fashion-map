# LOCALFIT — Development Status

**Branch:** `codex/localfit-foundation`
**Initial Market:** Ho Chi Minh City, Vietnam

## Completed Foundation Modules
- Modular frontend & Express backend architecture (`server.ts`, `src/features/*`, `src/components/*`, `src/lib/*`).
- Design system foundation (`src/index.css`, `src/config/designTokens.ts`, UI primitives, skeletons, empty/error states, toast notifications).
- Complete 51-route application shell across Public (17), User (8), Contributor (5), Admin (16), and Business (5) portals.
- Interactive MapLibre GL JS map engine with Geoapify vector tile & geocoding abstraction, clustering, Geolocation API, Map/List toggle, and mobile bottom sheet.
- 40-table PostgreSQL + PostGIS schema migration, full RLS policies, HCMC SQL seed, and SQL verification checks.
- Strict domain safeguards: separated points vs. campaign monetary ledgers, anti-self-approval checks at SQL/API/UI layers, and server-side secret isolation.
- Automated unit, route, validator, and SQL migration test suites (`npm test`).
- Full 12-document engineering & Gemini handoff package (`docs/`).

## Completed UI/UX & Zero-Key Preview Mode Upgrades
- External Supabase and Geoapify connections are paused by default (`ENABLE_EXTERNAL_INTEGRATIONS=false`, `VITE_ENABLE_EXTERNAL_INTEGRATIONS=false`) so the full application runs with zero API keys while keeping all PostgreSQL/PostGIS migrations, RLS policies, and API modules intact.
- MapLibre GL JS runs on the labeled `CARTO Positron · Demo Map` fallback with local Ho Chi Minh City geocoding, deep-linked URL filters (`?area=`, `?category=`, `?route=`, `?shop=`), sorting, and category pin legends.
- Demo admin role simulation is strictly disabled in production (`isDemoRoleSimulationAllowed()` on client and `isServerDemoAdminAllowed()` + Bearer guard on server).
- Full interactive UI/UX polish: `MotionConfig reducedMotion="user"`, ShopCard secondary-photo crossfade & live Saigon UTC+7 Open/Closed status, Quick Preview modal, Photo Lightbox (`LightboxModal`), interactive Write Review form, Check-in Likes & method filtering, Personal Collections manager, Dynamic Badges, and Contributor Task Claiming.

## Deferred Until External API Reconnection
- Re-enabling live Supabase Auth/PostgreSQL (`ENABLE_EXTERNAL_INTEGRATIONS=true` + Supabase env vars) when requested.
- Re-enabling live Geoapify vector tiles and geocoding (`GEOAPIFY_API_KEY`, `VITE_GEOAPIFY_API_KEY`) when requested.
- Building full CRUD UIs for the remaining scaffolded Admin sub-views (`users`, `applications`, `invitations`, `payouts`) and Shop Owner profile/deals editor.
- Implementing live Supabase Storage multipart image uploads with EXIF stripping.
