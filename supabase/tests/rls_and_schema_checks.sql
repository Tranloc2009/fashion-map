-- ============================================================================
-- LOCALFIT — SQL Schema & RLS Verification Checks
-- Run via `psql` against a migrated Supabase/PostgreSQL database.
-- ============================================================================

DO $$
DECLARE
  missing_rls INTEGER;
BEGIN
  -- 1. Verify RLS is enabled on all public tables created by LOCALFIT
  SELECT COUNT(*) INTO missing_rls
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN (
      'profiles', 'user_roles', 'shops', 'shop_submissions',
      'submission_reviews', 'contributor_points_ledger',
      'contributor_reward_ledger', 'payout_transactions'
    )
    AND rowsecurity = FALSE;

  IF missing_rls > 0 THEN
    RAISE EXCEPTION 'RLS check failed: % core table(s) missing ENABLE ROW LEVEL SECURITY', missing_rls;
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

  RAISE NOTICE 'All LOCALFIT schema and RLS assertions passed.';
END $$;
