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
const RLS_HARDENING_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/202612010003_rls_hardening.sql'),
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

test('RLS hardening migration replaces permissive child reads with parent-aware policies', () => {
  const droppedPolicies = [
    'public_read_shop_styles',
    'public_read_shop_photos',
    'public_read_opening_hours',
    'public_read_price_observations',
    'public_read_collection_items',
    'public_read_route_stops',
    'scout_media_assets_public_read',
  ];
  for (const policy of droppedPolicies) {
    assert.match(RLS_HARDENING_SQL, new RegExp(`DROP POLICY IF EXISTS "?${policy}"?`, 'i'));
  }

  const parentPolicies = [
    'shop_styles_parent_visible_read',
    'shop_photos_parent_visible_read',
    'opening_hours_parent_visible_read',
    'price_observations_parent_visible_read',
    'collection_items_parent_visible_read',
    'route_stops_parent_visible_read',
    'scout_media_assets_staff_read',
    'checkin_media_parent_visible_read',
    'checkin_likes_parent_visible_read',
    'checkin_comments_parent_visible_read',
    'review_photos_parent_visible_read',
  ];
  for (const policy of parentPolicies) {
    assert.match(RLS_HARDENING_SQL, new RegExp(policy, 'i'));
  }

  assert.match(RLS_HARDENING_SQL, /s\.status = 'published' OR s\.owner_id = auth\.uid\(\) OR public\.is_staff\(auth\.uid\(\)\)/i);
  assert.match(RLS_HARDENING_SQL, /c\.is_public = TRUE OR c\.owner_id = auth\.uid\(\) OR public\.is_staff\(auth\.uid\(\)\)/i);
  assert.match(RLS_HARDENING_SQL, /r\.is_public = TRUE OR r\.owner_id = auth\.uid\(\) OR public\.is_staff\(auth\.uid\(\)\)/i);
  assert.match(RLS_HARDENING_SQL, /c\.is_hidden = FALSE OR c\.user_id = auth\.uid\(\) OR public\.is_staff\(auth\.uid\(\)\)/i);
  assert.match(RLS_HARDENING_SQL, /r\.is_hidden = FALSE OR r\.user_id = auth\.uid\(\) OR public\.is_staff\(auth\.uid\(\)\)/i);
});

test('RLS hardening migration covers no-policy tables with explicit decisions', () => {
  const ownerPolicies = [
    'checkin_media_owner_insert',
    'checkin_likes_self_insert',
    'checkin_likes_self_delete',
    'checkin_comments_self_insert',
    'checkin_reports_self_insert',
    'checkin_reports_self_or_staff_read',
    'review_photos_owner_insert',
    'submission_evidence_owner_or_staff_read',
    'submission_evidence_owner_insert',
    'contributor_profiles_self_or_staff_read',
    'contributor_applications_self_insert',
    'contributor_applications_staff_update',
    'contributor_disputes_self_insert',
    'contributor_disputes_staff_update',
    'user_badges_public_read',
  ];
  for (const policy of ownerPolicies) {
    assert.match(RLS_HARDENING_SQL, new RegExp(policy, 'i'));
  }

  assert.match(RLS_HARDENING_SQL, /s\.status IN \('pending', 'needs_changes'\)/i);
  assert.match(RLS_HARDENING_SQL, /status = 'pending'[\s\S]*reviewed_by IS NULL/i);
  assert.match(RLS_HARDENING_SQL, /applicant_id <> auth\.uid\(\)/i);
  assert.match(RLS_HARDENING_SQL, /contributor_id <> auth\.uid\(\)/i);
  assert.doesNotMatch(
    RLS_HARDENING_SQL,
    /CREATE POLICY[\s\S]*?ON public\.user_badges\s+FOR (INSERT|UPDATE|DELETE|ALL)/i
  );

  const serverOnlyTables = [
    'campaigns',
    'campaign_budgets',
    'tasks',
    'task_assignments',
    'contributor_invitations',
    'shop_sources',
  ];
  assert.match(RLS_HARDENING_SQL, /Server-only tables: intentional deny-by-default/i);
  for (const table of serverOnlyTables) {
    assert.match(RLS_HARDENING_SQL, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i'));
    assert.doesNotMatch(RLS_HARDENING_SQL, new RegExp(`CREATE POLICY[\\s\\S]*?ON public\\.${table}\\b`, 'i'));
  }

  assert.match(RLS_HARDENING_SQL, /profiles stays publicly readable, including district/i);
});
