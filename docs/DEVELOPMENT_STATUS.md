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

## Deferred to Gemini Team / Production Integration
- Connecting live Supabase project credentials (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and switching Express preview stores to live PostgreSQL queries.
- Configuring production Geoapify API keys (`VITE_GEOAPIFY_API_KEY`, `GEOAPIFY_API_KEY`).
- Building full CRUD UIs for the remaining scaffolded Admin sub-views (`users`, `applications`, `invitations`, `payouts`) and Shop Owner profile/deals editor.
- Implementing live Supabase Storage multipart image uploads with EXIF stripping.
