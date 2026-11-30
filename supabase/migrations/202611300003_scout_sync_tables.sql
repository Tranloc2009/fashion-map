-- LOCALFIT Decoupled Scout Synchronization Tables (PostgreSQL / Supabase)
-- Keeps unpublished Scout drafts, media manifests, sync history, and retry queues
-- isolated from the public catalog until explicitly approved by staff.

CREATE TABLE IF NOT EXISTS public.scout_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scout_id TEXT NOT NULL UNIQUE,
  brand_group_id TEXT,
  branch_label TEXT,
  campaign_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
  content_hash TEXT NOT NULL,
  sync_count INTEGER NOT NULL DEFAULT 1,
  payload JSONB NOT NULL,
  published_shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  published_shop_slug TEXT,
  published_at TIMESTAMPTZ,
  published_by TEXT,
  rejected_at TIMESTAMPTZ,
  rejected_by TEXT,
  rejection_reason TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scout_drafts_status ON public.scout_drafts(status);
CREATE INDEX IF NOT EXISTS idx_scout_drafts_brand_group ON public.scout_drafts(brand_group_id);

CREATE TABLE IF NOT EXISTS public.scout_media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sha256 TEXT NOT NULL UNIQUE,
  storage_path TEXT NOT NULL,
  public_cdn_url TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5000000),
  usage_rights TEXT NOT NULL CHECK (usage_rights IN ('owner_approved', 'public_storefront', 'creative_commons', 'editorial_licensed')),
  source_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scout_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT NOT NULL,
  sync_type TEXT NOT NULL CHECK (sync_type IN ('single', 'bulk', 'multi_branch', 'incremental')),
  scout_version TEXT,
  retry_attempt INTEGER NOT NULL DEFAULT 0,
  total_items INTEGER NOT NULL DEFAULT 0,
  created_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  unchanged_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('completed', 'partial', 'failed')),
  item_results JSONB NOT NULL DEFAULT '[]'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scout_sync_runs_received_at ON public.scout_sync_runs(received_at DESC);

CREATE TABLE IF NOT EXISTS public.scout_retry_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT NOT NULL,
  scout_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Strict Row Level Security: public users NEVER read Scout drafts, sync logs, or retry queues.
ALTER TABLE public.scout_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scout_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scout_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scout_retry_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS scout_drafts_staff_only ON public.scout_drafts;
CREATE POLICY scout_drafts_staff_only ON public.scout_drafts
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'moderator')
    )
  );

DROP POLICY IF EXISTS scout_sync_runs_staff_only ON public.scout_sync_runs;
CREATE POLICY scout_sync_runs_staff_only ON public.scout_sync_runs
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'moderator')
    )
  );

DROP POLICY IF EXISTS scout_retry_queue_staff_only ON public.scout_retry_queue;
CREATE POLICY scout_retry_queue_staff_only ON public.scout_retry_queue
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'moderator')
    )
  );

DROP POLICY IF EXISTS scout_media_assets_public_read ON public.scout_media_assets;
CREATE POLICY scout_media_assets_public_read ON public.scout_media_assets
  FOR SELECT
  USING (TRUE);
