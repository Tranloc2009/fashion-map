import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  MessageSquarePlus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState, FilterButtonGroup, Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { formatVndRange } from '../../lib/mapEngine';
import { canReviewSubmission } from '../../lib/validators';
import { api } from '../../services/api';
import type {
  Checkin,
  ModerationReport,
  Review,
  ShopSubmission,
  SubmissionStatus,
  UserRoleName,
} from '../../types/domain';

/* ==========================================================================
   1. SUBMISSION REVIEW (/admin/submissions)
   Buttons: Approve, Reject, Request changes, View evidence, Add reviewer note
   CRITICAL: Never allow self-approval (reviewerId !== submittedBy)
   ========================================================================== */

export function AdminSubmissionsView({
  submissions,
  reviewerId,
  reviewerRole,
  onRefresh,
}: {
  submissions: ShopSubmission[];
  reviewerId: string;
  reviewerRole: UserRoleName;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'all' | SubmissionStatus>('all');
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [evidenceSub, setEvidenceSub] = useState<ShopSubmission | null>(null);
  const [noteTarget, setNoteTarget] = useState<ShopSubmission | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<ShopSubmission | null>(null);

  const filtered = useMemo(
    () =>
      statusFilter === 'all'
        ? submissions
        : submissions.filter((s) => s.status === statusFilter),
    [submissions, statusFilter]
  );

  const handleDecision = async (
    sub: ShopSubmission,
    decision: 'approved' | 'rejected' | 'needs_changes',
    explicitNote?: string
  ) => {
    const policy = canReviewSubmission({
      reviewerId,
      reviewerRole,
      submittedBy: sub.submittedBy,
    });
    if (!policy.allowed) {
      pushToast(policy.reason ?? 'Self-approval is strictly prohibited.', 'error');
      return;
    }

    setBusySubId(sub.id);
    try {
      const reviewNote =
        (explicitNote ?? noteDrafts[sub.id] ?? sub.reviewNote ?? '').trim() ||
        `Reviewed in Admin Control Center (${decision.replace('_', ' ')}).`;

      await api.reviewSubmission(sub.id, {
        decision,
        reviewNote,
        reviewerId,
        reviewerRole,
      });
      pushToast(`Submission ${sub.id} marked ${decision.replace('_', ' ')}`, 'success');
      setRejectTarget(null);
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Review blocked by policy', 'error');
    } finally {
      setBusySubId(null);
    }
  };

  const handleSaveNoteOnly = () => {
    if (!noteTarget) return;
    const text = (noteDrafts[noteTarget.id] ?? '').trim();
    if (text.length < 4) {
      pushToast('Enter at least 4 characters for the reviewer note.', 'error');
      return;
    }
    pushToast(`Saved reviewer note draft for ${noteTarget.shopName}`, 'success');
    setNoteTarget(null);
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Submission Review Queue ({submissions.length})
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Enforces strict anti-self-approval (<span className="font-mono">reviewer_id ≠ submitted_by</span>) across both UI and Express moderation endpoints.
        </p>
      </div>

      <FilterButtonGroup
        label="Filter submission status"
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'all', label: `All (${submissions.length})` },
          { value: 'pending', label: 'Pending' },
          { value: 'in_review', label: 'In Review' },
          { value: 'needs_changes', label: 'Changes Requested' },
          { value: 'approved', label: 'Approved' },
          { value: 'rejected', label: 'Rejected' },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No submissions in this status"
          description="Select another status tab to review incoming Saigon shop submissions."
          actionLabel="Show all submissions"
          onAction={() => setStatusFilter('all')}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const check = canReviewSubmission({
              reviewerId,
              reviewerRole,
              submittedBy: sub.submittedBy,
            });
            const isSelfSubmission = reviewerId === sub.submittedBy;
            const currentNote = noteDrafts[sub.id] ?? sub.reviewNote ?? '';

            return (
              <article
                key={sub.id}
                data-testid={`submission-card-${sub.id}`}
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                  <span>
                    <strong className="font-mono text-[#111111]">{sub.id}</strong> · Submitted by{' '}
                    <span className="text-[#111111] font-medium">{sub.submittedByName}</span> (
                    <span className="font-mono">{sub.submittedBy}</span>)
                  </span>
                  <span className="font-medium text-[#111111] capitalize">
                    Status: {sub.status.replace('_', ' ')}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-[#111111]">
                    {sub.shopName}
                  </h3>
                  <p className="text-xs text-[#575752] mt-0.5">
                    {sub.address} · {sub.categorySlug} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatVndRange(sub.priceMinVnd, sub.priceMaxVnd)}
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-[#111111] leading-relaxed">{sub.notes}</p>
                  {currentNote ? (
                    <p className="mt-2 text-xs text-[#575752] bg-[#FAF9F7] border border-[#EFEFEB] rounded-md px-3 py-2">
                      <strong className="text-[#111111]">Reviewer note:</strong> {currentNote}
                    </p>
                  ) : null}
                </div>

                <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      data-control="ADMIN-SUB-VIEW-EVIDENCE"
                      aria-label={`View evidence for ${sub.shopName}`}
                      onClick={() => setEvidenceSub(sub)}
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      View Evidence
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-control="ADMIN-SUB-ADD-NOTE"
                      aria-label={`Add reviewer note for ${sub.shopName}`}
                      onClick={() => {
                        setNoteTarget(sub);
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [sub.id]: prev[sub.id] ?? sub.reviewNote ?? '',
                        }));
                      }}
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Reviewer Note
                    </Button>
                  </div>

                  {!check.allowed ? (
                    <p
                      data-testid={`submission-blocked-${sub.id}`}
                      className="text-xs text-[#991B1B] font-medium flex items-center gap-1.5"
                    >
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {isSelfSubmission
                        ? 'Self-approval blocked: another reviewer must evaluate your submission.'
                        : check.reason}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        data-control="ADMIN-SUB-APPROVE"
                        aria-label={`Approve ${sub.shopName}`}
                        loading={busySubId === sub.id}
                        onClick={() => handleDecision(sub, 'approved')}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        data-control="ADMIN-SUB-REQUEST-CHANGES"
                        aria-label={`Request changes for ${sub.shopName}`}
                        loading={busySubId === sub.id}
                        onClick={() => handleDecision(sub, 'needs_changes')}
                      >
                        Request Changes
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        data-control="ADMIN-SUB-REJECT"
                        aria-label={`Reject ${sub.shopName}`}
                        loading={busySubId === sub.id}
                        onClick={() => setRejectTarget(sub)}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* View Evidence Modal */}
      <Modal
        open={Boolean(evidenceSub)}
        title={`Submission Evidence · ${evidenceSub?.shopName ?? ''}`}
        onClose={() => setEvidenceSub(null)}
      >
        {evidenceSub ? (
          <dl className="divide-y divide-[#EFEFEB] text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Submitted By</dt>
              <dd className="text-[#111111]">
                {evidenceSub.submittedByName} (<span className="font-mono text-xs">{evidenceSub.submittedBy}</span>)
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Address</dt>
              <dd className="text-[#111111] text-right">{evidenceSub.address}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Coordinates (HCMC)</dt>
              <dd className="font-mono tabular-nums text-xs text-[#111111]">
                {evidenceSub.lat.toFixed(5)}, {evidenceSub.lng.toFixed(5)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Observed Price Range</dt>
              <dd className="font-mono tabular-nums text-[#111111]">
                {formatVndRange(evidenceSub.priceMinVnd, evidenceSub.priceMaxVnd)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#575752]">Instagram Handle</dt>
              <dd className="font-mono text-xs text-[#111111]">
                {evidenceSub.instagramHandle || 'Not provided'}
              </dd>
            </div>
            <div className="py-2.5 space-y-1">
              <dt className="text-[#575752]">Field Evidence Notes</dt>
              <dd className="text-sm text-[#111111] leading-relaxed">{evidenceSub.notes}</dd>
            </div>
          </dl>
        ) : null}
      </Modal>

      {/* Add Reviewer Note Modal */}
      <Modal
        open={Boolean(noteTarget)}
        title={`Reviewer Note · ${noteTarget?.shopName ?? ''}`}
        onClose={() => setNoteTarget(null)}
      >
        {noteTarget ? (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5" htmlFor="reviewer-note-input">
                Moderation &amp; Quality Note (attached to next review decision)
              </label>
              <textarea
                id="reviewer-note-input"
                rows={4}
                value={noteDrafts[noteTarget.id] ?? ''}
                onChange={(e) =>
                  setNoteDrafts((prev) => ({ ...prev, [noteTarget.id]: e.target.value }))
                }
                placeholder="e.g. Verified alley signage and denim rack pricing; request daylight entrance photo before final approval."
                className="w-full p-3 rounded-md border border-[#D8D8D1] text-sm text-[#111111]"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
              <Button variant="secondary" size="sm" onClick={() => setNoteTarget(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveNoteOnly}>
                Save Note Draft
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Reject Confirmation Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        title="Confirm Submission Rejection"
        onClose={() => setRejectTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#575752] leading-relaxed">
            Rejecting <strong className="text-[#111111]">{rejectTarget?.shopName}</strong> (
            <span className="font-mono text-xs">{rejectTarget?.id}</span>) removes it from the
            publication queue and blocks campaign reward eligibility.
          </p>
          <div className="flex justify-end gap-3 pt-2 border-t border-[#EFEFEB]">
            <Button variant="secondary" size="sm" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busySubId === rejectTarget?.id}
              onClick={() => rejectTarget && handleDecision(rejectTarget, 'rejected')}
            >
              Confirm Reject
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

/* ==========================================================================
   2. CHECK-IN MODERATION (/admin/checkins)
   ========================================================================== */

export function AdminCheckinsView({
  checkins,
  canWrite,
  actorRole,
  onRefresh,
}: {
  checkins: Array<Checkin & { isHidden?: boolean }>;
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggleHide = async (item: Checkin & { isHidden?: boolean }) => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to moderate check-ins.', 'error');
      return;
    }
    setBusyId(item.id);
    try {
      await api.adminToggleContentHidden('checkin', item.id, !item.isHidden, actorRole);
      pushToast(item.isHidden ? 'Restored check-in to public feed' : 'Hid check-in from public feed', 'success');
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Moderation failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Check-in Moderation ({checkins.length})
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Audit GPS-simulated and community check-ins. Hidden check-ins are withheld from public feeds.
        </p>
      </div>

      <div className="space-y-3">
        {checkins.map((item) => (
          <article
            key={item.id}
            className={`bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
              item.isHidden ? 'opacity-65' : ''
            }`}
          >
            <div className="space-y-1">
              <p className="text-xs text-[#575752]">
                <strong className="text-[#111111]">{item.userName}</strong> ·{' '}
                {item.method === 'gps' ? 'GPS Simulated' : 'Community Unverified'} · {item.district}
                {item.isHidden ? ' · Hidden by moderator' : ''}
              </p>
              <Link
                to={`/shop/${item.shopSlug}`}
                className="font-display text-base font-semibold text-[#111111] hover:text-[#C83E2B]"
              >
                {item.shopName}
              </Link>
              <p className="text-sm text-[#111111]">{item.note}</p>
            </div>
            <Button
              size="sm"
              variant={item.isHidden ? 'secondary' : 'ghost'}
              disabled={!canWrite}
              loading={busyId === item.id}
              onClick={() => toggleHide(item)}
            >
              {item.isHidden ? (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide
                </>
              )}
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   3. REVIEW MODERATION (/admin/reviews)
   ========================================================================== */

export function AdminReviewsView({
  reviews,
  canWrite,
  actorRole,
  onRefresh,
}: {
  reviews: Array<Review & { isHidden?: boolean }>;
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggleHide = async (item: Review & { isHidden?: boolean }) => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to moderate reviews.', 'error');
      return;
    }
    setBusyId(item.id);
    try {
      await api.adminToggleContentHidden('review', item.id, !item.isHidden, actorRole);
      pushToast(item.isHidden ? 'Restored review' : 'Hid review from storefront profile', 'success');
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Moderation failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          Review Moderation ({reviews.length})
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Inspect storefront reviews for conduct and factual accuracy.
        </p>
      </div>

      <div className="space-y-3">
        {reviews.map((rev) => (
          <article
            key={rev.id}
            className={`bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
              rev.isHidden ? 'opacity-65' : ''
            }`}
          >
            <div className="space-y-1">
              <p className="text-xs text-[#575752]">
                <strong className="text-[#111111]">{rev.userName}</strong> ·{' '}
                <span className="font-mono tabular-nums">{rev.rating.toFixed(1)} / 5.0</span> ·{' '}
                <Link to={`/shop/${rev.shopSlug}`} className="underline hover:text-[#C83E2B]">
                  {rev.shopSlug}
                </Link>
                {rev.isHidden ? ' · Hidden' : ''}
              </p>
              <h3 className="font-display text-base font-semibold text-[#111111]">{rev.title}</h3>
              <p className="text-sm text-[#575752]">{rev.body}</p>
            </div>
            <Button
              size="sm"
              variant={rev.isHidden ? 'secondary' : 'ghost'}
              disabled={!canWrite}
              loading={busyId === rev.id}
              onClick={() => toggleHide(rev)}
            >
              {rev.isHidden ? 'Restore' : 'Hide'}
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   4. USER & DATA REPORTS (/admin/reports)
   ========================================================================== */

export function AdminReportsView({
  reports,
  canWrite,
  actorRole,
  onRefresh,
}: {
  reports: ModerationReport[];
  canWrite: boolean;
  actorRole: string;
  onRefresh: () => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved' | 'dismissed'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (filter === 'all' ? reports : reports.filter((r) => r.status === filter)),
    [reports, filter]
  );

  const updateReport = async (
    rep: ModerationReport,
    status: 'resolved' | 'dismissed' | 'open'
  ) => {
    if (!canWrite) {
      pushToast('Switch to Admin or Moderator role to triage reports.', 'error');
      return;
    }
    setBusyId(rep.id);
    try {
      await api.adminUpdateReport(rep.id, {
        status,
        resolutionNote:
          status === 'resolved'
            ? 'Verified and logged corrective follow-up in Admin Control Center.'
            : status === 'dismissed'
              ? 'Reviewed — no policy violation or listing discrepancy found.'
              : 'Reopened for follow-up.',
        actorRole,
      });
      pushToast(`Report ${rep.id} marked ${status}`, 'success');
      await onRefresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update report', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <h2 className="font-display text-2xl font-bold text-[#111111]">
          User &amp; Storefront Reports ({reports.length})
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          Triage community reports about closed storefronts, floor directions, and check-in disputes.
        </p>
      </div>

      <FilterButtonGroup
        label="Filter reports by status"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `All (${reports.length})` },
          { value: 'open', label: 'Open' },
          { value: 'resolved', label: 'Resolved' },
          { value: 'dismissed', label: 'Dismissed' },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No reports in this filter"
          description="Switch filter tabs to view resolved or dismissed community reports."
          actionLabel="View all reports"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((rep) => (
            <article key={rep.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                <span>
                  <strong className="font-mono text-[#111111]">{rep.id}</strong> · {rep.targetType}{' '}
                  · Reported by {rep.reportedBy}
                </span>
                <span
                  className={`font-semibold capitalize ${
                    rep.status === 'open' ? 'text-[#C83E2B]' : 'text-[#166534]'
                  }`}
                >
                  {rep.status}
                </span>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#111111]">
                  {rep.targetLabel} — {rep.reason}
                </h3>
                <p className="mt-1 text-sm text-[#575752]">{rep.details}</p>
                {rep.resolutionNote ? (
                  <p className="mt-2 text-xs text-[#166534]">Resolution: {rep.resolutionNote}</p>
                ) : null}
              </div>
              <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2">
                {rep.shopSlug ? (
                  <Link
                    to={`/shop/${rep.shopSlug}`}
                    className="text-xs font-medium text-[#111111] underline hover:text-[#C83E2B]"
                  >
                    Inspect storefront page
                  </Link>
                ) : (
                  <span />
                )}
                <div className="flex flex-wrap gap-2">
                  {rep.status === 'open' ? (
                    <>
                      <Button
                        size="sm"
                        disabled={!canWrite}
                        loading={busyId === rep.id}
                        onClick={() => updateReport(rep, 'resolved')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!canWrite}
                        loading={busyId === rep.id}
                        onClick={() => updateReport(rep, 'dismissed')}
                      >
                        Dismiss
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!canWrite}
                      loading={busyId === rep.id}
                      onClick={() => updateReport(rep, 'open')}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reopen
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
