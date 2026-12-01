-- P0 stage 3: durable engagement persistence.
-- checkin_likes already enforces one like per user per check-in through its
-- PRIMARY KEY (checkin_id, user_id); the explicit unique index below keeps
-- that guarantee visible and guards deployments created from older drafts.

CREATE UNIQUE INDEX IF NOT EXISTS idx_checkin_likes_unique_user
  ON public.checkin_likes (checkin_id, user_id);

CREATE INDEX IF NOT EXISTS idx_checkin_likes_user
  ON public.checkin_likes (user_id);

CREATE INDEX IF NOT EXISTS idx_checkin_comments_checkin_created
  ON public.checkin_comments (checkin_id, created_at);

ALTER TABLE public.checkin_reports
  ADD COLUMN IF NOT EXISTS details TEXT;

CREATE TABLE IF NOT EXISTS public.shop_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  reported_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, reported_by)
);

CREATE INDEX IF NOT EXISTS idx_shop_reports_status_created
  ON public.shop_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_collection_items_shop
  ON public.collection_items (shop_id);

ALTER TABLE public.shop_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_reports_self_insert ON public.shop_reports;
CREATE POLICY shop_reports_self_insert
  ON public.shop_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reported_by);

DROP POLICY IF EXISTS shop_reports_self_select ON public.shop_reports;
CREATE POLICY shop_reports_self_select
  ON public.shop_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = reported_by);
