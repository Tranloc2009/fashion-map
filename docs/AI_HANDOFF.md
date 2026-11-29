# LOCALFIT — Gemini Engineering Handoff Guide

This handoff package enables **Gemini 1 (UI/UX)**, **Gemini 2 (Product UX)**, and **Gemini 3 (QA)** to build on the LOCALFIT foundation without altering core architecture or security boundaries.

## 1. Architecture & Module Boundaries
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + React Router (`src/App.tsx`).
- **Backend**: Express 4 (`server.ts`) mounting `/api/*` + Vite dev middleware on port `3000`.
- **Database**: PostgreSQL + PostGIS + Supabase RLS in `supabase/migrations/`.
- **Map Engine**: MapLibre GL JS (`src/components/map/LocalfitMap.tsx`) backed by pure logic in `src/lib/mapEngine.ts`.
- **Design Tokens**: `src/index.css` and `src/config/designTokens.ts`.

## 2. Ownership & Agent Assignments

### Gemini 1 — UI/UX Specialist
- **Scope**: Visual polish for Homepage (`src/features/discovery/HomePage.tsx`), Map interface (`src/features/map/MapPage.tsx`, `src/components/map/LocalfitMap.tsx`), Shop Profile (`src/features/shops/ShopProfilePage.tsx`), Shop Cards (`src/components/shops/ShopCard.tsx`), and Design System (`src/components/ui/*`, `src/config/designTokens.ts`).
- **Rules**: Preserve the Streetwear Editorial × Modern Map Interface palette, 2+1 typography (`Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`), zero-pill static metadata, and 15% mobile sticky cap.

### Gemini 2 — Product UX Specialist
- **Scope**: Expand workflows for Contributor Portal (`src/features/contributors/ContributorPages.tsx`), Community Feed & Check-ins (`src/features/community/CommunityPages.tsx`), User Collections & Badges (`src/features/authentication/AuthAndProfilePages.tsx`), and Business Owner Portal (`src/features/business/BusinessPages.tsx`).
- **Rules**: Keep `contributor_points_ledger` and `contributor_reward_ledger` strictly separated. Never fabricate wallet balances or allow self-approval.

### Gemini 3 — QA & Verification Specialist
- **Scope**: Execute `docs/QA_TEST_PLAN.md`, verify responsive layouts (`390x844`, `768x1024`, `1440x900`), audit loading/empty/error/success states across all 51 routes, and verify RBAC & RLS invariants.

## 3. File Modification Policy
- **Safe to modify freely**:
  - `src/features/**`
  - `src/components/ui/**`, `src/components/shops/**`, `src/components/layout/**`
  - `src/config/designTokens.ts`, `src/index.css`
  - `docs/**`
- **Do NOT modify without Principal Architect approval**:
  - `supabase/migrations/202611280001_initial_schema.sql` (append new timestamped migrations instead of editing applied migrations)
  - `supabase/migrations/202611280002_rls_policies.sql` (anti-self-approval & ledger RLS policies)
  - `server/env.ts` & `src/config/env.ts` (secret boundary enforcement)
  - `src/lib/validators.ts` (`canReviewSubmission` anti-self-approval invariant)

## 4. Known Limitations & Outstanding Tasks
1. **Live Supabase Wiring**: Client and schema are ready; when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are supplied, swap the Express in-memory preview store (`server.ts`) to query Supabase PostgreSQL directly.
2. **File Storage Uploads**: Storage bucket names (`shop-photos`, `submission-evidence`, `checkin-media`) and client MIME/size validation (`validateUploadFile`) exist; wire multipart upload UI once Supabase Storage bucket policies are provisioned.
3. **Scaffolded Admin Sub-Views**: `/admin/users`, `/admin/contributors`, `/admin/applications`, `/admin/invitations`, `/admin/tasks`, `/admin/checkins`, `/admin/reviews`, `/admin/reports`, and `/admin/payouts` currently render structured foundation empty states mapped to their exact SQL tables.
