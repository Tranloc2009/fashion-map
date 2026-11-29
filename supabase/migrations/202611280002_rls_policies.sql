-- ============================================================================
-- LOCALFIT — Row Level Security (RLS) & Role-Based Access Policies
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_role(target_user UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = target_user
      AND role = required_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(target_user UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(target_user, 'admin') OR public.has_role(target_user, 'moderator');
$$;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.styles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_styles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opening_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_reward_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_change_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PUBLIC CATALOG READ POLICIES (Unauthenticated browsing allowed)
-- ============================================================================

CREATE POLICY "public_read_categories" ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY "public_read_styles" ON public.styles FOR SELECT USING (TRUE);
CREATE POLICY "public_read_published_shops" ON public.shops FOR SELECT USING (status = 'published' OR owner_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "public_read_shop_styles" ON public.shop_styles FOR SELECT USING (TRUE);
CREATE POLICY "public_read_shop_photos" ON public.shop_photos FOR SELECT USING (TRUE);
CREATE POLICY "public_read_opening_hours" ON public.opening_hours FOR SELECT USING (TRUE);
CREATE POLICY "public_read_price_observations" ON public.price_observations FOR SELECT USING (TRUE);
CREATE POLICY "public_read_public_collections" ON public.collections FOR SELECT USING (is_public = TRUE OR owner_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "public_read_collection_items" ON public.collection_items FOR SELECT USING (TRUE);
CREATE POLICY "public_read_public_routes" ON public.routes FOR SELECT USING (is_public = TRUE OR owner_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "public_read_route_stops" ON public.route_stops FOR SELECT USING (TRUE);
CREATE POLICY "public_read_visible_checkins" ON public.checkins FOR SELECT USING (is_hidden = FALSE OR user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "public_read_visible_reviews" ON public.reviews FOR SELECT USING (is_hidden = FALSE OR user_id = auth.uid() OR public.is_staff(auth.uid()));

-- ============================================================================
-- PROFILES & ROLES
-- ============================================================================

CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (TRUE);
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "user_roles_self_or_admin_read" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "user_roles_admin_manage" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============================================================================
-- CONTRIBUTOR SUBMISSIONS & ANTI-SELF-APPROVAL
-- ============================================================================

CREATE POLICY "submissions_read_own_or_staff" ON public.shop_submissions
  FOR SELECT USING (submitted_by = auth.uid() OR public.is_staff(auth.uid()));

CREATE POLICY "submissions_insert_authenticated" ON public.shop_submissions
  FOR INSERT WITH CHECK (auth.uid() = submitted_by AND status = 'pending');

CREATE POLICY "submissions_staff_update" ON public.shop_submissions
  FOR UPDATE USING (public.is_staff(auth.uid()) AND submitted_by <> auth.uid());

-- Explicitly block contributors from reviewing or approving their own submissions
CREATE POLICY "submission_reviews_staff_no_self_approval" ON public.submission_reviews
  FOR INSERT WITH CHECK (
    public.is_staff(auth.uid())
    AND reviewer_id = auth.uid()
    AND reviewer_id <> submitted_by
  );

CREATE POLICY "submission_reviews_read" ON public.submission_reviews
  FOR SELECT USING (submitted_by = auth.uid() OR public.is_staff(auth.uid()));

-- ============================================================================
-- SEPARATED LEDGERS (Read own; write staff/admin only)
-- ============================================================================

CREATE POLICY "points_ledger_read_own_or_admin" ON public.contributor_points_ledger
  FOR SELECT USING (contributor_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE POLICY "points_ledger_staff_insert" ON public.contributor_points_ledger
  FOR INSERT WITH CHECK (public.is_staff(auth.uid()) AND contributor_id <> auth.uid());

CREATE POLICY "reward_ledger_read_own_or_admin" ON public.contributor_reward_ledger
  FOR SELECT USING (contributor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "reward_ledger_admin_manage" ON public.contributor_reward_ledger
  FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "payout_transactions_read_own_or_admin" ON public.payout_transactions
  FOR SELECT USING (contributor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "payout_transactions_admin_manage" ON public.payout_transactions
  FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin') AND approved_by <> contributor_id);

-- ============================================================================
-- COMMUNITY WRITES & ADMIN AUDITING
-- ============================================================================

CREATE POLICY "checkins_self_insert" ON public.checkins FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "checkins_self_delete" ON public.checkins FOR DELETE USING (auth.uid() = user_id OR public.is_staff(auth.uid()));
CREATE POLICY "reviews_self_manage" ON public.reviews FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "collections_self_manage" ON public.collections FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "notifications_self_read" ON public.notifications FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "moderation_actions_staff_only" ON public.moderation_actions
  FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "admin_audit_logs_admin_only" ON public.admin_audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "data_change_logs_staff_only" ON public.data_change_logs
  FOR SELECT USING (public.is_staff(auth.uid()));
