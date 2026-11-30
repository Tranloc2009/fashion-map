import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { HCMC_BOUNDS } from '../../lib/mapEngine';
import { Modal } from '../../components/ui/Primitives';

type ScoutImage = {
  id?: string;
  url: string;
  alt: string;
  caption?: string;
  isPrimary?: boolean;
  usageRights: string;
  sourceUrl: string;
  width?: number;
  height?: number;
};

function ScoutDraftPhoto({ image, token, className }: { image: ScoutImage; token: string; className: string }) {
  const [preview, setPreview] = useState<string>();
  const needsToken = image.usageRights === 'scout_reviewed' && /^\/api\/scout\/media\/[a-f0-9-]{36}\.webp$/i.test(image.url);
  useEffect(() => {
    setPreview(undefined);
    if (!needsToken) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    fetch(image.url, { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview(objectUrl);
      }).catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [image.url, needsToken, token]);
  return <img src={needsToken ? preview : image.url} alt={image.alt} className={className} />;
}

type DuplicateInfo = {
  slug: string;
  shopName: string;
  reason: string;
};

type ScoutDraft = {
  id: string;
  status: 'pending' | 'published' | 'rejected';
  updatedAt: string;
  createdAt: string;
  lastSyncedAt: string;
  syncCount: number;
  contentHash: string;
  duplicate: string | null;
  duplicateInfo?: DuplicateInfo | null;
  published?: { slug: string; name: string };
  publishedAt?: string;
  publishedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  data: {
    scoutId: string;
    brandGroupId?: string;
    branchLabel?: string;
    campaignId?: string;
    name: string;
    tagline?: string;
    description?: string;
    categorySlug: string;
    location: {
      address: string;
      lat: number;
      lng: number;
      district?: string;
      source: string;
      precision: 'exact_storefront' | 'approximate_area';
    };
    priceMinVnd?: number;
    priceMaxVnd?: number;
    priceSource?: string;
    openingHoursRaw?: string;
    website?: string;
    phone?: string;
    phoneSource?: string;
    instagramHandle?: string;
    socials: { platform: string; url: string; source: string }[];
    sources: string[];
    images?: ScoutImage[];
  };
};

type SyncHistoryEntry = {
  id: string;
  batchId: string;
  syncType: 'single' | 'bulk' | 'multi_branch' | 'incremental';
  receivedAt: string;
  scoutVersion?: string;
  retryAttempt: number;
  totalItems: number;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  duplicateCount: number;
  failedCount: number;
  status: 'completed' | 'partial' | 'failed';
};

type RetryQueueItem = {
  id: string;
  batchId: string;
  scoutId: string;
  reason: string;
  attempts: number;
  status: 'queued' | 'resolved';
  updatedAt: string;
};

type ScoutStatusResponse = {
  enabled: boolean;
  mode: 'disabled' | 'local' | 'production';
  requireHttps: boolean;
  trustedEndpointsConfigured: boolean;
  trustedMediaHostsConfigured: boolean;
  localKeyAllowed: boolean;
  staffSetupRequired: boolean;
  connectionStatus: 'connected' | 'idle' | 'offline_catalog_ready';
  lastScoutHeartbeatAt: string | null;
  lastSyncAt: string | null;
  counts: {
    pending: number;
    published: number;
    rejected: number;
    retryQueued: number;
  };
};

type EditDraftState = {
  id: string;
  updatedAt: string;
  name: string;
  branchLabel: string;
  tagline: string;
  description: string;
  categorySlug: string;
  district: string;
  address: string;
  lat: string;
  lng: string;
  priceMinVnd: string;
  priceMaxVnd: string;
  phone: string;
  website: string;
  instagramHandle: string;
  images: ScoutImage[];
  approvedImageUrls: string[];
};

const CATEGORIES = [
  { slug: 'vintage', label: 'Vintage' },
  { slug: 'thrift', label: 'Thrift' },
  { slug: 'secondhand', label: 'Secondhand' },
  { slug: 'streetwear', label: 'Streetwear' },
  { slug: 'local-brand', label: 'Local Brand' },
  { slug: 'avant-garde', label: 'Avant-Garde' },
];

function safeExternalHref(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch {
    return null;
  }
  return null;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CoordinateMiniMap({
  lat,
  lng,
  district,
  precision,
}: {
  lat: number;
  lng: number;
  district?: string;
  precision: string;
}) {
  const xPct = Math.max(
    8,
    Math.min(
      92,
      ((lng - HCMC_BOUNDS.minLng) / (HCMC_BOUNDS.maxLng - HCMC_BOUNDS.minLng)) * 100
    )
  );
  const yPct = Math.max(
    12,
    Math.min(
      88,
      (1 - (lat - HCMC_BOUNDS.minLat) / (HCMC_BOUNDS.maxLat - HCMC_BOUNDS.minLat)) * 100
    )
  );

  const gmaps = new URL('https://www.google.com/maps/search/');
  gmaps.searchParams.set('api', '1');
  gmaps.searchParams.set('query', `${lat},${lng}`);

  return (
    <div className="rounded-lg border border-[#D8D8D1] bg-[#F7F8F5] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#111111] flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#792EFF]" aria-hidden="true" />
          Map Pin Preview · {district || 'Ho Chi Minh City'}
        </span>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-[#D8D8D1] text-[#575752]">
          {precision === 'exact_storefront' ? 'Exact Storefront' : 'Approximate Area'}
        </span>
      </div>
      <div
        className="relative h-24 w-full rounded-md border border-[#CCD8CF] overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #CBD5E1 1px, transparent 0)',
          backgroundSize: '14px 14px',
          backgroundColor: '#EEF2EE',
        }}
        aria-label={`HCMC map coordinate plot at ${lat.toFixed(5)}, ${lng.toFixed(5)}`}
      >
        <span className="absolute top-1.5 left-2 font-mono text-[9px] uppercase tracking-wider text-[#575752]">
          HCMC Grid
        </span>
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${xPct}%`, top: `${yPct}%` }}
        >
          <span className="h-3.5 w-3.5 rounded-full bg-[#FF3D9A] border-2 border-[#151322] shadow-sm" />
        </div>
        <span className="absolute bottom-1.5 right-2 font-mono text-[10px] bg-white/90 px-1.5 py-0.5 rounded text-[#111111]">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <a
          className="inline-flex items-center gap-1 font-medium text-[#245BFF] hover:underline"
          href={gmaps.href}
          target="_blank"
          rel="noreferrer"
        >
          Verify on Google Maps
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
        <Link
          className="inline-flex items-center gap-1 font-medium text-[#111111] hover:underline"
          to={`/map?lat=${lat}&lng=${lng}&zoom=16`}
        >
          Open Area on LOCALFIT Map
        </Link>
      </div>
    </div>
  );
}

export function ScoutDraftInbox({ onPublish }: { onPublish: () => Promise<void> }) {
  const [status, setStatus] = useState<ScoutStatusResponse | null>(null);

  // Auth state kept strictly in React memory (never localStorage or sessionStorage)
  const [authToken, setAuthToken] = useState('');
  const [authActor, setAuthActor] = useState<string | null>(null);
  const [authModeTab, setAuthModeTab] = useState<'staff' | 'local_key'>('staff');
  const [emailInput, setEmailInput] = useState('admin@localfit.vn');
  const [passwordInput, setPasswordInput] = useState('');
  const [localKeyInput, setLocalKeyInput] = useState('');

  // Inbox data
  const [drafts, setDrafts] = useState<ScoutDraft[] | null>(null);
  const [syncHistory, setSyncHistory] = useState<SyncHistoryEntry[]>([]);
  const [retryQueue, setRetryQueue] = useState<RetryQueueItem[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'published' | 'rejected' | 'history'>('pending');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Edit & Reject modals
  const [editingDraft, setEditingDraft] = useState<EditDraftState | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ScoutDraft | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/scout/status');
      if (!response.ok) return;
      const data = (await response.json()) as ScoutStatusResponse;
      setStatus(data);
    } catch {
      // Non-fatal: keep UI silent if unreachable
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const authFetch = useCallback(
    async (
      endpoint: string,
      options: { method?: 'GET' | 'POST' | 'PATCH'; body?: object; tokenOverride?: string } = {}
    ) => {
      const token = options.tokenOverride ?? authToken;
      const response = await fetch('/api/scout' + endpoint, {
        method: options.method ?? (options.body ? 'POST' : 'GET'),
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Unable to connect to Scout Draft Inbox.');
      }
      return result;
    },
    [authToken]
  );

  const loadInboxData = useCallback(
    async (tokenOverride?: string) => {
      const result = await authFetch('/drafts', { tokenOverride });
      setDrafts(result.drafts ?? []);
      setSyncHistory(result.syncHistory ?? []);
      setRetryQueue(result.retryQueue ?? []);
      if (result.actor) setAuthActor(result.actor);
      await loadStatus();
    },
    [authFetch, loadStatus]
  );

  async function handleStaffAuthSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const endpoint = status?.staffSetupRequired ? '/api/scout/staff/setup' : '/api/scout/staff/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim(), password: passwordInput }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Staff authentication failed.');
      setAuthToken(result.token);
      setAuthActor(result.email);
      setPasswordInput('');
      setMessage(
        status?.staffSetupRequired
          ? `Staff admin account claimed for ${result.email}.`
          : `Signed in as ${result.email}.`
      );
      await loadInboxData(result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate staff user.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLocalKeySubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const trimmed = localKeyInput.trim();
      setAuthToken(trimmed);
      await loadInboxData(trimmed);
      setLocalKeyInput('');
      setMessage('Loaded local pilot Scout inbox.');
    } catch (err) {
      setAuthToken('');
      setDrafts(null);
      setError(err instanceof Error ? err.message : 'Invalid local review key.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      if (authToken.startsWith('stf_')) {
        await authFetch('/staff/logout', { method: 'POST', body: {} }).catch(() => {});
      }
    } finally {
      setAuthToken('');
      setAuthActor(null);
      setDrafts(null);
      setSyncHistory([]);
      setRetryQueue([]);
      setSelectedIds(new Set());
      setMessage('Signed out of Scout Draft Inbox.');
      setBusy(false);
    }
  }

  async function handlePublishSingle(draft: ScoutDraft) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await authFetch(`/drafts/${encodeURIComponent(draft.id)}/publish`, {
        method: 'POST',
        body: { updatedAt: draft.updatedAt },
      });
      setMessage(`Published "${draft.data.name}" to the live LOCALFIT catalog & map.`);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(draft.id);
        return next;
      });
      await loadInboxData();
      await onPublish();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish draft.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkPublish() {
    if (!drafts || selectedIds.size === 0) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const items = drafts
        .filter((d) => selectedIds.has(d.id) && d.status === 'pending' && !d.duplicate)
        .map((d) => ({ id: d.id, updatedAt: d.updatedAt }));
      if (items.length === 0) {
        setError('No eligible non-duplicate pending drafts selected.');
        return;
      }
      const res = await authFetch('/drafts/bulk-publish', {
        method: 'POST',
        body: { items },
      });
      setMessage(
        `Bulk approval complete: ${res.publishedCount} published${
          res.skippedCount > 0 ? `, ${res.skippedCount} skipped` : ''
        }.`
      );
      setSelectedIds(new Set());
      await loadInboxData();
      await onPublish();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk approval failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReject(event: FormEvent) {
    event.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 3) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await authFetch(`/drafts/${encodeURIComponent(rejectTarget.id)}/reject`, {
        method: 'POST',
        body: { updatedAt: rejectTarget.updatedAt, reason: rejectReason.trim() },
      });
      setMessage(`Rejected "${rejectTarget.data.name}".`);
      setRejectTarget(null);
      setRejectReason('');
      await loadInboxData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject draft.');
    } finally {
      setBusy(false);
    }
  }

  function openEditModal(draft: ScoutDraft) {
    const imgs = draft.data.images ?? [];
    setEditingDraft({
      id: draft.id,
      updatedAt: draft.updatedAt,
      name: draft.data.name,
      branchLabel: draft.data.branchLabel ?? '',
      tagline: draft.data.tagline ?? '',
      description: draft.data.description ?? '',
      categorySlug: draft.data.categorySlug,
      district: draft.data.location.district ?? 'District 1',
      address: draft.data.location.address,
      lat: String(draft.data.location.lat),
      lng: String(draft.data.location.lng),
      priceMinVnd: draft.data.priceMinVnd !== undefined ? String(draft.data.priceMinVnd) : '',
      priceMaxVnd: draft.data.priceMaxVnd !== undefined ? String(draft.data.priceMaxVnd) : '',
      phone: draft.data.phone ?? '',
      website: draft.data.website ?? '',
      instagramHandle: draft.data.instagramHandle ?? '',
      images: imgs,
      approvedImageUrls: imgs.map((i) => i.url),
    });
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingDraft) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload: Record<string, unknown> = {
        updatedAt: editingDraft.updatedAt,
        name: editingDraft.name.trim(),
        branchLabel: editingDraft.branchLabel.trim() || undefined,
        tagline: editingDraft.tagline.trim(),
        description: editingDraft.description.trim(),
        categorySlug: editingDraft.categorySlug,
        district: editingDraft.district.trim(),
        address: editingDraft.address.trim(),
        lat: Number(editingDraft.lat),
        lng: Number(editingDraft.lng),
        phone: editingDraft.phone.trim(),
        website: editingDraft.website.trim(),
        instagramHandle: editingDraft.instagramHandle.trim(),
        approvedImageUrls: editingDraft.approvedImageUrls,
      };
      if (editingDraft.priceMinVnd.trim() !== '') {
        payload.priceMinVnd = Number(editingDraft.priceMinVnd);
      }
      if (editingDraft.priceMaxVnd.trim() !== '') {
        payload.priceMaxVnd = Number(editingDraft.priceMaxVnd);
      }
      await authFetch(`/drafts/${encodeURIComponent(editingDraft.id)}`, {
        method: 'PATCH',
        body: payload,
      });
      setMessage(`Saved edits to "${editingDraft.name}".`);
      setEditingDraft(null);
      await loadInboxData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft edits.');
    } finally {
      setBusy(false);
    }
  }

  const pendingDrafts = useMemo(
    () => (drafts ?? []).filter((d) => d.status === 'pending' && !d.published),
    [drafts]
  );
  const publishedDrafts = useMemo(
    () => (drafts ?? []).filter((d) => d.status === 'published' || Boolean(d.published)),
    [drafts]
  );
  const rejectedDrafts = useMemo(
    () => (drafts ?? []).filter((d) => d.status === 'rejected'),
    [drafts]
  );
  const eligiblePendingIds = useMemo(
    () => pendingDrafts.filter((d) => !d.duplicate).map((d) => d.id),
    [pendingDrafts]
  );

  if (!status) return null;

  if (!status.enabled) {
    return (
      <section
        id="scout-drafts"
        data-testid="scout-draft-inbox-disabled"
        className="rounded-xl border border-[#E3E3DD] bg-[#FAFAF8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h2 className="text-sm font-bold text-[#111111] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#575752]" aria-hidden="true" />
            Decoupled Scout Sync Inbox — Standby (Offline-Ready)
          </h2>
          <p className="mt-0.5 text-xs text-[#575752]">
            LOCALFIT runs independently when Scout is offline. Configure server-side{' '}
            <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E3E3DD]">
              LOCALFIT_SCOUT_MODE
            </code>
            ,{' '}
            <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E3E3DD]">
              LOCALFIT_SCOUT_DATA_FILE
            </code>
            , and{' '}
            <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E3E3DD]">
              LOCALFIT_SCOUT_IMPORT_KEY
            </code>{' '}
            to accept server-to-server Scout drafts.
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center rounded-full bg-[#EEF2EE] text-[#21382A] px-2.5 py-1 font-mono text-[11px] font-semibold">
          Catalog Independent
        </span>
      </section>
    );
  }

  const connectionMeta =
    status.connectionStatus === 'connected'
      ? { label: 'Scout Connected', badge: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
      : status.connectionStatus === 'idle'
        ? { label: 'Scout Idle', badge: 'bg-amber-100 text-amber-900 border-amber-300' }
        : {
            label: 'Scout Offline · Catalog Operational',
            badge: 'bg-slate-100 text-slate-800 border-slate-300',
          };

  const visibleDrafts =
    activeTab === 'pending'
      ? pendingDrafts
      : activeTab === 'published'
        ? publishedDrafts
        : rejectedDrafts;

  return (
    <section
      id="scout-drafts"
      data-testid="scout-draft-inbox"
      className="space-y-5 rounded-xl border border-[#CCD8CF] bg-[#F3F7F3] p-5"
      aria-labelledby="scout-drafts-title"
    >
      {/* Header & Connection Status */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#CCD8CF] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="scout-drafts-title" className="text-xl font-bold text-[#151322]">
              Scout Draft Inbox
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                status.mode === 'production'
                  ? 'bg-[#151322] text-[#D7FF38] border-[#151322]'
                  : 'bg-white text-[#21382A] border-[#ABBDB0]'
              }`}
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              {status.mode === 'production' ? 'Production HTTPS Mode' : 'Local Pilot Mode'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${connectionMeta.badge}`}
            >
              {connectionMeta.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4A5A50]">
            Manual staff approval required — Scout drafts are never auto-published. Last sync:{' '}
            <strong>{formatDateTime(status.lastSyncAt)}</strong> · Last heartbeat:{' '}
            <strong>{formatDateTime(status.lastScoutHeartbeatAt)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="rounded-md bg-white border border-[#CCD8CF] px-2.5 py-1 text-[#151322]">
            Pending: <strong>{status.counts.pending}</strong>
          </span>
          <span className="rounded-md bg-white border border-[#CCD8CF] px-2.5 py-1 text-emerald-800">
            Published: <strong>{status.counts.published}</strong>
          </span>
          <span className="rounded-md bg-white border border-[#CCD8CF] px-2.5 py-1 text-rose-800">
            Rejected: <strong>{status.counts.rejected}</strong>
          </span>
          <span className="rounded-md bg-white border border-[#CCD8CF] px-2.5 py-1 text-amber-800">
            Retry Queue: <strong>{status.counts.retryQueued}</strong>
          </span>
        </div>
      </div>

      {/* Authentication Gate */}
      {!drafts ? (
        <div className="rounded-lg border border-[#CCD8CF] bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#151322]">
                {status.staffSetupRequired
                  ? 'First-Run Staff Admin Setup'
                  : 'Staff Review Authentication'}
              </h3>
              <p className="text-xs text-[#575752]">
                {status.mode === 'production'
                  ? 'Production mode requires verified staff credentials. Session tokens stay in memory only.'
                  : 'Sign in with a Staff account or use the local pilot review key.'}
              </p>
            </div>
            {status.localKeyAllowed && (
              <div className="inline-flex rounded-md border border-[#D8D8D1] p-0.5 bg-[#F7F8F5] text-xs">
                <button
                  type="button"
                  onClick={() => setAuthModeTab('staff')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    authModeTab === 'staff' ? 'bg-[#151322] text-white' : 'text-[#575752]'
                  }`}
                >
                  Staff Login
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModeTab('local_key')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    authModeTab === 'local_key' ? 'bg-[#151322] text-white' : 'text-[#575752]'
                  }`}
                >
                  Local Key
                </button>
              </div>
            )}
          </div>

          {authModeTab === 'staff' || !status.localKeyAllowed ? (
            <form
              onSubmit={(e) => void handleStaffAuthSubmit(e)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <label className="grid gap-1 text-xs font-semibold text-[#151322]">
                Staff Email
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="rounded-md border border-[#ABBDB0] bg-white px-3 py-2 text-sm font-normal"
                  placeholder="admin@localfit.vn"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#151322]">
                {status.staffSetupRequired ? 'Create Staff Password (min 8 chars)' : 'Staff Password'}
                <input
                  type="password"
                  autoComplete="off"
                  required
                  minLength={8}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="rounded-md border border-[#ABBDB0] bg-white px-3 py-2 text-sm font-normal"
                  placeholder="••••••••"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                data-testid="scout-staff-login-btn"
                className="rounded-md bg-[#151322] hover:bg-[#792EFF] transition-colors px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                {status.staffSetupRequired ? 'Claim Staff Account' : 'Sign In & Load Drafts'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleLocalKeySubmit(e)} className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-xs font-semibold text-[#21382A]">
                Local Pilot Review Key
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={localKeyInput}
                  onChange={(e) => setLocalKeyInput(e.target.value)}
                  className="rounded-md border border-[#ABBDB0] bg-white px-3 py-2 text-sm font-normal min-w-[260px]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-[#345341] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 cursor-pointer"
              >
                Load Drafts
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          {/* Authenticated Toolbar & Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {(
                [
                  { id: 'pending', label: `Pending (${pendingDrafts.length})` },
                  { id: 'published', label: `Published (${publishedDrafts.length})` },
                  { id: 'rejected', label: `Rejected (${rejectedDrafts.length})` },
                  { id: 'history', label: `Sync History (${syncHistory.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#151322] text-[#D7FF38]'
                      : 'bg-white border border-[#CCD8CF] text-[#21382A] hover:bg-[#EAF1EC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#4A5A50]">
                Signed in: <strong className="text-[#151322]">{authActor}</strong>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void loadInboxData()}
                className="inline-flex items-center gap-1 rounded-md border border-[#CCD8CF] bg-white px-2.5 py-1.5 font-medium text-[#151322] hover:bg-[#F7F8F5] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1 rounded-md border border-[#CCD8CF] bg-white px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Bulk Approval Bar */}
          {activeTab === 'pending' && eligiblePendingIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CCD8CF] bg-white px-4 py-2.5 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-[#151322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    eligiblePendingIds.length > 0 &&
                    eligiblePendingIds.every((id) => selectedIds.has(id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(new Set(eligiblePendingIds));
                    } else {
                      setSelectedIds(new Set());
                    }
                  }}
                />
                Select all eligible non-duplicate drafts ({eligiblePendingIds.length})
              </label>
              <button
                type="button"
                disabled={busy || selectedIds.size === 0}
                data-testid="scout-bulk-approve-btn"
                onClick={() => void handleBulkPublish()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#792EFF] hover:bg-[#5E1FE0] px-3 py-1.5 font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Approve Selected ({selectedIds.size})
              </button>
            </div>
          )}

          {/* Sync History & Retry Queue Tab */}
          {activeTab === 'history' ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#CCD8CF] bg-white p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#151322] flex items-center gap-1.5">
                  <History className="h-4 w-4 text-[#792EFF]" aria-hidden="true" />
                  Synchronization History
                </h3>
                {syncHistory.length === 0 ? (
                  <p className="text-xs text-[#575752]">No synchronization batches recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E3E3DD] text-[#575752] font-mono uppercase text-[10px]">
                          <th className="py-2 pr-3">Time</th>
                          <th className="py-2 pr-3">Batch</th>
                          <th className="py-2 pr-3">Type</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3">Created</th>
                          <th className="py-2 pr-3">Updated</th>
                          <th className="py-2 pr-3">Dup/Unch</th>
                          <th className="py-2">Failed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F0EC]">
                        {syncHistory.map((run) => (
                          <tr key={run.id}>
                            <td className="py-2 pr-3 whitespace-nowrap text-[#575752]">
                              {formatDateTime(run.receivedAt)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[11px]">{run.batchId}</td>
                            <td className="py-2 pr-3 capitalize">{run.syncType.replace('_', ' ')}</td>
                            <td className="py-2 pr-3">
                              <span
                                className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                  run.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : run.status === 'partial'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {run.status}
                              </span>
                            </td>
                            <td className="py-2 pr-3 font-mono">{run.createdCount}</td>
                            <td className="py-2 pr-3 font-mono">{run.updatedCount}</td>
                            <td className="py-2 pr-3 font-mono">
                              {run.duplicateCount}/{run.unchangedCount}
                            </td>
                            <td className="py-2 font-mono text-rose-700">{run.failedCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#CCD8CF] bg-white p-4 space-y-2">
                <h3 className="text-sm font-bold text-[#151322] flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  Retry Queue Log ({retryQueue.filter((q) => q.status === 'queued').length} active)
                </h3>
                {retryQueue.length === 0 ? (
                  <p className="text-xs text-[#575752]">Retry queue is clean — no failed items pending.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {retryQueue.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E3E3DD] bg-[#FAFAF8] px-3 py-2"
                      >
                        <div>
                          <span className="font-mono font-semibold text-[#151322]">{item.scoutId}</span>{' '}
                          <span className="text-[#575752]">· {item.reason}</span>
                        </div>
                        <span
                          className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                            item.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {item.status} (attempts: {item.attempts})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : visibleDrafts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#ABBDB0] bg-white p-6 text-center text-sm text-[#575752]">
              No {activeTab} Scout drafts right now.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleDrafts.map((draft) => {
                const { data } = draft;
                const images = data.images ?? [];
                const canSelectForBulk = draft.status === 'pending' && !draft.duplicate;
                const isSelected = selectedIds.has(draft.id);

                return (
                  <article
                    key={draft.id}
                    data-testid={`scout-draft-card-${draft.data.scoutId}`}
                    className="rounded-xl border border-[#CCD8CF] bg-white p-4 space-y-4 shadow-sm"
                  >
                    {/* Top Draft Identity Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {canSelectForBulk && (
                          <input
                            type="checkbox"
                            className="mt-1.5 h-4 w-4 accent-[#792EFF] cursor-pointer"
                            aria-label={`Select ${data.name} for bulk approval`}
                            checked={isSelected}
                            onChange={(e) => {
                              setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(draft.id);
                                else next.delete(draft.id);
                                return next;
                              });
                            }}
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#151322]">{data.name}</h3>
                            {data.branchLabel && (
                              <span className="rounded-full bg-[#F0ECFF] text-[#792EFF] px-2 py-0.5 font-mono text-[10px] font-bold">
                                Branch: {data.branchLabel}
                              </span>
                            )}
                            <span className="rounded-full bg-[#151322] text-white px-2 py-0.5 font-mono text-[10px] uppercase">
                              {data.categorySlug}
                            </span>
                            <span className="font-mono text-[10px] text-[#575752]">
                              ID: {data.scoutId} · Syncs: {draft.syncCount}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm text-[#4A4461]">
                            {data.location.address} · {data.location.district || 'Ho Chi Minh City'}
                          </p>
                          {data.tagline && (
                            <p className="mt-0.5 text-xs font-medium text-[#575752]">{data.tagline}</p>
                          )}
                          {data.description && (
                            <p className="mt-1 text-xs text-[#575752] leading-relaxed">{data.description}</p>
                          )}
                          {data.openingHoursRaw && <p className="mt-1 text-xs">{data.openingHoursRaw}</p>}
                        </div>
                      </div>

                      <div className="text-right font-mono text-[11px] text-[#575752]">
                        <div>Synced: {formatDateTime(draft.lastSyncedAt)}</div>
                        {data.priceMinVnd !== undefined && data.priceMaxVnd !== undefined && (
                          <div className="mt-0.5 font-semibold text-[#151322]">
                            {data.priceMinVnd.toLocaleString()}–{data.priceMaxVnd.toLocaleString()} VND
                            {data.priceSource && <a href={data.priceSource} target="_blank" rel="noreferrer" className="ml-2 underline">Nguồn giá</a>}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Duplicate Warning Banner */}
                    {draft.duplicate && draft.status === 'pending' && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <strong>Possible Duplicate Detected:</strong>{' '}
                            {draft.duplicateInfo?.reason || 'Matches an existing shop in the published catalog.'}
                          </div>
                        </div>
                        <Link
                          className="font-semibold underline text-amber-950"
                          to={`/shop/${encodeURIComponent(draft.duplicate)}`}
                        >
                          Compare with {draft.duplicateInfo?.shopName || draft.duplicate}
                        </Link>
                      </div>
                    )}

                    {/* Image Preview + Map Preview Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {/* Image Preview */}
                      <div className="rounded-lg border border-[#D8D8D1] bg-[#FAFAF8] p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#111111] flex items-center gap-1.5">
                            <ImageIcon className="h-3.5 w-3.5 text-[#792EFF]" aria-hidden="true" />
                            Approved Storage Images ({images.length})
                          </span>
                          <span className="font-mono text-[10px] text-[#575752]">
                            Persistent CDN / Storage
                          </span>
                        </div>
                        {images.length === 0 ? (
                          <p className="text-xs text-[#6B6B65] py-4 text-center">
                            No approved images attached yet.
                          </p>
                        ) : (
                          <div className="grid grid-cols-3 gap-2">
                            {images.map((img, idx) => (
                              <figure
                                key={`${img.url}-${idx}`}
                                className="rounded-md border border-[#D8D8D1] bg-white overflow-hidden"
                              >
                                <ScoutDraftPhoto
                                  image={img}
                                  token={authToken}
                                  className="h-20 w-full object-cover"
                                />
                                <figcaption className="px-1.5 py-1 text-[9px] font-mono text-[#4A4461] truncate">
                                  {img.usageRights}
                                </figcaption>
                              </figure>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Map Preview */}
                      <CoordinateMiniMap
                        lat={data.location.lat}
                        lng={data.location.lng}
                        district={data.location.district}
                        precision={data.location.precision}
                      />
                    </div>

                    {/* Source Verification */}
                    <details className="rounded-lg border border-[#E3E3DD] bg-[#FAFAF8] px-3 py-2 text-xs">
                      <summary className="font-semibold text-[#151322] cursor-pointer">
                        Source Verification & Provenance ({data.sources.length} sources · {data.socials.length}{' '}
                        socials)
                      </summary>
                      <div className="mt-2 space-y-2 text-[#4A4461]">
                        <div className="flex flex-wrap gap-3">
                          {safeExternalHref(data.location.source) && (
                            <a
                              className="underline text-[#245BFF]"
                              href={safeExternalHref(data.location.source)!}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Location Source
                            </a>
                          )}
                          {data.phone && <span>Phone: {data.phone}</span>}
                          {safeExternalHref(data.phoneSource) && (
                            <a
                              className="underline text-[#245BFF]"
                              href={safeExternalHref(data.phoneSource)!}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Phone Source
                            </a>
                          )}
                          {safeExternalHref(data.website) && (
                            <a
                              className="underline text-[#245BFF]"
                              href={safeExternalHref(data.website)!}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Website
                            </a>
                          )}
                          {data.socials.map((item) => {
                            const href = safeExternalHref(item.url);
                            return href ? (
                              <a
                                key={item.url}
                                className="underline text-[#245BFF]"
                                href={href}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {item.platform}
                              </a>
                            ) : null;
                          })}
                        </div>
                        <ul className="list-disc pl-5 space-y-0.5">
                          {Array.from(
                            new Set([...data.sources, ...data.socials.map((s) => s.source)])
                          ).map((src) => {
                            const href = safeExternalHref(src);
                            return href ? (
                              <li key={src}>
                                <a
                                  className="break-all underline"
                                  href={href}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {src}
                                </a>
                              </li>
                            ) : null;
                          })}
                        </ul>
                        <p className="font-mono text-[10px] text-[#6B6B65]">
                          Content hash: {draft.contentHash.slice(0, 16)}…
                          {data.brandGroupId ? ` · Brand Group: ${data.brandGroupId}` : ''}
                        </p>
                      </div>
                    </details>

                    {/* Action Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0EC]">
                      {draft.published ? (
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Published {draft.publishedBy ? `by ${draft.publishedBy}` : ''}
                          </span>
                          <Link
                            className="font-semibold underline text-[#245BFF]"
                            to={`/shop/${encodeURIComponent(draft.published.slug)}`}
                          >
                            Open Shop Profile
                          </Link>
                          <Link
                            className="font-semibold underline text-[#792EFF]"
                            to={`/map?shop=${encodeURIComponent(draft.published.slug)}`}
                          >
                            View on Map
                          </Link>
                        </div>
                      ) : draft.status === 'rejected' ? (
                        <div className="text-xs text-rose-800">
                          <strong>Rejected</strong>
                          {draft.rejectedBy ? ` by ${draft.rejectedBy}` : ''}: {draft.rejectionReason}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditModal(draft)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#151322] bg-white px-3 py-1.5 text-xs font-semibold text-[#151322] hover:bg-[#F0ECFF] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit Before Publish
                          </button>
                          <button
                            type="button"
                            disabled={busy || Boolean(draft.duplicate)}
                            data-testid={`scout-approve-btn-${draft.data.scoutId}`}
                            onClick={() => void handlePublishSingle(draft)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#345341] hover:bg-[#243D2F] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve & Publish
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRejectTarget(draft);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800">
          {message}
        </p>
      )}

      {/* Edit Draft Before Publication Modal */}
      <Modal
        open={Boolean(editingDraft)}
        onClose={() => setEditingDraft(null)}
        title={editingDraft ? `Edit Draft — ${editingDraft.name}` : 'Edit Draft'}
      >
        {editingDraft && (
          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="grid gap-1 font-semibold">
                Shop Name
                <input
                  required
                  value={editingDraft.name}
                  onChange={(e) => setEditingDraft({ ...editingDraft, name: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                Branch Label (optional)
                <input
                  value={editingDraft.branchLabel}
                  onChange={(e) => setEditingDraft({ ...editingDraft, branchLabel: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
                  placeholder="e.g. District 3 Branch"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                Category
                <select
                  value={editingDraft.categorySlug}
                  onChange={(e) => setEditingDraft({ ...editingDraft, categorySlug: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 font-semibold">
                District
                <input
                  required
                  value={editingDraft.district}
                  onChange={(e) => setEditingDraft({ ...editingDraft, district: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
                />
              </label>
            </div>

            <label className="grid gap-1 font-semibold">
              Street Address
              <input
                required
                value={editingDraft.address}
                onChange={(e) => setEditingDraft({ ...editingDraft, address: e.target.value })}
                className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
              />
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="grid gap-1 font-semibold">
                Latitude
                <input
                  type="number"
                  step="any"
                  required
                  value={editingDraft.lat}
                  onChange={(e) => setEditingDraft({ ...editingDraft, lat: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2 py-2 text-sm font-normal"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                Longitude
                <input
                  type="number"
                  step="any"
                  required
                  value={editingDraft.lng}
                  onChange={(e) => setEditingDraft({ ...editingDraft, lng: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2 py-2 text-sm font-normal"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                Min VND
                <input
                  type="number"
                  value={editingDraft.priceMinVnd}
                  onChange={(e) => setEditingDraft({ ...editingDraft, priceMinVnd: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2 py-2 text-sm font-normal"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                Max VND
                <input
                  type="number"
                  value={editingDraft.priceMaxVnd}
                  onChange={(e) => setEditingDraft({ ...editingDraft, priceMaxVnd: e.target.value })}
                  className="rounded border border-[#D8D8D1] px-2 py-2 text-sm font-normal"
                />
              </label>
            </div>

            <label className="grid gap-1 font-semibold">
              Tagline
              <input
                value={editingDraft.tagline}
                onChange={(e) => setEditingDraft({ ...editingDraft, tagline: e.target.value })}
                className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
              />
            </label>

            <label className="grid gap-1 font-semibold">
              Description
              <textarea
                rows={3}
                value={editingDraft.description}
                onChange={(e) => setEditingDraft({ ...editingDraft, description: e.target.value })}
                className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
              />
            </label>

            {editingDraft.images.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-semibold block">Approved Photos to Publish</span>
                <div className="grid grid-cols-3 gap-2">
                  {editingDraft.images.map((img) => {
                    const checked = editingDraft.approvedImageUrls.includes(img.url);
                    return (
                      <label
                        key={img.url}
                        className={`rounded border p-1.5 cursor-pointer space-y-1 ${
                          checked ? 'border-[#792EFF] bg-[#F8F7FF]' : 'border-[#E3E3DD] opacity-60'
                        }`}
                      >
                        <ScoutDraftPhoto image={img} token={authToken} className="h-16 w-full object-cover rounded" />
                        <div className="flex items-center gap-1 text-[10px]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...editingDraft.approvedImageUrls, img.url]
                                : editingDraft.approvedImageUrls.filter((u) => u !== img.url);
                              setEditingDraft({ ...editingDraft, approvedImageUrls: next });
                            }}
                          />
                          <span className="truncate">{img.usageRights}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="rounded-md border border-[#D8D8D1] px-3 py-2 font-semibold text-[#575752] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-[#151322] px-4 py-2 font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                Save Draft Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject Draft Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget ? `Reject Draft — ${rejectTarget.data.name}` : 'Reject Draft'}
      >
        {rejectTarget && (
          <form onSubmit={(e) => void handleConfirmReject(e)} className="space-y-3 text-xs">
            <p className="text-[#575752]">
              Rejected drafts remain in the audit log and are never published to the public LOCALFIT catalog.
            </p>
            <label className="grid gap-1 font-semibold">
              Rejection Reason
              <textarea
                required
                minLength={3}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Storefront closed permanently, unverified source, or duplicate branch."
                className="rounded border border-[#D8D8D1] px-2.5 py-2 text-sm font-normal"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-md border border-[#D8D8D1] px-3 py-2 font-semibold text-[#575752] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || rejectReason.trim().length < 3}
                className="rounded-md bg-rose-700 px-4 py-2 font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
