import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState, FilterButtonGroup, Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  ALL_DATA_QUALITY_CATEGORIES,
  adminFinancialActionSchema,
  computeRewardQueueSummary,
  getDataQualityCategoryMeta,
  type AdminFinancialActionInput,
} from '../../lib/adminEngine';
import { formatNumber } from '../../lib/formatters';
import { api } from '../../services/api';
import type {
  DataQualityCategory,
  DataQualityIssue,
  DemoPayoutBatch,
  FinancialAuditEntry,
  PointsLedgerEntry,
  RewardLedgerEntry,
} from '../../types/domain';

type RewardActionType = Exclude<AdminFinancialActionInput['action'], 'simulate_payout'>;

const ACTION_LABELS: Record<AdminFinancialActionInput['action'], string> = {
  approve: 'Approve Reward (DEMO)',
  mark_payable: 'Mark Payable (DEMO)',
  reject: 'Reject Reward Entry',
  open_dispute: 'Flag Dispute',
  resolve_dispute_approve: 'Resolve Dispute → Payable (DEMO)',
  resolve_dispute_reject: 'Resolve Dispute → Reject',
  simulate_payout: 'Simulate Manual Payout Batch (DEMO)',
};

/* ==========================================================================
   SHARED FINANCIAL CONFIRMATION MODAL (Confirmation Checkbox + Written Audit Reason)
   ========================================================================== */

