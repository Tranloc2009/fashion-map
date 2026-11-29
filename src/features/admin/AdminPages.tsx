import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { formatVndRange } from '../../lib/mapEngine';
import { canReviewSubmission } from '../../lib/validators';
import { api, type AdminOverviewResponse, type HealthStatus } from '../../services/api';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview' },
  { to: '/admin/shops', label: 'Shops' },
  { to: '/admin/submissions', label: 'Submissions' },
  { to: '/admin/campaigns', label: 'Campaigns' },
  { to: '/admin/tasks', label: 'Tasks' },
  { to: '/admin/rewards', label: 'Rewards Ledger' },
  { to: '/admin/payouts', label: 'Payouts' },
  { to: '/admin/data-quality', label: 'Data Quality' },
  { to: '/admin/contributors', label: 'Contributors' },
  { to: '/admin/applications', label: 'Applications' },
  { to: '/admin/invitations', label: 'Invitations' },
  { to: '/admin/checkins', label: 'Check-ins' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/settings', label: 'Settings' },
];

export type AdminSection =
  | 'overview'
  | 'shops'
  | 'users'
  | 'contributors'
  | 'applications'
  | 'invitations'
  | 'campaigns'
  | 'tasks'
  | 'submissions'
  | 'checkins'
  | 'reviews'
  | 'reports'
  | 'rewards'
  | 'payouts'
  | 'data-quality'
  | 'settings';

const SCAFFOLD_DESCRIPTIONS: Record<string, { title: string; table: string; description: string }> = {
  users: {
    title: 'User Directory & Role Assignments',
    table: 'public.profiles, public.user_roles',
    description: 'Manage registered user profiles and RBAC role grants. Requires live Supabase Auth & admin JWT verification.',
  },
  contributors: {
    title: 'Contributor Standing & Tiers',
    table: 'public.contributor_profiles',
    description: 'Review scout accuracy ratings, assigned districts, and payout eligibility flags.',
  },
  applications: {
    title: 'Contributor Applications Queue',
    table: 'public.contributor_applications',
    description: 'Approve or reject incoming Saigon field scout applications with non-self-approval audit checks.',
  },
  invitations: {
    title: 'Contributor Invitations',
    table: 'public.contributor_invitations',
    description: 'Issue expiring invite tokens for vetted Ho Chi Minh City streetwear archivists.',
  },
  tasks: {
    title: 'Task Allocation & Verification',
    table: 'public.tasks, public.task_assignments',
    description: 'Create district verification tasks and monitor assignment expiry windows.',
  },
  checkins: {
    title: 'Check-in Moderation Stream',
    table: 'public.checkins, public.checkin_media',
    description: 'Audit GPS proximity anomalies and moderate community check-in photography.',
  },
  reviews: {
    title: 'Review Moderation Queue',
    table: 'public.reviews, public.review_photos',
    description: 'Inspect flagged storefront reviews and enforce community conduct standards.',
  },
  reports: {
    title: 'User & Data Reports',
    table: 'public.checkin_reports, public.moderation_actions',
    description: 'Triage closed-shop alerts, incorrect floor directions, and community abuse reports.',
  },
  payouts: {
    title: 'Payout Settlement Batches',
    table: 'public.payout_transactions',
    description: 'Disburse verified campaign rewards via bank transfer audit batches. No fabricated wallet balances exist in this foundation.',
  },
};

