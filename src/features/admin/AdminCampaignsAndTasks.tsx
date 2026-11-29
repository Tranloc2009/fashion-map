import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Pause,
  Pencil,
  Play,
  Plus,
  Users,
  XCircle,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState, Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  adminCampaignFormSchema,
  computeCampaignBudgetStatus,
  type AdminCampaignFormInput,
} from '../../lib/adminEngine';
import { formatNumber } from '../../lib/formatters';
import { api } from '../../services/api';
import type { Campaign, ContributorProfile, ContributorTask } from '../../types/domain';

const BLANK_CAMPAIGN: AdminCampaignFormInput = {
  code: 'HCMC-Q1-NEW',
  title: '',
  district: 'District 1 & District 3',
  description: '',
  pointsPerApprovedTask: 50,
  rewardVndPerApprovedTask: 50000,
  budgetCapVnd: 1500000,
  targetSubmissions: 30,
  startsAt: '2026-12-01',
  endsAt: '2027-01-15',
};

function campaignToForm(c: Campaign): AdminCampaignFormInput {
  return {
    code: c.code,
    title: c.title,
    district: c.district,
    description: c.description,
    pointsPerApprovedTask: c.pointsPerApprovedTask,
    rewardVndPerApprovedTask: c.rewardVndPerApprovedTask,
    budgetCapVnd: c.budgetCapVnd,
    targetSubmissions: c.targetSubmissions,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
  };
}

/* ==========================================================================
   1. CAMPAIGN MANAGEMENT (/admin/campaigns)
   Buttons: Create, Edit, Pause, Resume, Close, Assign contributors
   Budget usage bars & explicit warnings (>=75% warning, >=90% critical, 100% exceeded)
   ========================================================================== */

