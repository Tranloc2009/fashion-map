# LOCALFIT — System Architecture

## 1. Runtime & Framework Preservation
During repository audit, the existing workspace was verified as a **React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Express 4** full-stack application served on port `3000`. Rather than destructively replacing the working build pipeline, the LOCALFIT foundation preserves this fast TypeScript runtime while adopting a clean modular feature architecture and Supabase/PostGIS database contract.

## 2. Directory Layout
```text
server.ts                 # Express API server + Vite dev middleware / static prod server
server/
  env.ts                  # Server-only Zod environment validation (private secrets stay here)
  data/hcmcSeed.ts        # Deterministic Ho Chi Minh City development dataset
src/
  components/
    ui/                   # Design system primitives (Button, Input, Modal, BottomSheet, Toast, States)
    layout/               # AppShell (public 3-zone header + mobile nav) & PortalLayout (sidebar)
    map/                  # MapLibre GL JS component with clustering & Geoapify abstraction
    shops/                # ShopCard & ShopPreviewPanel
  features/
    authentication/       # Login, Register, User Profile portal
    discovery/            # Homepage, Discover, Shops Directory, Category/Style/Area taxonomy
    map/                  # Full interactive Map workspace
    shops/                # Shop Profile with hours, prices, check-ins, reviews
    community/            # Collections, Deals, Shopping Routes, Check-ins, Submit Shop, Legal
    contributors/         # Contributor Dashboard, Tasks, Submissions, Dual-Ledger Rewards, Campaigns
    admin/                # 16-route Admin Control Center
    business/             # 5-route Shop Owner Portal
  config/                 # Client env validation, design tokens, 51-route registry
  hooks/                  # AppStateProvider (catalog, saves, in-memory preview session)
  lib/                    # Pure decoupled logic: mapEngine.ts, validators.ts, supabase.ts
  services/               # Typed frontend API client (src/services/api.ts)
  types/                  # Shared domain types aligned with SQL schema
supabase/
  migrations/             # 40-table PostGIS schema + full RLS policy suite
  seed/                   # Idempotent Ho Chi Minh City SQL seed
  tests/                  # SQL RLS assertions & automated Node migration verifier
docs/                     # 12 architecture, schema, API, design, QA, and handoff documents
```

## 3. Security & Trust Boundaries
- `SUPABASE_SERVICE_ROLE_KEY` and server `GEOAPIFY_API_KEY` exist exclusively in `server/env.ts` (`process.env`) and are never prefixed with `VITE_` or serialized to `/api/health`.
- Public users browse verified catalog routes without authentication.
- Submission reviews enforce anti-self-approval in three layers: UI guard (`canReviewSubmission`), Express API (`POST /api/admin/submissions/:id/review` returns `403`), and PostgreSQL schema + RLS (`CHECK (reviewer_id <> submitted_by)`).
