# LOCALFIT — Product Master Plan

## 1. Product Vision
LOCALFIT is a field-verified fashion discovery and community platform launching in **Ho Chi Minh City, Vietnam**. It maps vintage stores, thrift lofts, secondhand consignment boutiques, streetwear shops, local Vietnamese brands, and avant-garde ateliers across Saigon's heritage apartment blocks, alleyways, and neighborhoods.

## 2. Target User Segments
- **Shoppers & Explorers**: Discover clothing stores by style, category, VND price band, and district without mandatory registration. Save stores, follow multi-stop shopping routes, and log community or GPS check-ins.
- **Contributors / Field Scouts**: Submit new shops, verify opening hours, audit VND rack prices, and participate in paid data-collection campaigns with strictly separated community points and campaign monetary ledgers.
- **Shop Owners**: Claim verified listings, keep storefront hours and photography accurate, and publish verified archive drops or deals.
- **Operations & Moderators**: Audit submissions (with strict anti-self-approval controls), manage campaigns and budget caps, triage user reports, and oversee data quality.

## 3. Rollout Phases
1. **Phase 1 — Foundation (Completed in `codex/localfit-foundation`)**: Modular React/TypeScript/Express architecture, 51-route shell, MapLibre GL JS + Geoapify abstraction, 40-table PostgreSQL/PostGIS schema + RLS migrations, design tokens, and documentation suite.
2. **Phase 2 — Gemini UI/UX & Product Expansion**: Visual refinement (Gemini 1), deep Contributor/Check-in/Owner workflows (Gemini 2), and cross-device QA hardening (Gemini 3).
3. **Phase 3 — Ho Chi Minh City Beta Launch**: Live Supabase Auth/Storage/PostGIS deployment, Geoapify production keys, and initial District 1 / District 3 / Thao Dien / Phu Nhuan contributor campaign.
