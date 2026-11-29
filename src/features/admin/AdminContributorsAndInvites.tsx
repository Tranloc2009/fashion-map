import React, { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  Copy,
  Hash,
  Plus,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState, FilterButtonGroup, Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  adminInvitationCreateSchema,
  type AdminInvitationCreateInput,
} from '../../lib/adminEngine';
import { formatNumber } from '../../lib/formatters';
import { api } from '../../services/api';
import type {
  AdminUserRecord,
  Campaign,
  ContributorApplication,
  ContributorInvitation,
  ContributorProfile,
  ContributorStanding,
} from '../../types/domain';

/* ==========================================================================
   1. CONTRIBUTOR MANAGEMENT (/admin/contributors)
   Buttons: Approve, Reject, Suspend, Reactivate, View profile, Assign campaign
   ========================================================================== */

export function AdminContributorsView({
  contributors,
  campaigns,
  canWrite,
  actorRole,
  onRefresh,
}: {
  contributors: ContributorProfile[];
  campaigns: Campaign[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [query, setQuery] = useState('');
  const [standingFilter, setStandingFilter] = useState<'all' | ContributorStanding>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [profileTarget, setProfileTarget] = useState<ContributorProfile | null>(null);
  const [assignTarget, setAssignTarget] = useState<ContributorProfile | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState(campaigns[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contributors.filter((c) => {
      if (standingFilter !== 'all' && c.standing !== standingFilter) return false;
      if (q) {
        const hay = `${c.displayName} ${c.handle} ${c.email} ${c.districts.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contributors, query, standingFilter]);

  const campaignTitleById = useMemo(
    () => new Map(campaigns.map((c) => [c.id, `${c.code} · ${c.title}`])),
    [campaigns]
  );

  const runAction = async (
    contributor: ContributorProfile,
    action: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'assign_campaign',
    campaignId?: string
  ) => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to manage contributors.', 'error');
      return;
    }
    setBusyId(contributor.id);
    try {
      await api.adminContributorAction(contributor.id, { action, campaignId, actorRole });
      const labels: Record<typeof action, string> = {
        approve: `Approved ${contributor.displayName}`,
        reject: `Rejected ${contributor.displayName}`,
        suspend: `Suspended ${contributor.displayName}`,
        reactivate: `Reactivated ${contributor.displayName}`,
        assign_campaign: `Assigned campaign to ${contributor.displayName}`,
      };
      pushToast(labels[action], 'success');
      setAssignTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">Contributor Management</h2>
        <p className="mt-1 text-sm text-[#575752]">
          Approve, suspend, reactivate, inspect profiles, and assign Ho Chi Minh City field scouts to campaigns.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search
            className="h-4 w-4 text-[#73736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contributor, handle, district…"
            aria-label="Search contributors"
            className="w-full min-h-[42px] pl-9 pr-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
          />
        </div>
        <FilterButtonGroup
          label="Filter contributor standing"
          value={standingFilter}
          onChange={setStandingFilter}
          options={[
            { value: 'all', label: `All (${contributors.length})` },
            { value: 'active', label: 'Active' },
            { value: 'pending', label: 'Pending' },
            { value: 'suspended', label: 'Suspended' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No contributors match this filter"
          description="Clear the search query or switch standing filters to view all field scouts."
          actionLabel="Show all contributors"
          onAction={() => {
            setQuery('');
            setStandingFilter('all');
          }}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((contrib) => {
            const standingTone =
              contrib.standing === 'active'
                ? 'text-[#166534]'
                : contrib.standing === 'pending'
                  ? 'text-[#92400E]'
                  : 'text-[#991B1B]';

            return (
              <article
                key={contrib.id}
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#575752]">
                      <span className={`font-semibold capitalize ${standingTone}`}>
                        {contrib.standing}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">@{contrib.handle}</span>
                      <span aria-hidden="true">·</span>
                      <span>Joined {contrib.joinedAt}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#111111]">
                      {contrib.displayName}
                    </h3>
                    <p className="text-xs text-[#575752]">
                      Districts: {contrib.districts.join(', ')} · {contrib.email}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-right font-mono tabular-nums text-xs shrink-0">
                    <div>
                      <p className="text-[#575752]">Accuracy</p>
                      <p className="text-sm font-semibold text-[#111111]">
                        {contrib.accuracyRatePct}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[#575752]">Points</p>
                      <p className="text-sm font-semibold text-[#111111]">
                        {formatNumber(contrib.pointsBalance)} pts
                      </p>
                    </div>
                    <div>
                      <p className="text-[#575752]">Rewards (DEMO)</p>
                      <p className="text-sm font-semibold text-[#111111]">
                        {formatNumber(contrib.monetaryActiveVnd)} VND
                      </p>
                    </div>
                  </div>
                </div>

                {contrib.assignedCampaignIds.length > 0 ? (
                  <p className="text-xs text-[#575752]">
                    Assigned campaigns:{' '}
                    <span className="text-[#111111] font-medium">
                      {contrib.assignedCampaignIds
                        .map((cid) => campaignTitleById.get(cid) ?? cid)
                        .join(' · ')}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-[#73736C]">No active campaign assigned yet.</p>
                )}

                <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    data-control="ADMIN-CONTRIB-VIEW-PROFILE"
                    aria-label={`View profile for ${contrib.displayName}`}
                    onClick={() => setProfileTarget(contrib)}
                  >
                    View Profile
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    data-control="ADMIN-CONTRIB-ASSIGN-CAMPAIGN"
                    aria-label={`Assign campaign to ${contrib.displayName}`}
                    disabled={!canWrite || contrib.standing === 'rejected'}
                    onClick={() => {
                      setAssignTarget(contrib);
                      setSelectedCampaignId(campaigns[0]?.id ?? '');
                    }}
                  >
                    Assign Campaign
                  </Button>

                  {contrib.standing === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        data-control="ADMIN-CONTRIB-APPROVE"
                        aria-label={`Approve ${contrib.displayName}`}
                        disabled={!canWrite}
                        loading={busyId === contrib.id}
                        onClick={() => runAction(contrib, 'approve')}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        data-control="ADMIN-CONTRIB-REJECT"
                        aria-label={`Reject ${contrib.displayName}`}
                        disabled={!canWrite}
                        loading={busyId === contrib.id}
                        onClick={() => runAction(contrib, 'reject')}
                      >
                        Reject
                      </Button>
                    </>
                  )}

                  {contrib.standing === 'active' && (
                    <Button
                      size="sm"
                      variant="danger"
                      data-control="ADMIN-CONTRIB-SUSPEND"
                      aria-label={`Suspend ${contrib.displayName}`}
                      disabled={!canWrite}
                      loading={busyId === contrib.id}
                      onClick={() => runAction(contrib, 'suspend')}
                    >
                      Suspend
                    </Button>
                  )}

                  {(contrib.standing === 'suspended' || contrib.standing === 'rejected') && (
                    <Button
                      size="sm"
                      data-control="ADMIN-CONTRIB-REACTIVATE"
                      aria-label={`Reactivate ${contrib.displayName}`}
                      disabled={!canWrite}
                      loading={busyId === contrib.id}
                      onClick={() => runAction(contrib, 'reactivate')}
                    >
                      Reactivate
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* View Profile Modal */}
      <Modal
        open={Boolean(profileTarget)}
        title={`Contributor Profile · ${profileTarget?.displayName ?? ''}`}
        onClose={() => setProfileTarget(null)}
      >
        {profileTarget ? (
          <dl className="divide-y divide-[#EFEFEB] text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Standing</dt>
              <dd className="font-medium capitalize text-[#111111]">{profileTarget.standing}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Handle &amp; Email</dt>
              <dd className="font-mono text-xs text-[#111111]">
                @{profileTarget.handle} · {profileTarget.email}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Coverage Districts</dt>
              <dd className="text-[#111111]">{profileTarget.districts.join(', ')}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Completed Tasks / Approved</dt>
              <dd className="font-mono tabular-nums text-[#111111]">
                {profileTarget.completedTasks} tasks · {profileTarget.approvedSubmissions} approved
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Points Ledger (Non-Monetary)</dt>
              <dd className="font-mono tabular-nums font-medium text-[#111111]">
                {formatNumber(profileTarget.pointsBalance)} pts
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Monetary Rewards (DEMO)</dt>
              <dd className="font-mono tabular-nums font-medium text-[#111111]">
                {formatNumber(profileTarget.monetaryActiveVnd)} VND · DEMO
              </dd>
            </div>
            <div className="py-2.5 space-y-1">
              <dt className="text-[#575752]">Operations Notes</dt>
              <dd className="text-xs text-[#111111] leading-relaxed">
                {profileTarget.notes ?? 'No operations notes recorded.'}
              </dd>
            </div>
          </dl>
        ) : null}
      </Modal>

      {/* Assign Campaign Modal */}
      <Modal
        open={Boolean(assignTarget)}
        title={`Assign Campaign · ${assignTarget?.displayName ?? ''}`}
        onClose={() => setAssignTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1.5" htmlFor="assign-camp">
              Select Target Campaign
            </label>
            <select
              id="assign-camp"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              loading={busyId === assignTarget?.id}
              onClick={() =>
                assignTarget &&
                selectedCampaignId &&
                runAction(assignTarget, 'assign_campaign', selectedCampaignId)
              }
            >
              Confirm Assignment
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

/* ==========================================================================
   2. APPLICATIONS QUEUE (/admin/applications)
   ========================================================================== */

export function AdminApplicationsView({
  applications,
  canWrite,
  actorRole,
  onRefresh,
}: {
  applications: ContributorApplication[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDecision = async (app: ContributorApplication, decision: 'approve' | 'reject') => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to decide applications.', 'error');
      return;
    }
    setBusyId(app.id);
    try {
      await api.adminDecideApplication(app.id, decision, actorRole);
      pushToast(
        decision === 'approve'
          ? `Approved ${app.fullName} and added to active contributors`
          : `Rejected application from ${app.fullName}`,
        'success'
      );
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to process application', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Contributor Applications Queue ({applications.length})
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Review field scout applications from Ho Chi Minh City shoppers and streetwear archivists.
        </p>
      </div>

      {applications.length === 0 ? (
        <EmptyState
          title="No pending applications"
          description="All submitted contributor applications have been triaged. New submissions from /contributors will appear here."
        />
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <article key={app.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                <span className="font-mono text-[#111111]">{app.id}</span>
                <span>
                  {app.fashionFocus} · Districts: {app.districts.join(', ')}
                </span>
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-[#111111]">
                  {app.fullName}
                </h3>
                <p className="text-xs text-[#575752]">
                  {app.email}
                  {app.portfolioOrInstagram ? ` · ${app.portfolioOrInstagram}` : ''}
                </p>
                <p className="mt-2 text-sm text-[#111111] leading-relaxed">{app.motivation}</p>
              </div>
              <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={!canWrite}
                  loading={busyId === app.id}
                  onClick={() => handleDecision(app, 'approve')}
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={!canWrite}
                  loading={busyId === app.id}
                  onClick={() => handleDecision(app, 'reject')}
                >
                  Reject
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==========================================================================
   3. INVITATIONS MANAGEMENT (/admin/invitations)
   Buttons: Create invitation, Copy link, Set expiry, Set usage limit, Revoke
   ========================================================================== */

export function AdminInvitationsView({
  invitations,
  campaigns,
  canWrite,
  actorRole,
  actorName,
  onRefresh,
}: {
  invitations: ContributorInvitation[];
  campaigns: Campaign[];
  canWrite: boolean;
  actorRole: string;
  actorName: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<AdminInvitationCreateInput>({
    token: `SAIGON-INV-${Math.floor(100 + Math.random() * 899)}`,
    districtFocus: 'District 1 & District 3',
    campaignTitle: campaigns[0]?.title ?? 'Saigon Hidden Vintage Map',
    expiresAt: '2026-12-31',
    maxUses: 10,
    note: '',
  });

  const [expiryTarget, setExpiryTarget] = useState<ContributorInvitation | null>(null);
  const [nextExpiry, setNextExpiry] = useState('');

  const [limitTarget, setLimitTarget] = useState<ContributorInvitation | null>(null);
  const [nextLimit, setNextLimit] = useState(10);

  const [revokeTarget, setRevokeTarget] = useState<ContributorInvitation | null>(null);
  const [busyToken, setBusyToken] = useState<string | null>(null);

  const handleCopyLink = async (token: string) => {
    const url = `${window.location.origin}/contributors/invite/${encodeURIComponent(token)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      pushToast(`Copied invite link for ${token}`, 'success');
    } catch {
      pushToast(`Invite path: /contributors/invite/${token}`, 'neutral');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to create invitations.', 'error');
      return;
    }
    const parsed = adminInvitationCreateSchema.safeParse({
      ...form,
      token: form.token.trim().toUpperCase(),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFormErrors(errs);
      return;
    }
    setCreating(true);
    setFormErrors({});
    try {
      await api.adminCreateInvitation({ ...parsed.data, actorRole, actorName });
      pushToast(`Created invitation token ${parsed.data.token}`, 'success');
      setCreateOpen(false);
      setForm((prev) => ({
        ...prev,
        token: `SAIGON-INV-${Math.floor(100 + Math.random() * 899)}`,
        note: '',
      }));
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to create invitation', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateExpiry = async () => {
    if (!expiryTarget || !nextExpiry) return;
    setBusyToken(expiryTarget.token);
    try {
      await api.adminUpdateInvitation(expiryTarget.token, { expiresAt: nextExpiry, actorRole });
      pushToast(`Updated expiry for ${expiryTarget.token} to ${nextExpiry}`, 'success');
      setExpiryTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update expiry', 'error');
    } finally {
      setBusyToken(null);
    }
  };

  const handleUpdateLimit = async () => {
    if (!limitTarget || nextLimit < 1) return;
    setBusyToken(limitTarget.token);
    try {
      await api.adminUpdateInvitation(limitTarget.token, { maxUses: nextLimit, actorRole });
      pushToast(`Updated usage limit for ${limitTarget.token} to ${nextLimit}`, 'success');
      setLimitTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update usage limit', 'error');
    } finally {
      setBusyToken(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusyToken(revokeTarget.token);
    try {
      await api.adminRevokeInvitation(revokeTarget.token, actorRole);
      pushToast(`Revoked invitation ${revokeTarget.token}`, 'success');
      setRevokeTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to revoke invitation', 'error');
    } finally {
      setBusyToken(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Contributor Invitations ({invitations.length})
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            Issue expiring onboarding links, adjust usage caps, and revoke compromised tokens.
          </p>
        </div>
        <Button
          size="sm"
          data-control="ADMIN-INVITE-CREATE"
          disabled={!canWrite}
          onClick={() => {
            setFormErrors({});
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Invitation
        </Button>
      </div>

      <div className="space-y-3">
        {invitations.map((inv) => {
          const statusTone =
            inv.status === 'valid'
              ? 'text-[#166534]'
              : inv.status === 'revoked'
                ? 'text-[#991B1B]'
                : 'text-[#92400E]';

          return (
            <article key={inv.token} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#575752]">
                    <span className={`font-semibold uppercase ${statusTone}`}>
                      {inv.status.replace('_', ' ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Invited by {inv.invitedBy}</span>
                  </div>
                  <h3 className="mt-1 font-mono text-base font-semibold text-[#111111]">
                    {inv.token}
                  </h3>
                  <p className="text-xs text-[#575752] mt-0.5">
                    {inv.campaignTitle} · {inv.districtFocus}
                  </p>
                  {inv.note ? <p className="mt-1 text-xs text-[#73736C]">{inv.note}</p> : null}
                </div>

                <div className="flex items-center gap-5 font-mono tabular-nums text-xs">
                  <div>
                    <p className="text-[#575752]">Usage</p>
                    <p className="text-sm font-semibold text-[#111111]">
                      {inv.usedCount} / {inv.maxUses}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#575752]">Expires</p>
                    <p className="text-sm font-semibold text-[#111111]">{inv.expiresAt}</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  data-control="ADMIN-INVITE-COPY"
                  aria-label={`Copy link for ${inv.token}`}
                  onClick={() => handleCopyLink(inv.token)}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Link
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  data-control="ADMIN-INVITE-EXPIRY"
                  aria-label={`Set expiry for ${inv.token}`}
                  disabled={!canWrite || inv.status === 'revoked'}
                  onClick={() => {
                    setExpiryTarget(inv);
                    setNextExpiry(inv.expiresAt);
                  }}
                >
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Set Expiry
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  data-control="ADMIN-INVITE-LIMIT"
                  aria-label={`Set usage limit for ${inv.token}`}
                  disabled={!canWrite || inv.status === 'revoked'}
                  onClick={() => {
                    setLimitTarget(inv);
                    setNextLimit(inv.maxUses);
                  }}
                >
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  Set Usage Limit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  data-control="ADMIN-INVITE-REVOKE"
                  aria-label={`Revoke ${inv.token}`}
                  disabled={!canWrite || inv.status === 'revoked'}
                  loading={busyToken === inv.token}
                  onClick={() => setRevokeTarget(inv)}
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Revoke
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Invitation Modal */}
      <Modal
        open={createOpen}
        title="Create Contributor Invitation"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-token">
              Token Code (uppercase alphanumeric + hyphens)
            </label>
            <input
              id="inv-token"
              type="text"
              value={form.token}
              onChange={(e) => setForm((p) => ({ ...p, token: e.target.value.toUpperCase() }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
            />
            {formErrors.token ? <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.token}</p> : null}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-district">
                District Focus
              </label>
              <input
                id="inv-district"
                type="text"
                value={form.districtFocus}
                onChange={(e) => setForm((p) => ({ ...p, districtFocus: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-campaign">
                Campaign Title
              </label>
              <input
                id="inv-campaign"
                type="text"
                value={form.campaignTitle}
                onChange={(e) => setForm((p) => ({ ...p, campaignTitle: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-expires">
                Expiry Date
              </label>
              <input
                id="inv-expires"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-max">
                Max Uses
              </label>
              <input
                id="inv-max"
                type="number"
                min={1}
                max={200}
                value={form.maxUses}
                onChange={(e) => setForm((p) => ({ ...p, maxUses: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="inv-note">
              Internal Note (optional)
            </label>
            <input
              id="inv-note"
              type="text"
              value={form.note ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="e.g. Cohort for Phu Nhuan weekend thrift sprint"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={creating}>
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Issue Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Set Expiry Modal */}
      <Modal
        open={Boolean(expiryTarget)}
        title={`Set Expiry · ${expiryTarget?.token ?? ''}`}
        onClose={() => setExpiryTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="edit-expiry">
              New Expiry Date
            </label>
            <input
              id="edit-expiry"
              type="date"
              value={nextExpiry}
              onChange={(e) => setNextExpiry(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setExpiryTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              loading={busyToken === expiryTarget?.token}
              onClick={handleUpdateExpiry}
            >
              Save Expiry
            </Button>
          </div>
        </div>
      </Modal>

      {/* Set Usage Limit Modal */}
      <Modal
        open={Boolean(limitTarget)}
        title={`Set Usage Limit · ${limitTarget?.token ?? ''}`}
        onClose={() => setLimitTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="edit-limit">
              Maximum Registrations Allowed (currently used: {limitTarget?.usedCount ?? 0})
            </label>
            <input
              id="edit-limit"
              type="number"
              min={1}
              max={200}
              value={nextLimit}
              onChange={(e) => setNextLimit(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setLimitTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              loading={busyToken === limitTarget?.token}
              onClick={handleUpdateLimit}
            >
              Save Limit
            </Button>
          </div>
        </div>
      </Modal>

      {/* Revoke Confirmation Modal */}
      <Modal
        open={Boolean(revokeTarget)}
        title="Revoke Contributor Invitation"
        onClose={() => setRevokeTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#575752]">
            Revoking <strong className="font-mono text-[#111111]">{revokeTarget?.token}</strong>{' '}
            immediately blocks any new contributor registrations using this link.
          </p>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setRevokeTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busyToken === revokeTarget?.token}
              onClick={handleRevoke}
            >
              Confirm Revoke
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

/* ==========================================================================
   4. USER DIRECTORY (/admin/users)
   ========================================================================== */

export function AdminUsersView({ users }: { users: AdminUserRecord[] }) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = `${u.displayName} ${u.handle} ${u.email} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, query, roleFilter]);

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          User Directory ({users.length} Demo Accounts)
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Read-only preview of LOCALFIT Ho Chi Minh City demo accounts and RBAC role assignments.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="h-4 w-4 text-[#73736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, handle, or email…"
            aria-label="Search users"
            className="w-full min-h-[42px] pl-9 pr-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
          />
        </div>
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
        >
          <option value="all">All roles</option>
          <option value="user">Shopper</option>
          <option value="contributor">Contributor</option>
          <option value="shop_owner">Shop Owner</option>
          <option value="moderator">Moderator</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
            <tr>
              <th className="px-4 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Check-ins</th>
              <th className="px-4 py-3 font-medium text-right">Saved</th>
              <th className="px-4 py-3 font-medium text-right">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFEB]">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-[#FAF9F7]">
                <td className="px-4 py-3">
                  <p className="font-medium text-[#111111]">{u.displayName}</p>
                  <p className="text-xs text-[#575752]">
                    @{u.handle} · {u.email}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs font-mono text-[#111111]">{u.role}</td>
                <td className="px-4 py-3 text-xs">
                  <span
                    className={
                      u.status === 'active'
                        ? 'text-[#166534] font-medium'
                        : 'text-[#991B1B] font-medium'
                    }
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#111111]">
                  {u.checkinsCount}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#111111]">
                  {u.savedCount}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#575752]">
                  {u.joinedAt}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