export function AdminCampaignsView({
  campaigns,
  contributors,
  canWrite,
  actorRole,
  onRefresh,
}: {
  campaigns: Campaign[];
  contributors: ContributorProfile[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [form, setForm] = useState<AdminCampaignFormInput>(BLANK_CAMPAIGN);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [closeTarget, setCloseTarget] = useState<Campaign | null>(null);

  const [assignTarget, setAssignTarget] = useState<Campaign | null>(null);
  const [selectedContribIds, setSelectedContribIds] = useState<string[]>([]);
  const [assignSaving, setAssignSaving] = useState(false);

  const openCreate = () => {
    setEditingCampaign(null);
    setForm(BLANK_CAMPAIGN);
    setFormErrors({});
    setModalMode('create');
  };

  const openEdit = (camp: Campaign) => {
    setEditingCampaign(camp);
    setForm(campaignToForm(camp));
    setFormErrors({});
    setModalMode('edit');
  };

  const openAssignModal = (camp: Campaign) => {
    setAssignTarget(camp);
    const currentIds = contributors
      .filter((c) => c.assignedCampaignIds.includes(camp.id))
      .map((c) => c.id);
    setSelectedContribIds(currentIds);
  };

  const toggleContributorSelection = (id: string) => {
    setSelectedContribIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to manage campaigns.', 'error');
      return;
    }
    const parsed = adminCampaignFormSchema.safeParse({
      ...form,
      code: form.code.trim().toUpperCase(),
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
    setSaving(true);
    setFormErrors({});
    try {
      if (modalMode === 'create') {
        await api.adminCreateCampaign({ ...parsed.data, actorRole });
        pushToast(`Created campaign ${parsed.data.code}`, 'success');
      } else if (modalMode === 'edit' && editingCampaign) {
        await api.adminUpdateCampaign(editingCampaign.id, { ...parsed.data, actorRole });
        pushToast(`Updated campaign ${parsed.data.code}`, 'success');
      }
      setModalMode(null);
      setEditingCampaign(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save campaign', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (camp: Campaign, action: 'pause' | 'resume' | 'close') => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to change campaign status.', 'error');
      return;
    }
    setBusyId(camp.id);
    try {
      await api.adminSetCampaignStatus(camp.id, action, actorRole);
      pushToast(
        action === 'pause'
          ? `Paused ${camp.code}`
          : action === 'resume'
            ? `Resumed ${camp.code}`
            : `Closed ${camp.code}`,
        'success'
      );
      setCloseTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAssignments = async () => {
    if (!assignTarget || !canWrite) return;
    setAssignSaving(true);
    try {
      await api.adminAssignCampaignContributors(assignTarget.id, selectedContribIds, actorRole);
      pushToast(`Updated contributor roster for ${assignTarget.code}`, 'success');
      setAssignTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to assign contributors', 'error');
    } finally {
      setAssignSaving(false);
    }
  };

  const warningCampaignsCount = campaigns.filter(
    (c) => computeCampaignBudgetStatus(c).level !== 'healthy'
  ).length;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Campaign Operations &amp; Budget Governance
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            {campaigns.length} campaigns · {warningCampaignsCount} budget warning
            {warningCampaignsCount === 1 ? '' : 's'} active · All monetary caps are DEMO budgets.
          </p>
        </div>
        <Button
          size="sm"
          data-control="ADMIN-CAMPAIGN-CREATE"
          disabled={!canWrite}
          onClick={openCreate}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Campaign
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {campaigns.map((camp) => {
          const budget = computeCampaignBudgetStatus(camp);
          const assignedList = contributors.filter((c) => c.assignedCampaignIds.includes(camp.id));
          const barWidth = Math.min(100, budget.utilizationPct);
          const barColor =
            budget.level === 'exceeded' || budget.level === 'critical'
              ? 'bg-[#C83E2B]'
              : budget.level === 'warning'
                ? 'bg-[#D97706]'
                : 'bg-[#111111]';

          return (
            <article
              key={camp.id}
              data-testid={`campaign-card-${camp.id}`}
              className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#575752]">
                    {camp.code} ·{' '}
                    <span
                      className={
                        camp.status === 'active'
                          ? 'text-[#166534] font-semibold'
                          : camp.status === 'paused'
                            ? 'text-[#92400E] font-semibold'
                            : 'text-[#575752] font-semibold'
                      }
                    >
                      {camp.status}
                    </span>{' '}
                    · {camp.district}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#111111]">
                    {camp.title}
                  </h3>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#575752] shrink-0">
                  {camp.startsAt} → {camp.endsAt}
                </span>
              </div>

              <p className="text-sm text-[#575752] leading-relaxed">{camp.description}</p>

              {/* Budget Usage Bar & Warnings */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#575752]">DEMO Budget Usage</span>
                  <span className="font-mono tabular-nums font-medium text-[#111111]">
                    {formatNumber(camp.committedVnd)} / {formatNumber(camp.budgetCapVnd)} VND (
                    {budget.utilizationPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EFEFEB] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-[#575752] font-mono tabular-nums">
                  <span>
                    Submissions: {camp.approvedSubmissions} / {camp.targetSubmissions}
                  </span>
                  <span>
                    Rate: +{camp.pointsPerApprovedTask} pts ·{' '}
                    {formatNumber(camp.rewardVndPerApprovedTask)} VND (DEMO)
                  </span>
                </div>

                {budget.warningMessage ? (
                  <div
                    role="status"
                    data-testid={`budget-warning-${camp.id}`}
                    className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
                      budget.level === 'exceeded' || budget.level === 'critical'
                        ? 'border-[#F5C6C0] bg-[#FEF6F5] text-[#991B1B]'
                        : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{budget.warningMessage}</span>
                  </div>
                ) : null}
              </div>

              <p className="text-xs text-[#575752]">
                Assigned contributors ({assignedList.length}):{' '}
                <span className="text-[#111111]">
                  {assignedList.length > 0
                    ? assignedList.map((c) => c.displayName).join(', ')
                    : 'None assigned yet'}
                </span>
              </p>

              <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="px-3"
                  data-control="ADMIN-CAMPAIGN-EDIT"
                  aria-label={`Edit ${camp.code}`}
                  disabled={!canWrite}
                  onClick={() => openEdit(camp)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="px-3"
                  data-control="ADMIN-CAMPAIGN-ASSIGN"
                  aria-label={`Assign contributors to ${camp.code}`}
                  disabled={!canWrite}
                  onClick={() => openAssignModal(camp)}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Assign
                </Button>

                {camp.status === 'active' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="px-3"
                    data-control="ADMIN-CAMPAIGN-PAUSE"
                    aria-label={`Pause ${camp.code}`}
                    disabled={!canWrite}
                    loading={busyId === camp.id}
                    onClick={() => handleStatusAction(camp, 'pause')}
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </Button>
                )}

                {(camp.status === 'paused' || camp.status === 'draft') && (
                  <Button
                    size="sm"
                    className="px-3"
                    data-control="ADMIN-CAMPAIGN-RESUME"
                    aria-label={`Resume ${camp.code}`}
                    disabled={!canWrite}
                    loading={busyId === camp.id}
                    onClick={() => handleStatusAction(camp, 'resume')}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Resume
                  </Button>
                )}

                {camp.status !== 'completed' && (
                  <Button
                    size="sm"
                    variant="danger"
                    className="px-3"
                    data-control="ADMIN-CAMPAIGN-CLOSE"
                    aria-label={`Close ${camp.code}`}
                    disabled={!canWrite}
                    loading={busyId === camp.id}
                    onClick={() => setCloseTarget(camp)}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Close
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Create / Edit Campaign Modal */}
      <Modal
        open={modalMode !== null}
        title={modalMode === 'edit' ? `Edit Campaign · ${editingCampaign?.code ?? ''}` : 'Create Campaign'}
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={handleSaveCampaign} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-code">
                Campaign Code
              </label>
              <input
                id="camp-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
              {formErrors.code ? <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.code}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-district">
                Target District(s)
              </label>
              <input
                id="camp-district"
                type="text"
                value={form.district}
                onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              />
              {formErrors.district ? (
                <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.district}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-title">
              Campaign Title
            </label>
            <input
              id="camp-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="District 3 Archive Verification Drive"
            />
            {formErrors.title ? <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.title}</p> : null}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-desc">
              Scope &amp; Evidence Requirements
            </label>
            <textarea
              id="camp-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full p-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
            />
            {formErrors.description ? (
              <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.description}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-pts">
                Points / Approved Task
              </label>
              <input
                id="camp-pts"
                type="number"
                value={form.pointsPerApprovedTask}
                onChange={(e) =>
                  setForm((p) => ({ ...p, pointsPerApprovedTask: Number(e.target.value) }))
                }
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-vnd">
                Reward VND / Task (DEMO)
              </label>
              <input
                id="camp-vnd"
                type="number"
                step="5000"
                value={form.rewardVndPerApprovedTask}
                onChange={(e) =>
                  setForm((p) => ({ ...p, rewardVndPerApprovedTask: Number(e.target.value) }))
                }
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-cap">
                Budget Cap (VND · DEMO)
              </label>
              <input
                id="camp-cap"
                type="number"
                step="50000"
                value={form.budgetCapVnd}
                onChange={(e) => setForm((p) => ({ ...p, budgetCapVnd: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
              {formErrors.budgetCapVnd ? (
                <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.budgetCapVnd}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-target">
                Target Submissions
              </label>
              <input
                id="camp-target"
                type="number"
                value={form.targetSubmissions}
                onChange={(e) =>
                  setForm((p) => ({ ...p, targetSubmissions: Number(e.target.value) }))
                }
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-start">
                Start Date
              </label>
              <input
                id="camp-start"
                type="date"
                value={form.startsAt}
                onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="camp-end">
                End Date
              </label>
              <input
                id="camp-end"
                type="date"
                value={form.endsAt}
                onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
              />
              {formErrors.endsAt ? (
                <p className="mt-1 text-xs text-[#C83E2B]">{formErrors.endsAt}</p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setModalMode(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {modalMode === 'edit' ? 'Save Campaign' : 'Create Campaign'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Contributors Modal */}
      <Modal
        open={Boolean(assignTarget)}
        title={`Assign Contributors · ${assignTarget?.code ?? ''}`}
        onClose={() => setAssignTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-xs text-[#575752]">
            Select verified field scouts to participate in{' '}
            <strong className="text-[#111111]">{assignTarget?.title}</strong>.
          </p>
          <div className="divide-y divide-[#EFEFEB] border border-[#E3E3DD] rounded-lg">
            {contributors.map((c) => {
              const checked = selectedContribIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm cursor-pointer hover:bg-[#FAF9F7]"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleContributorSelection(c.id)}
                      className="h-4 w-4 accent-[#111111]"
                    />
                    <div>
                      <p className="font-medium text-[#111111]">{c.displayName}</p>
                      <p className="text-xs text-[#575752]">
                        {c.districts.join(', ')} · {c.standing}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#575752]">{c.accuracyRatePct}%</span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button size="sm" loading={assignSaving} onClick={handleSaveAssignments}>
              Save Assignments ({selectedContribIds.length})
            </Button>
          </div>
        </div>
      </Modal>

      {/* Close Campaign Confirmation */}
      <Modal
        open={Boolean(closeTarget)}
        title="Close Campaign"
        onClose={() => setCloseTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#575752]">
            Closing <strong className="text-[#111111]">{closeTarget?.title}</strong> (
            <span className="font-mono text-xs">{closeTarget?.code}</span>) stops new task claims
            and freezes remaining DEMO budget.
          </p>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setCloseTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busyId === closeTarget?.id}
              onClick={() => closeTarget && handleStatusAction(closeTarget, 'close')}
            >
              Confirm Close
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

/* ==========================================================================
   2. TASK OPERATIONS (/admin/tasks)
   ========================================================================== */

export function AdminTasksView({
  tasks,
  campaigns,
  canWrite,
  actorRole,
  onRefresh,
}: {
  tasks: ContributorTask[];
  campaigns: Campaign[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [taskForm, setTaskForm] = useState({
    campaignId: campaigns[0]?.id ?? 'camp-01',
    title: '',
    assignedArea: 'District 1 — Ton That Thiep',
    description: '',
    taskType: 'verify_hours' as ContributorTask['taskType'],
    dueDate: '2026-12-20',
  });

  const filtered = useMemo(
    () =>
      campaignFilter === 'all'
        ? tasks
        : tasks.filter((t) => t.campaignId === campaignFilter),
    [tasks, campaignFilter]
  );

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to create tasks.', 'error');
      return;
    }
    if (taskForm.title.trim().length < 5 || taskForm.description.trim().length < 10) {
      pushToast('Enter a task title (5+ chars) and description (10+ chars).', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.adminCreateTask({ ...taskForm, actorRole });
      pushToast(`Created contributor task "${taskForm.title.trim()}"`, 'success');
      setCreateOpen(false);
      setTaskForm((prev) => ({ ...prev, title: '', description: '' }));
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to create task', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Field Task Allocation ({tasks.length})
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            Create and monitor district verification tasks assigned to Ho Chi Minh City contributors.
          </p>
        </div>
        <Button size="sm" disabled={!canWrite} onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Task
        </Button>
      </div>

      <div>
        <select
          aria-label="Filter tasks by campaign"
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
          className="min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
        >
          <option value="all">All campaigns ({tasks.length})</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks in this campaign"
          description="Create a new verification or scouting task to assign fieldwork."
          actionLabel="Create Task"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[700px]">
            <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
              <tr>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Area &amp; Type</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Reward (DEMO)</th>
                <th className="px-4 py-3 font-medium text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEB]">
              {filtered.map((task) => (
                <tr key={task.id} className="hover:bg-[#FAF9F7]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#111111]">{task.title}</p>
                    <p className="text-xs text-[#575752]">{task.campaignTitle}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#575752]">
                    <p className="text-[#111111]">{task.assignedArea}</p>
                    <p className="font-mono mt-0.5">{task.taskType}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium capitalize text-[#111111]">
                    {task.status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#111111]">
                    +{task.pointsReward} pts · {formatNumber(task.monetaryRewardVnd)} VND
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#575752]">
                    {task.dueDate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Create Contributor Field Task" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-camp">
              Campaign
            </label>
            <select
              id="task-camp"
              value={taskForm.campaignId}
              onChange={(e) => setTaskForm((p) => ({ ...p, campaignId: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-title">
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              value={taskForm.title}
              onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="Verify weekend opening hours on Nguyen Trai"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-area">
                Assigned Area
              </label>
              <input
                id="task-area"
                type="text"
                value={taskForm.assignedArea}
                onChange={(e) => setTaskForm((p) => ({ ...p, assignedArea: e.target.value }))}
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-type">
                Task Type
              </label>
              <select
                id="task-type"
                value={taskForm.taskType}
                onChange={(e) =>
                  setTaskForm((p) => ({
                    ...p,
                    taskType: e.target.value as ContributorTask['taskType'],
                  }))
                }
                className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111]"
              >
                <option value="new_shop">New Shop</option>
                <option value="verify_hours">Verify Hours</option>
                <option value="price_audit">Price Audit</option>
                <option value="photo_update">Photo Update</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-due">
              Deadline
            </label>
            <input
              id="task-due"
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))}
              className="w-full min-h-[42px] px-3 rounded-md border border-[#D8D8D1] font-mono text-sm text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111111] mb-1" htmlFor="task-desc">
              Field Instructions
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={taskForm.description}
              onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full p-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              placeholder="Detail required exterior photos, price tag checks, and staircase cues."
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              Publish Task
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
