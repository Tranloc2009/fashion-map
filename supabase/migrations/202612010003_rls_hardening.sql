-- P0 stage 4: Supabase RLS hardening.
--
-- Goals:
-- 1. Child tables must not leak rows belonging to unpublished/private parents.
-- 2. Tables that previously had RLS enabled with no policy get an explicit
--    decision: owner/parent-based policies where the client legitimately
--    needs access, or documented server-only deny-by-default where it does not.
-- 3. No new anonymous write paths are opened. The application server uses the
--    service role for mediated writes; service_role bypasses RLS by design.
--
-- profiles stays publicly readable, including district: the current profile
-- fields (handle, display_name, avatar_url, bio, city, district) are
-- display-oriented and contain no sensitive data.

-- Keep RLS explicitly enabled on every table touched by this migration.
ALTER TABLE public.shop_styles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opening_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scout_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_sources ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- Parent-aware reads for shop child tables.
-- A child row is readable only when its shop is published, owned by the
-- caller, or the caller is staff. This mirrors public_read_published_shops.
-- ============================================================================

DROP POLICY IF EXISTS "public_read_shop_styles" ON public.shop_styles;
DROP POLICY IF EXISTS shop_styles_parent_visible_read ON public.shop_styles;
CREATE POLICY shop_styles_parent_visible_read
  ON public.shop_styles
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.shops s
      WHERE s.id = shop_styles.shop_id
        AND (s.status = 'published' OR s.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "public_read_shop_photos" ON public.shop_photos;
DROP POLICY IF EXISTS shop_photos_parent_visible_read ON public.shop_photos;
CREATE POLICY shop_photos_parent_visible_read
  ON public.shop_photos
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.shops s
      WHERE s.id = shop_photos.shop_id
        AND (s.status = 'published' OR s.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "public_read_opening_hours" ON public.opening_hours;
DROP POLICY IF EXISTS opening_hours_parent_visible_read ON public.opening_hours;
CREATE POLICY opening_hours_parent_visible_read
  ON public.opening_hours
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.shops s
      WHERE s.id = opening_hours.shop_id
        AND (s.status = 'published' OR s.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "public_read_price_observations" ON public.price_observations;
DROP POLICY IF EXISTS price_observations_parent_visible_read ON public.price_observations;
CREATE POLICY price_observations_parent_visible_read
  ON public.price_observations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.shops s
      WHERE s.id = price_observations.shop_id
        AND (s.status = 'published' OR s.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

-- ============================================================================
-- Parent-aware reads for collection and route children.
-- ============================================================================

DROP POLICY IF EXISTS "public_read_collection_items" ON public.collection_items;
DROP POLICY IF EXISTS collection_items_parent_visible_read ON public.collection_items;
CREATE POLICY collection_items_parent_visible_read
  ON public.collection_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.collections c
      WHERE c.id = collection_items.collection_id
        AND (c.is_public = TRUE OR c.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "public_read_route_stops" ON public.route_stops;
DROP POLICY IF EXISTS route_stops_parent_visible_read ON public.route_stops;
CREATE POLICY route_stops_parent_visible_read
  ON public.route_stops
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.routes r
      WHERE r.id = route_stops.route_id
        AND (r.is_public = TRUE OR r.owner_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

-- Scout media assets have no owner or draft foreign key in the current schema,
-- and Scout drafts are staff-only until approved. Keep media assets staff-only
-- for direct client reads; published shop media is served through shop_photos.
DROP POLICY IF EXISTS scout_media_assets_public_read ON public.scout_media_assets;
DROP POLICY IF EXISTS scout_media_assets_staff_read ON public.scout_media_assets;
CREATE POLICY scout_media_assets_staff_read
  ON public.scout_media_assets
  FOR SELECT
  USING (public.is_staff(auth.uid()));

-- ============================================================================
-- Check-in engagement: visibility follows the parent check-in; writes are
-- limited to the owning user. This mirrors public_read_visible_checkins.
-- ============================================================================

DROP POLICY IF EXISTS checkin_media_parent_visible_read ON public.checkin_media;
CREATE POLICY checkin_media_parent_visible_read
  ON public.checkin_media
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_media.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_media_owner_insert ON public.checkin_media;
CREATE POLICY checkin_media_owner_insert
  ON public.checkin_media
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_media.checkin_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS checkin_media_owner_update ON public.checkin_media;
CREATE POLICY checkin_media_owner_update
  ON public.checkin_media
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_media.checkin_id
        AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_media.checkin_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS checkin_media_owner_delete ON public.checkin_media;
CREATE POLICY checkin_media_owner_delete
  ON public.checkin_media
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_media.checkin_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS checkin_likes_parent_visible_read ON public.checkin_likes;
CREATE POLICY checkin_likes_parent_visible_read
  ON public.checkin_likes
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_likes.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_likes_self_insert ON public.checkin_likes;
CREATE POLICY checkin_likes_self_insert
  ON public.checkin_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_likes.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_likes_self_delete ON public.checkin_likes;
CREATE POLICY checkin_likes_self_delete
  ON public.checkin_likes
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS checkin_comments_parent_visible_read ON public.checkin_comments;
CREATE POLICY checkin_comments_parent_visible_read
  ON public.checkin_comments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_comments.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_comments_self_insert ON public.checkin_comments;
CREATE POLICY checkin_comments_self_insert
  ON public.checkin_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_comments.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_comments_self_update ON public.checkin_comments;
CREATE POLICY checkin_comments_self_update
  ON public.checkin_comments
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS checkin_comments_self_delete ON public.checkin_comments;
CREATE POLICY checkin_comments_self_delete
  ON public.checkin_comments
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Reports follow the stage 3 shop_reports pattern: users can file and read
-- their own reports; staff can read and update reports for moderation.
DROP POLICY IF EXISTS checkin_reports_self_insert ON public.checkin_reports;
CREATE POLICY checkin_reports_self_insert
  ON public.checkin_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reported_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.checkins c
      WHERE c.id = checkin_reports.checkin_id
        AND (c.is_hidden = FALSE OR c.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS checkin_reports_self_or_staff_read ON public.checkin_reports;
CREATE POLICY checkin_reports_self_or_staff_read
  ON public.checkin_reports
  FOR SELECT
  TO authenticated
  USING (reported_by = auth.uid() OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS checkin_reports_staff_update ON public.checkin_reports;
CREATE POLICY checkin_reports_staff_update
  ON public.checkin_reports
  FOR UPDATE
  TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- ============================================================================
-- Review photos follow the parent review visibility.
-- ============================================================================

DROP POLICY IF EXISTS review_photos_parent_visible_read ON public.review_photos;
CREATE POLICY review_photos_parent_visible_read
  ON public.review_photos
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = review_photos.review_id
        AND (r.is_hidden = FALSE OR r.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS review_photos_owner_insert ON public.review_photos;
CREATE POLICY review_photos_owner_insert
  ON public.review_photos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = review_photos.review_id
        AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS review_photos_owner_update ON public.review_photos;
CREATE POLICY review_photos_owner_update
  ON public.review_photos
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = review_photos.review_id
        AND r.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = review_photos.review_id
        AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS review_photos_owner_delete ON public.review_photos;
CREATE POLICY review_photos_owner_delete
  ON public.review_photos
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.reviews r
      WHERE r.id = review_photos.review_id
        AND r.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Submission evidence and contributor-owned records.
-- ============================================================================

DROP POLICY IF EXISTS submission_evidence_owner_or_staff_read ON public.submission_evidence;
CREATE POLICY submission_evidence_owner_or_staff_read
  ON public.submission_evidence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.shop_submissions s
      WHERE s.id = submission_evidence.submission_id
        AND (s.submitted_by = auth.uid() OR public.is_staff(auth.uid()))
    )
  );

DROP POLICY IF EXISTS submission_evidence_owner_insert ON public.submission_evidence;
CREATE POLICY submission_evidence_owner_insert
  ON public.submission_evidence
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.shop_submissions s
      WHERE s.id = submission_evidence.submission_id
        AND s.submitted_by = auth.uid()
        AND s.status IN ('pending', 'needs_changes')
    )
  );

DROP POLICY IF EXISTS submission_evidence_owner_update ON public.submission_evidence;
CREATE POLICY submission_evidence_owner_update
  ON public.submission_evidence
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.shop_submissions s
      WHERE s.id = submission_evidence.submission_id
        AND s.submitted_by = auth.uid()
        AND s.status IN ('pending', 'needs_changes')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.shop_submissions s
      WHERE s.id = submission_evidence.submission_id
        AND s.submitted_by = auth.uid()
        AND s.status IN ('pending', 'needs_changes')
    )
  );

DROP POLICY IF EXISTS submission_evidence_owner_delete ON public.submission_evidence;
CREATE POLICY submission_evidence_owner_delete
  ON public.submission_evidence
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.shop_submissions s
      WHERE s.id = submission_evidence.submission_id
        AND s.submitted_by = auth.uid()
        AND s.status IN ('pending', 'needs_changes')
    )
  );

-- Contributor profiles expose tier/standing/payout eligibility, so direct
-- client access is read-own-or-staff only. Creation and changes stay
-- server-mediated after application review.
DROP POLICY IF EXISTS contributor_profiles_self_or_staff_read ON public.contributor_profiles;
CREATE POLICY contributor_profiles_self_or_staff_read
  ON public.contributor_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS contributor_applications_self_or_staff_read ON public.contributor_applications;
CREATE POLICY contributor_applications_self_or_staff_read
  ON public.contributor_applications
  FOR SELECT
  TO authenticated
  USING (applicant_id = auth.uid() OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS contributor_applications_self_insert ON public.contributor_applications;
CREATE POLICY contributor_applications_self_insert
  ON public.contributor_applications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS contributor_applications_staff_update ON public.contributor_applications;
CREATE POLICY contributor_applications_staff_update
  ON public.contributor_applications
  FOR UPDATE
  TO authenticated
  USING (public.is_staff(auth.uid()) AND applicant_id <> auth.uid())
  WITH CHECK (public.is_staff(auth.uid()) AND applicant_id <> auth.uid());

DROP POLICY IF EXISTS contributor_disputes_self_or_staff_read ON public.contributor_disputes;
CREATE POLICY contributor_disputes_self_or_staff_read
  ON public.contributor_disputes
  FOR SELECT
  TO authenticated
  USING (contributor_id = auth.uid() OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS contributor_disputes_self_insert ON public.contributor_disputes;
CREATE POLICY contributor_disputes_self_insert
  ON public.contributor_disputes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    contributor_id = auth.uid()
    AND status = 'open'
    AND resolved_by IS NULL
    AND resolution_note IS NULL
    AND (
      submission_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.shop_submissions s
        WHERE s.id = contributor_disputes.submission_id
          AND s.submitted_by = auth.uid()
      )
    )
    AND (
      reward_ledger_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.contributor_reward_ledger l
        WHERE l.id = contributor_disputes.reward_ledger_id
          AND l.contributor_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS contributor_disputes_staff_update ON public.contributor_disputes;
CREATE POLICY contributor_disputes_staff_update
  ON public.contributor_disputes
  FOR UPDATE
  TO authenticated
  USING (public.is_staff(auth.uid()) AND contributor_id <> auth.uid())
  WITH CHECK (public.is_staff(auth.uid()) AND contributor_id <> auth.uid());

-- Badges are display data shown on public profiles. They are publicly
-- readable, but awarding or changing badges stays server/staff mediated:
-- no client INSERT/UPDATE/DELETE policy is created.
DROP POLICY IF EXISTS user_badges_public_read ON public.user_badges;
CREATE POLICY user_badges_public_read
  ON public.user_badges
  FOR SELECT
  USING (TRUE);

-- ============================================================================
-- Server-only tables: intentional deny-by-default for anon/authenticated.
--
-- No policies are created for campaigns, campaign_budgets, tasks,
-- task_assignments, contributor_invitations, or shop_sources. With RLS
-- enabled and no policy, direct PostgREST access is denied while the
-- application server (service_role) can still mediate admin/contributor
-- workflows. This keeps campaign budgets, invitation codes/emails, task
-- assignment state, and shop source references off direct client paths.
-- ============================================================================

-- Indexes supporting the parent-aware policy lookups above.
CREATE INDEX IF NOT EXISTS idx_shop_photos_shop_id ON public.shop_photos (shop_id);
CREATE INDEX IF NOT EXISTS idx_opening_hours_shop_id ON public.opening_hours (shop_id);
CREATE INDEX IF NOT EXISTS idx_price_observations_shop_id ON public.price_observations (shop_id);
CREATE INDEX IF NOT EXISTS idx_route_stops_route_id ON public.route_stops (route_id);
CREATE INDEX IF NOT EXISTS idx_checkin_media_checkin_id ON public.checkin_media (checkin_id);
CREATE INDEX IF NOT EXISTS idx_checkin_reports_checkin_id ON public.checkin_reports (checkin_id);
CREATE INDEX IF NOT EXISTS idx_review_photos_review_id ON public.review_photos (review_id);
CREATE INDEX IF NOT EXISTS idx_submission_evidence_submission_id ON public.submission_evidence (submission_id);
CREATE INDEX IF NOT EXISTS idx_contributor_applications_applicant_id ON public.contributor_applications (applicant_id);
CREATE INDEX IF NOT EXISTS idx_contributor_disputes_contributor_id ON public.contributor_disputes (contributor_id);
