import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/202611280001_initial_schema.sql'),
  'utf8'
);

const RLS_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/202611280002_rls_policies.sql'),
  'utf8'
);

const BOOTSTRAP_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/202612010001_profile_bootstrap_policies.sql'),
  'utf8'
);
const ENGAGEMENT_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/202612010002_engagement_persistence.sql'),
  'utf8'
);

const REQUIRED_TABLES = [
  // Core (10)
  'profiles', 'user_roles', 'shops', 'categories', 'styles', 'shop_styles',
  'shop_photos', 'shop_sources', 'opening_hours', 'price_observations',
  // Contributor (14)
  'contributor_profiles', 'contributor_applications', 'contributor_invitations',
  'campaigns', 'tasks', 'task_assignments', 'shop_submissions',
  'submission_evidence', 'submission_reviews', 'contributor_points_ledger',
  'contributor_reward_ledger', 'campaign_budgets', 'payout_transactions',
  'contributor_disputes',
  // Community (13)
  'checkins', 'checkin_media', 'checkin_likes', 'checkin_comments',
  'checkin_reports', 'reviews', 'review_photos', 'collections',
  'collection_items', 'routes', 'route_stops', 'user_badges', 'notifications',
  // Administration (3)
  'moderation_actions', 'admin_audit_logs', 'data_change_logs',
];

test('initial schema migration creates all 40 required tables with PostGIS geography & separate ledgers', () => {
  assert.match(SCHEMA_SQL, /CREATE EXTENSION IF NOT EXISTS postgis/i);
  assert.match(SCHEMA_SQL, /GEOGRAPHY\(POINT,\s*4326\)/i);
  assert.match(SCHEMA_SQL, /USING GIST \(location\)/i);
  assert.match(SCHEMA_SQL, /CONSTRAINT chk_no_self_approval CHECK \(reviewer_id <> submitted_by\)/i);

  for (const table of REQUIRED_TABLES) {
    const pattern = new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}\\b`, 'i');
    assert.match(SCHEMA_SQL, pattern, `Missing SQL table definition: public.${table}`);
  }
});

test('RLS migration enables Row Level Security on all 40 tables and blocks self-approval', () => {
  for (const table of REQUIRED_TABLES) {
    const pattern = new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i');
    assert.match(RLS_SQL, pattern, `Missing RLS enablement for public.${table}`);
  }

  assert.match(RLS_SQL, /submission_reviews_staff_no_self_approval/i);
  assert.match(RLS_SQL, /reviewer_id <> submitted_by/i);
  assert.match(RLS_SQL, /public_read_published_shops/i);
});


test('profile bootstrap migration allows only self profile and default user role inserts', () => {
  assert.match(BOOTSTRAP_SQL, /profiles_self_insert/i);
  assert.match(BOOTSTRAP_SQL, /auth\.uid\(\) = id/i);
  assert.match(BOOTSTRAP_SQL, /user_roles_self_insert_user_only/i);
  assert.match(BOOTSTRAP_SQL, /role = 'user'/i);
  assert.match(BOOTSTRAP_SQL, /granted_by IS NULL/i);
});


test('engagement migration enforces like uniqueness and adds shop reports', () => {
  assert.match(ENGAGEMENT_SQL, /CREATE UNIQUE INDEX IF NOT EXISTS idx_checkin_likes_unique_user/i);
  assert.match(ENGAGEMENT_SQL, /CREATE TABLE IF NOT EXISTS public\.shop_reports/i);
  assert.match(ENGAGEMENT_SQL, /UNIQUE \(shop_id, reported_by\)/i);
  assert.match(ENGAGEMENT_SQL, /ADD COLUMN IF NOT EXISTS details TEXT/i);
  assert.match(ENGAGEMENT_SQL, /shop_reports_self_insert/i);
  assert.match(ENGAGEMENT_SQL, /auth\.uid\(\) = reported_by/i);
});
