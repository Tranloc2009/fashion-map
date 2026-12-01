-- ============================================================================
-- LOCALFIT — SQL Schema & RLS Verification Checks
-- Run via `psql` against a migrated Supabase/PostgreSQL database.
--
-- These are catalog-level assertions: they verify that RLS is enabled, that
-- the stage 4 parent-aware policies exist with the expected role/visibility
-- fragments, and that server-only tables intentionally have no client
-- policies. Full per-role behavior tests additionally require seeded
-- auth.users/user_roles rows on a staging project (see stage 4 prep notes).
-- ============================================================================

DO $$
DECLARE
  missing_rls INTEGER;
  missing_policies INTEGER;
  permissive_child_policies INTEGER;
  server_only_policies INTEGER;
BEGIN
  -- 1. Verify RLS is enabled on all 45 LOCALFIT public tables
  SELECT COUNT(*) INTO missing_rls
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN (
      'profiles', 'user_roles', 'categories', 'styles', 'shops',
      'shop_styles', 'shop_photos', 'shop_sources', 'opening_hours',
      'price_observations', 'contributor_profiles',
      'contributor_applications', 'contributor_invitations', 'campaigns',
      'campaign_budgets', 'tasks', 'task_assignments', 'shop_submissions',
      'submission_evidence', 'submission_reviews',
      'contributor_points_ledger', 'contributor_reward_ledger',
      'payout_transactions', 'contributor_disputes', 'checkins',
      'checkin_media', 'checkin_likes', 'checkin_comments',
      'checkin_reports', 'reviews', 'review_photos', 'collections',
      'collection_items', 'routes', 'route_stops', 'user_badges',
      'notifications', 'moderation_actions', 'admin_audit_logs',
      'data_change_logs', 'scout_drafts', 'scout_media_assets',
      'scout_sync_runs', 'scout_retry_queue', 'shop_reports'
    )
    AND rowsecurity = FALSE;

  IF missing_rls > 0 THEN
    RAISE EXCEPTION 'RLS check failed: % table(s) missing ENABLE ROW LEVEL SECURITY', missing_rls;
  END IF;

  -- 2. Verify PostGIS spatial index exists on shops.location
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'shops'
      AND indexname = 'idx_shops_location_gist'
  ) THEN
    RAISE EXCEPTION 'PostGIS spatial index idx_shops_location_gist is missing';
  END IF;

  -- 3. Verify anti-self-approval constraint exists on submission_reviews
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_no_self_approval'
  ) THEN
    RAISE EXCEPTION 'Anti-self-approval constraint chk_no_self_approval is missing';
  END IF;

  -- 4. Verify RLS helper functions exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'has_role'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_staff'
  ) THEN
    RAISE EXCEPTION 'RLS helper functions has_role/is_staff are missing';
  END IF;

  -- 5. Verify no unconditional SELECT policy remains on child tables whose
  --    parents are visibility-restricted (stage 4 parent-aware reads).
  SELECT COUNT(*) INTO permissive_child_policies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'shop_styles', 'shop_photos', 'opening_hours', 'price_observations',
      'collection_items', 'route_stops', 'scout_media_assets',
      'checkin_media', 'checkin_likes', 'checkin_comments', 'review_photos'
    )
    AND cmd = 'SELECT'
    AND lower(replace(coalesce(qual, ''), ' ', '')) = 'true';

  IF permissive_child_policies > 0 THEN
    RAISE EXCEPTION 'RLS check failed: % child table(s) still have unconditional SELECT policies', permissive_child_policies;
  END IF;

  -- 6. Verify the stage 4 policies exist
  SELECT COUNT(*) INTO missing_policies
  FROM (
    VALUES
      ('shop_styles', 'shop_styles_parent_visible_read'),
      ('shop_photos', 'shop_photos_parent_visible_read'),
      ('opening_hours', 'opening_hours_parent_visible_read'),
      ('price_observations', 'price_observations_parent_visible_read'),
      ('collection_items', 'collection_items_parent_visible_read'),
      ('route_stops', 'route_stops_parent_visible_read'),
      ('scout_media_assets', 'scout_media_assets_staff_read'),
      ('checkin_media', 'checkin_media_parent_visible_read'),
      ('checkin_media', 'checkin_media_owner_insert'),
      ('checkin_likes', 'checkin_likes_self_insert'),
      ('checkin_likes', 'checkin_likes_self_delete'),
      ('checkin_comments', 'checkin_comments_self_insert'),
      ('checkin_reports', 'checkin_reports_self_insert'),
      ('checkin_reports', 'checkin_reports_self_or_staff_read'),
      ('review_photos', 'review_photos_parent_visible_read'),
      ('submission_evidence', 'submission_evidence_owner_or_staff_read'),
      ('contributor_profiles', 'contributor_profiles_self_or_staff_read'),
      ('contributor_applications', 'contributor_applications_self_insert'),
      ('contributor_applications', 'contributor_applications_staff_update'),
      ('contributor_disputes', 'contributor_disputes_self_insert'),
      ('contributor_disputes', 'contributor_disputes_staff_update'),
      ('user_badges', 'user_badges_public_read')
    ) AS required(tablename, policyname)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = required.tablename
      AND p.policyname = required.policyname
  );

  IF missing_policies > 0 THEN
    RAISE EXCEPTION 'RLS check failed: % stage 4 polic(ies) missing', missing_policies;
  END IF;

  -- 7. Verify parent-aware policy fragments (published/public/owner/staff and
  --    hidden-parent rules) are present in the policy definitions.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'shop_photos'
      AND policyname = 'shop_photos_parent_visible_read'
      AND qual ILIKE '%published%'
      AND qual ILIKE '%is_staff%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'collection_items'
      AND policyname = 'collection_items_parent_visible_read'
      AND qual ILIKE '%is_public%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'checkin_media'
      AND policyname = 'checkin_media_parent_visible_read'
      AND qual ILIKE '%is_hidden%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'review_photos'
      AND policyname = 'review_photos_parent_visible_read'
      AND qual ILIKE '%is_hidden%'
  ) THEN
    RAISE EXCEPTION 'RLS check failed: parent-aware policy fragments are missing';
  END IF;

  -- 8. Verify owner write policies are scoped to authenticated callers
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'checkin_likes'
      AND policyname = 'checkin_likes_self_insert'
      AND cmd = 'INSERT'
      AND 'authenticated' = ANY (roles)
      AND with_check ILIKE '%auth.uid()%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contributor_applications'
      AND policyname = 'contributor_applications_self_insert'
      AND cmd = 'INSERT'
      AND 'authenticated' = ANY (roles)
      AND with_check ILIKE '%pending%'
  ) THEN
    RAISE EXCEPTION 'RLS check failed: owner write policies are not authenticated-scoped';
  END IF;

  -- 9. Verify server-only tables intentionally have no client policies
  SELECT COUNT(*) INTO server_only_policies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'campaigns', 'campaign_budgets', 'tasks', 'task_assignments',
      'contributor_invitations', 'shop_sources'
    );

  IF server_only_policies > 0 THEN
    RAISE EXCEPTION 'RLS check failed: server-only tables unexpectedly have % client polic(ies)', server_only_policies;
  END IF;

  RAISE NOTICE 'All LOCALFIT schema and RLS assertions passed.';
END $$;