function FinancialConfirmationModal({
  open,
  title,
  summary,
  actionType,
  loading,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  summary: string;
  actionType: AdminFinancialActionInput['action'];
  loading: boolean;
  onClose: () => void;
  onConfirm: (payload: AdminFinancialActionInput) => Promise<void>;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    setConfirmed(false);
    setReason('');
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = adminFinancialActionSchema.safeParse({
      action: actionType,
      confirmed,
      reason,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Confirmation and audit reason are required.');
      return;
    }
    setErrorMsg(null);
    await onConfirm(parsed.data);
    setConfirmed(false);
    setReason('');
  };

  return (
    <Modal open={open} title={title} onClose={handleClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] leading-relaxed">
          <strong>DEMO Financial Safeguard:</strong> No real funds or bank transfers are executed
          during the UI phase. Every ledger change is logged with your confirmation and written
          audit reason.
        </div>

        <p className="text-sm text-[#111111] leading-relaxed">{summary}</p>

        <div>
          <label
            className="block text-xs font-medium text-[#111111] mb-1.5"
            htmlFor="financial-audit-reason"
          >
            Written Audit Reason (required, min 10 characters)
          </label>
          <textarea
            id="financial-audit-reason"
            data-testid="financial-audit-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain verification evidence, dispute resolution basis, or manual DEMO batch reference…"
            className="w-full p-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            data-testid="financial-confirm-checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#111111] shrink-0"
          />
          <span>
            I explicitly confirm this <strong>DEMO</strong> financial ledger action and understand
            that no real payment is sent.
          </span>
        </label>

        {errorMsg ? (
          <p role="alert" data-testid="financial-confirm-error" className="text-xs text-[#C83E2B] font-medium">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
          <Button variant="secondary" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            variant={actionType.includes('reject') ? 'danger' : 'primary'}
            loading={loading}
            data-testid="financial-confirm-submit"
          >
            {ACTION_LABELS[actionType]}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ==========================================================================
   1. REWARD MANAGEMENT (/admin/rewards)
   Separate Points Ledger, Monetary Ledger (DEMO), Approval Queue, Dispute Management
   ========================================================================== */

export function AdminRewardsView({
  pointsLedger,
  rewardLedger,
  financialAuditLog,
  canWrite,
  actorRole,
  actorName,
  onRefresh,
}: {
  pointsLedger: PointsLedgerEntry[];
  rewardLedger: RewardLedgerEntry[];
  financialAuditLog: FinancialAuditEntry[];
  canWrite: boolean;
  actorRole: string;
  actorName: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<'approval' | 'disputes' | 'monetary' | 'points'>(
    'approval'
  );
  const [pendingModal, setPendingModal] = useState<{
    entry: RewardLedgerEntry;
    action: RewardActionType;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const summary = useMemo(() => computeRewardQueueSummary(rewardLedger), [rewardLedger]);
  const totalPoints = useMemo(
    () => pointsLedger.reduce((acc, p) => acc + p.deltaPoints, 0),
    [pointsLedger]
  );

  const executeFinancialAction = async (payload: AdminFinancialActionInput) => {
    if (!pendingModal) return;
    setBusy(true);
    try {
      await api.adminRewardAction(pendingModal.entry.id, {
        ...payload,
        actorRole,
        actorName,
      });
      pushToast(`Recorded DEMO financial action (${payload.action})`, 'success');
      setPendingModal(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Financial action rejected', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Reward Governance &amp; Dual Ledger
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            Strict separation between non-monetary Points and Monetary Rewards (DEMO). Every
            financial change requires explicit confirmation and a written audit reason.
          </p>
        </div>
        <Link
          to="/admin/payouts"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md border border-[#111111] bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] whitespace-nowrap"
        >
          Manual Payout Simulation (DEMO)
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4">
          <p className="text-xs text-[#575752]">Points Issued (Non-Monetary)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            +{formatNumber(totalPoints)} pts
          </p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4">
          <p className="text-xs text-[#575752]">Approval Queue (DEMO)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {summary.approvalQueue.length}
          </p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4">
          <p className="text-xs text-[#575752]">Open Disputes (DEMO)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#C83E2B]">
            {summary.disputes.length}
          </p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4">
          <p className="text-xs text-[#575752]">Payable / Paid (DEMO)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {summary.payableQueue.length} / {summary.paidCount}
          </p>
        </div>
      </div>

      <FilterButtonGroup
        label="Reward ledger views"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'approval', label: `Approval Queue (${summary.approvalQueue.length})` },
          { value: 'disputes', label: `Dispute Management (${summary.disputes.length})` },
          { value: 'monetary', label: `Monetary Ledger DEMO (${rewardLedger.length})` },
          { value: 'points', label: `Points Ledger (${pointsLedger.length})` },
        ]}
      />

      {/* Tab 1: Approval Queue */}
      {activeTab === 'approval' && (
        <div className="space-y-3">
          {summary.approvalQueue.length === 0 ? (
            <EmptyState
              title="Approval queue is clear"
              description="All pending and approved DEMO reward entries have been processed."
            />
          ) : (
            summary.approvalQueue.map((entry) => (
              <article
                key={entry.id}
                data-testid={`reward-entry-${entry.id}`}
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#575752]">
                    <span className="font-mono text-[#111111] font-semibold">{entry.id}</span> ·{' '}
                    {entry.campaignCode ?? entry.campaignId} · Status:{' '}
                    <strong className="capitalize text-[#111111]">{entry.status}</strong> ·{' '}
                    {entry.createdAt}
                  </p>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#111111]">
                    {formatNumber(entry.amountVnd)} VND · DEMO
                  </p>
                  <p className="text-xs text-[#575752]">{entry.note}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {entry.status === 'pending' && (
                    <Button
                      size="sm"
                      disabled={!canWrite}
                      onClick={() => setPendingModal({ entry, action: 'approve' })}
                    >
                      Approve (DEMO)
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={entry.status === 'approved' ? 'primary' : 'secondary'}
                    disabled={!canWrite}
                    onClick={() => setPendingModal({ entry, action: 'mark_payable' })}
                  >
                    Mark Payable (DEMO)
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canWrite}
                    onClick={() => setPendingModal({ entry, action: 'open_dispute' })}
                  >
                    Flag Dispute
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={!canWrite}
                    onClick={() => setPendingModal({ entry, action: 'reject' })}
                  >
                    Reject
                  </Button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Dispute Management */}
      {activeTab === 'disputes' && (
        <div className="space-y-3">
          {summary.disputes.length === 0 ? (
            <EmptyState
              title="No active disputes"
              description="Flagged reward entries requiring secondary evidence review will appear here."
            />
          ) : (
            summary.disputes.map((entry) => (
              <article
                key={entry.id}
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#C83E2B] font-medium">
                    Disputed · {entry.id} · {entry.campaignCode ?? entry.campaignId}
                  </p>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#111111]">
                    {formatNumber(entry.amountVnd)} VND · DEMO
                  </p>
                  <p className="text-sm text-[#575752]">{entry.note}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    size="sm"
                    disabled={!canWrite}
                    onClick={() => setPendingModal({ entry, action: 'resolve_dispute_approve' })}
                  >
                    Resolve → Payable (DEMO)
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={!canWrite}
                    onClick={() => setPendingModal({ entry, action: 'resolve_dispute_reject' })}
                  >
                    Uphold Rejection
                  </Button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Full Monetary Ledger (DEMO) */}
      {activeTab === 'monetary' && (
        <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[680px]">
            <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
              <tr>
                <th className="px-4 py-3 font-medium">Entry</th>
                <th className="px-4 py-3 font-medium">Campaign</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Note</th>
                <th className="px-4 py-3 font-medium text-right">Amount (DEMO)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEB]">
              {rewardLedger.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAF9F7]">
                  <td className="px-4 py-3 font-mono text-xs text-[#111111]">{r.id}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#575752]">
                    {r.campaignCode ?? r.campaignId}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium capitalize text-[#111111]">
                    {r.status}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#575752]">{r.note}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-[#111111]">
                    {formatNumber(r.amountVnd)} VND · DEMO
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Separate Non-Monetary Points Ledger */}
      {activeTab === 'points' && (
        <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#EFEFEB] text-xs text-[#575752]">
            Points are non-monetary reputation credits and are never merged with VND campaign rewards.
          </div>
          <table className="w-full text-left text-sm min-w-[620px]">
            <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
              <tr>
                <th className="px-4 py-3 font-medium">Entry</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium text-right">Points</th>
                <th className="px-4 py-3 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEB]">
              {pointsLedger.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF9F7]">
                  <td className="px-4 py-3 font-mono text-xs text-[#111111]">{p.id}</td>
                  <td className="px-4 py-3 text-xs text-[#111111]">{p.reason}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#575752]">{p.referenceType}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-[#166534]">
                    +{p.deltaPoints} pts
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#575752]">
                    {p.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Financial Audit Log */}
      <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#111111]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#111111]">
            Financial Audit Trail (DEMO)
          </h3>
        </div>
        <div className="divide-y divide-[#EFEFEB]">
          {financialAuditLog.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <p className="text-[#111111] font-medium">
                  <span className="font-mono">{log.action}</span> · Target{' '}
                  <span className="font-mono">{log.targetId}</span> · By {log.actorName}
                </p>
                <p className="text-[#575752] mt-0.5">{log.reason}</p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <p className="text-[#111111] font-medium">
                  {formatNumber(log.amountVnd)} VND · DEMO
                </p>
                <p className="text-[#73736C]">{log.createdAt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {pendingModal ? (
        <FinancialConfirmationModal
          open
          title={ACTION_LABELS[pendingModal.action]}
          summary={`Apply "${ACTION_LABELS[pendingModal.action]}" to entry ${pendingModal.entry.id} (${formatNumber(pendingModal.entry.amountVnd)} VND · DEMO) for ${pendingModal.entry.campaignCode ?? pendingModal.entry.campaignId}.`}
          actionType={pendingModal.action}
          loading={busy}
          onClose={() => setPendingModal(null)}
          onConfirm={executeFinancialAction}
        />
      ) : null}
    </section>
  );
}

/* ==========================================================================
   2. MANUAL PAYOUT SIMULATION (/admin/payouts) — DEMO ONLY
   ========================================================================== */

export function AdminPayoutsView({
  rewardLedger,
  payoutBatches,
  canWrite,
  actorRole,
  actorName,
  onRefresh,
}: {
  rewardLedger: RewardLedgerEntry[];
  payoutBatches: DemoPayoutBatch[];
  canWrite: boolean;
  actorRole: string;
  actorName: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const payableEntries = useMemo(
    () => rewardLedger.filter((r) => r.status === 'payable'),
    [rewardLedger]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    payableEntries.map((e) => e.id)
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const effectiveSelectedIds = useMemo(
    () => selectedIds.filter((id) => payableEntries.some((e) => e.id === id)),
    [selectedIds, payableEntries]
  );

  const selectedTotalVnd = useMemo(
    () =>
      payableEntries
        .filter((e) => effectiveSelectedIds.includes(e.id))
        .reduce((acc, e) => acc + e.amountVnd, 0),
    [payableEntries, effectiveSelectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSimulateBatch = async (payload: AdminFinancialActionInput) => {
    if (effectiveSelectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await api.adminSimulatePayoutBatch({
        entryIds: effectiveSelectedIds,
        confirmed: payload.confirmed,
        reason: payload.reason,
        actorRole,
        actorName,
      });
      pushToast(
        `Simulated DEMO payout batch ${res.batch.referenceCode} (${formatNumber(res.batch.totalAmountVnd)} VND · DEMO)`,
        'success'
      );
      setConfirmOpen(false);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to simulate payout batch', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Manual Payout Simulation (DEMO)
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Simulate bank transfer settlement batches for payable entries. No real payments or external
          banking APIs are connected during the UI prototype phase.
        </p>
      </div>

      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E] leading-relaxed">
        <strong>Prototype Payment Guardrail:</strong> All balances and settlement runs below are
        strictly labeled <strong>DEMO</strong>. Executing a manual payout simulation marks selected{' '}
        <span className="font-mono">payable</span> entries as <span className="font-mono">paid (DEMO)</span>{' '}
        after administrator confirmation and written audit reasoning.
      </div>

      {/* Payable Queue */}
      <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#111111]">
              Payable Entries Ready for Simulation ({payableEntries.length})
            </h3>
            <p className="text-xs text-[#575752]">
              Selected total:{' '}
              <span className="font-mono tabular-nums font-semibold text-[#111111]">
                {formatNumber(selectedTotalVnd)} VND · DEMO
              </span>
            </p>
          </div>
          <Button
            size="sm"
            data-control="ADMIN-PAYOUT-SIMULATE"
            disabled={!canWrite || effectiveSelectedIds.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Simulate Manual Payout (DEMO)
          </Button>
        </div>

        {payableEntries.length === 0 ? (
          <div className="border-t border-[#EFEFEB] pt-8 pb-4 text-center">
            <h4 className="font-display text-base font-semibold text-[#111111]">
              No payable entries waiting
            </h4>
            <p className="mt-1.5 max-w-md mx-auto text-sm text-[#575752]">
              Approve entries in the Reward Management Approval Queue and mark them Payable to
              include them in a DEMO settlement run.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFEFEB] border border-[#E3E3DD] rounded-lg">
            {payableEntries.map((entry) => {
              const checked = effectiveSelectedIds.includes(entry.id);
              return (
                <label
                  key={entry.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm cursor-pointer hover:bg-[#FAF9F7]"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(entry.id)}
                      className="mt-1 h-4 w-4 accent-[#111111]"
                    />
                    <div>
                      <p className="font-medium text-[#111111]">
                        <span className="font-mono text-xs">{entry.id}</span> ·{' '}
                        {entry.campaignCode ?? entry.campaignId}
                      </p>
                      <p className="text-xs text-[#575752]">{entry.note}</p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#111111] whitespace-nowrap">
                    {formatNumber(entry.amountVnd)} VND · DEMO
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Historical DEMO Batches */}
      <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-[#111111]">
          Simulated Payout Batches ({payoutBatches.length})
        </h3>
        <div className="divide-y divide-[#EFEFEB]">
          {payoutBatches.map((batch) => (
            <div
              key={batch.id}
              data-testid={`payout-batch-${batch.referenceCode}`}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-mono font-semibold text-[#111111]">
                  {batch.referenceCode} · SIMULATED PAID (DEMO)
                </p>
                <p className="text-[#575752] mt-0.5">{batch.reason}</p>
                <p className="text-[#73736C] mt-0.5">
                  Executed by {batch.executedBy} · {batch.entryIds.length} entries
                </p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <p className="text-sm font-semibold text-[#111111]">
                  {formatNumber(batch.totalAmountVnd)} VND · DEMO
                </p>
                <p className="text-[#73736C]">{batch.createdAt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <FinancialConfirmationModal
        open={confirmOpen}
        title="Confirm Manual Payout Simulation (DEMO)"
        summary={`Simulate manual settlement for ${effectiveSelectedIds.length} payable entry(ies) totaling ${formatNumber(selectedTotalVnd)} VND (DEMO). Entries will transition to Paid (DEMO).`}
        actionType="simulate_payout"
        loading={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleSimulateBatch}
      />
    </section>
  );
}

/* ==========================================================================
   3. DATA QUALITY MONITOR (/admin/data-quality)
   All 6 required categories: Duplicate shops, Missing information, Stale hours,
   Stale prices, Invalid coordinates, Missing photos.
   Every single issue links to relevant detail pages (/shop/:slug & /admin/shops?edit=:slug).
   ========================================================================== */

export function AdminDataQualityView({ issues }: { issues: DataQualityIssue[] }) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | DataQualityCategory>('all');

  const countByCategory = useMemo(() => {
    const map = new Map<DataQualityCategory, number>();
    for (const cat of ALL_DATA_QUALITY_CATEGORIES) map.set(cat, 0);
    for (const item of issues) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [issues]);

  const filtered = useMemo(
    () =>
      categoryFilter === 'all'
        ? issues
        : issues.filter((i) => i.category === categoryFilter),
    [issues, categoryFilter]
  );

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Data Quality Monitor ({issues.length} Findings)
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Audits all six Ho Chi Minh City directory integrity checks. Every issue links directly to
          both the public storefront profile and the Admin Shop Editor.
        </p>
      </div>

      {/* 6-Category Diagnostic Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        {ALL_DATA_QUALITY_CATEGORIES.map((cat) => {
          const meta = getDataQualityCategoryMeta(cat);
          const count = countByCategory.get(cat) ?? 0;
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              data-testid={`dq-category-${cat}`}
              onClick={() => setCategoryFilter(active ? 'all' : cat)}
              aria-pressed={active}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                active
                  ? 'border-[#111111] bg-[#FAF9F7]'
                  : 'border-[#E3E3DD] bg-white hover:border-[#BDBDB5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-[#111111]">
                  {meta.label}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#C83E2B]">
                  {count}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#575752] leading-relaxed">{meta.description}</p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 text-xs text-[#575752]">
        <span>
          {categoryFilter === 'all'
            ? `Showing all ${filtered.length} findings across 6 integrity categories`
            : `Filtered by ${getDataQualityCategoryMeta(categoryFilter).label} (${filtered.length})`}
        </span>
        {categoryFilter !== 'all' ? (
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className="font-medium text-[#111111] underline hover:text-[#C83E2B] cursor-pointer"
          >
            Show all 6 categories
          </button>
        ) : null}
      </div>

      <div className="space-y-3">
        {filtered.map((dq) => {
          const meta = getDataQualityCategoryMeta(dq.category);
          const sevColor =
            dq.severity === 'high'
              ? 'text-[#C83E2B]'
              : dq.severity === 'medium'
                ? 'text-[#92400E]'
                : 'text-[#575752]';

          return (
            <article
              key={dq.id}
              data-testid={`dq-issue-${dq.id}`}
              className="bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xs text-[#575752] flex flex-wrap items-center gap-1.5">
                  <AlertTriangle className={`h-3.5 w-3.5 ${sevColor}`} aria-hidden="true" />
                  <strong className={`uppercase ${sevColor}`}>{dq.severity}</strong>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#111111]">{meta.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Checked {dq.lastChecked}</span>
                </p>
                <Link
                  to={dq.detailHref}
                  className="block font-display text-base font-semibold text-[#111111] hover:text-[#C83E2B]"
                >
                  {dq.shopName}
                </Link>
                <p className="text-sm text-[#575752] leading-relaxed">{dq.issue}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={dq.detailHref}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] whitespace-nowrap"
                >
                  View Storefront
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to={dq.adminEditHref}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md border border-[#111111] bg-[#111111] text-xs font-medium text-[#F7F7F5] hover:bg-[#2A2A27] whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Fix in Shop Manager
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