export function AdminPortalPage({ section }: { section: AdminSection }) {
  const { user, shops, setDemoRole } = useAppState();
  const { pushToast } = useToast();

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySubId, setBusySubId] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, hl] = await Promise.all([api.getAdminOverview(), api.getHealth()]);
      setOverview(ov);
      setHealth(hl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin operations data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const handleReview = async (
    submissionId: string,
    decision: 'approved' | 'rejected' | 'needs_changes'
  ) => {
    setBusySubId(submissionId);
    try {
      const res = await api.reviewSubmission(submissionId, {
        decision,
        reviewNote: `Reviewed via Admin Control Center (${decision}).`,
        reviewerId: user.id,
        reviewerRole: user.role,
      });
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              submissions: prev.submissions.map((s) =>
                s.id === submissionId ? res.submission : s
              ),
            }
          : prev
      );
      pushToast(`Submission ${submissionId} marked ${decision}`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Review blocked by policy', 'error');
    } finally {
      setBusySubId(null);
    }
  };

  const isStaff = user.role === 'admin' || user.role === 'moderator';

  return (
    <PortalLayout
      portalTitle="Admin Control Center"
      portalSubtitle="Operations, Moderation & Ledger Governance"
      navItems={ADMIN_NAV}
    >
      {!isStaff && (
        <div className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#92400E]">
          <span>
            You are viewing in <strong>{user.role}</strong> preview mode. Write actions require Admin or Moderator role.
          </span>
          <Button size="sm" variant="secondary" onClick={() => setDemoRole('admin')}>
            Switch to Admin Role
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-60" />
        </div>
      ) : error || !overview ? (
        <ErrorState message={error ?? 'Failed to load admin overview.'} onRetry={loadAdmin} />
      ) : (
        <div className="space-y-8">
          {section === 'overview' && (
            <>
              <div className="border-b border-[#E3E3DD] pb-4">
                <h2 className="font-display text-2xl font-bold text-[#111111]">
                  Ho Chi Minh City Operations Overview
                </h2>
                <p className="mt-1 text-sm text-[#575752]">
                  Live snapshot across directory verification, submission moderation, and campaign budgets.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Shops', value: overview.metrics.totalShops },
                  { label: 'Verified Shops', value: overview.metrics.verifiedShops },
                  { label: 'Pending Reviews', value: overview.metrics.pendingSubmissions },
                  { label: 'Active Campaigns', value: overview.metrics.activeCampaigns },
                  { label: 'Check-ins', value: overview.metrics.totalCheckins },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#E3E3DD] rounded-xl p-4">
                    <p className="text-xs text-[#575752]">{kpi.label}</p>
                    <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'shops' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Shop Inventory ({shops.length})
              </h2>
              <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Shop</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 font-medium">District</th>
                      <th className="px-4 py-3 font-medium">Price Band</th>
                      <th className="px-4 py-3 font-medium">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEB]">
                    {shops.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAF9F7]">
                        <td className="px-4 py-3 font-medium text-[#111111]">
                          <Link to={`/shop/${s.slug}`} className="hover:text-[#C83E2B] hover:underline">
                            {s.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-[#575752]">{s.categoryName}</td>
                        <td className="px-4 py-3 text-[#575752]">{s.district}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#111111]">
                          {formatVndRange(s.priceMinVnd, s.priceMaxVnd)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {s.isVerified ? (
                            <span className="text-[#166534] font-medium">Verified</span>
                          ) : (
                            <span className="text-[#92400E] font-medium">Needs audit</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(section === 'overview' || section === 'submissions') && (
            <section className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#111111]">
                  Submission Moderation Queue
                </h2>
                <p className="mt-1 text-xs text-[#575752]">
                  Enforces server-side and database anti-self-approval (<span className="font-mono">reviewer_id &lt;&gt; submitted_by</span>).
                </p>
              </div>
              <div className="space-y-3">
                {overview.submissions.map((sub) => {
                  const check = canReviewSubmission({
                    reviewerId: user.id,
                    reviewerRole: user.role,
                    submittedBy: sub.submittedBy,
                  });
                  return (
                    <article key={sub.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                        <span>
                          <strong className="text-[#111111] font-mono">{sub.id}</strong> · Submitted by {sub.submittedByName}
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
                          {sub.address} · {sub.categorySlug} · {formatVndRange(sub.priceMinVnd, sub.priceMaxVnd)}
                        </p>
                        <p className="text-sm text-[#111111] mt-2">{sub.notes}</p>
                      </div>
                      <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2">
                        {!check.allowed ? (
                          <p className="text-xs text-[#92400E]">{check.reason}</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              loading={busySubId === sub.id}
                              onClick={() => handleReview(sub.id, 'approved')}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busySubId === sub.id}
                              onClick={() => handleReview(sub.id, 'needs_changes')}
                            >
                              Needs Changes
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              loading={busySubId === sub.id}
                              onClick={() => handleReview(sub.id, 'rejected')}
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
            </section>
          )}

          {section === 'campaigns' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Campaign Budgets &amp; Caps
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {overview.campaigns.map((camp) => (
                  <article key={camp.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-2">
                    <p className="font-mono text-xs text-[#575752]">{camp.code} · {camp.status}</p>
                    <h3 className="font-display text-lg font-bold text-[#111111]">{camp.title}</h3>
                    <p className="text-xs text-[#575752]">{camp.description}</p>
                    <p className="pt-2 font-mono text-xs tabular-nums text-[#111111]">
                      Committed: {camp.committedVnd.toLocaleString()} / Cap: {camp.budgetCapVnd.toLocaleString()} VND
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'rewards' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Dual-Ledger Audit (Points vs. Monetary Rewards)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-2">
                  <h3 className="font-display text-base font-bold text-[#111111]">
                    contributor_points_ledger
                  </h3>
                  {overview.pointsLedger.map((p) => (
                    <div key={p.id} className="py-2 border-t border-[#EFEFEB] flex justify-between text-xs">
                      <span className="text-[#575752]">{p.reason}</span>
                      <span className="font-mono tabular-nums font-medium text-[#111111]">+{p.deltaPoints} pts</span>
                    </div>
                  ))}
                </div>
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-2">
                  <h3 className="font-display text-base font-bold text-[#111111]">
                    contributor_reward_ledger
                  </h3>
                  {overview.rewardLedger.map((r) => (
                    <div key={r.id} className="py-2 border-t border-[#EFEFEB] flex justify-between text-xs">
                      <span className="text-[#575752]">{r.campaignId} · {r.status}</span>
                      <span className="font-mono tabular-nums font-medium text-[#111111]">{r.amountVnd.toLocaleString()} VND</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {section === 'data-quality' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111111]">Data Quality Checks</h2>
              <div className="space-y-3">
                {overview.dataQualityIssues.map((dq) => (
                  <article key={dq.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#575752]">
                        Severity: <strong className="uppercase text-[#111111]">{dq.severity}</strong> · Checked {dq.lastChecked}
                      </p>
                      <Link to={`/shop/${dq.shopSlug}`} className="mt-1 block font-display text-base font-semibold text-[#111111] hover:text-[#C83E2B]">
                        {dq.shopName}
                      </Link>
                      <p className="mt-1 text-sm text-[#575752]">{dq.issue}</p>
                    </div>
                    <Link to={`/shop/${dq.shopSlug}`} className="text-xs font-medium text-[#111111] underline whitespace-nowrap">
                      Inspect listing
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'settings' && (
            <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#111111]">
                Platform Integration Status
              </h2>
              <dl className="divide-y divide-[#EFEFEB] text-sm">
                <div className="py-3 flex justify-between">
                  <dt className="text-[#575752]">Runtime Environment</dt>
                  <dd className="font-mono text-[#111111]">{health?.environment ?? 'development'}</dd>
                </div>
                <div className="py-3 flex justify-between">
                  <dt className="text-[#575752]">Supabase Connection</dt>
                  <dd className="font-mono text-[#111111]">
                    {health?.supabaseConfigured ? 'Configured' : 'Local Foundation Mode (set VITE_SUPABASE_URL)'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between">
                  <dt className="text-[#575752]">Map Tile Provider</dt>
                  <dd className="font-mono text-[#111111]">{health?.mapProvider ?? 'carto-fallback'}</dd>
                </div>
                <div className="py-3 flex justify-between">
                  <dt className="text-[#575752]">Geoapify Geocoding Proxy</dt>
                  <dd className="font-mono text-[#111111]">
                    {health?.geoapifyConfigured ? 'Live Geoapify API' : 'HCMC Local Fallback (set GEOAPIFY_API_KEY)'}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {SCAFFOLD_DESCRIPTIONS[section] && (
            <section className="space-y-4">
              <div className="border-b border-[#E3E3DD] pb-4">
                <p className="font-mono text-xs text-[#575752]">
                  Schema backing: {SCAFFOLD_DESCRIPTIONS[section].table}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
                  {SCAFFOLD_DESCRIPTIONS[section].title}
                </h2>
              </div>
              <EmptyState
                title="Foundation Scaffold Ready"
                description={SCAFFOLD_DESCRIPTIONS[section].description}
              />
            </section>
          )}
        </div>
      )}
    </PortalLayout>
  );
}
