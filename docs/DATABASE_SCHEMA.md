# LOCALFIT — Database Schema (PostgreSQL + PostGIS)

Migration files live in `supabase/migrations/`:
- `202611280001_initial_schema.sql` — Extensions (`pgcrypto`, `postgis`), 40 tables, UUID PKs, foreign keys, GIST spatial index, unique constraints, and integrity checks.
- `202611280002_rls_policies.sql` — `has_role` / `is_staff` helpers and Row Level Security policies across all 40 tables.

## Entity Groups (40 Tables)

### Core Entities (10)
`profiles`, `user_roles`, `categories`, `styles`, `shops`, `shop_styles`, `shop_photos`, `shop_sources`, `opening_hours`, `price_observations`.
- `shops.location` uses `GEOGRAPHY(POINT, 4326)` with `GIST` index `idx_shops_location_gist`.

### Contributor & Campaign Entities (14)
`contributor_profiles`, `contributor_applications`, `contributor_invitations`, `campaigns`, `campaign_budgets`, `tasks`, `task_assignments`, `shop_submissions`, `submission_evidence`, `submission_reviews`, `contributor_points_ledger`, `contributor_reward_ledger`, `payout_transactions`, `contributor_disputes`.
- **Ledger Separation**: Non-monetary reputation points (`contributor_points_ledger`) are stored strictly separately from campaign-backed VND monetary rewards (`contributor_reward_ledger`).
- **Anti-Self-Approval**: `submission_reviews` enforces `CONSTRAINT chk_no_self_approval CHECK (reviewer_id <> submitted_by)` plus matching RLS policy.
- **Budget Safety**: `campaign_budgets` enforces `disbursed_vnd <= committed_vnd <= budget_cap_vnd`.

### Community Entities (13)
`checkins`, `checkin_media`, `checkin_likes`, `checkin_comments`, `checkin_reports`, `reviews`, `review_photos`, `collections`, `collection_items`, `routes`, `route_stops`, `user_badges`, `notifications`.

### Administration Entities (3)
`moderation_actions`, `admin_audit_logs`, `data_change_logs`.
