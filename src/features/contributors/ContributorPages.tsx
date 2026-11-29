import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { formatNumber, formatShortDate } from '../../lib/formatters';
import { api, type ContributorOverviewResponse } from '../../services/api';

const CONTRIBUTOR_NAV = [
  { to: '/contributor/dashboard', label: 'Dashboard' },
  { to: '/contributor/tasks', label: 'Tasks' },
  { to: '/contributor/submissions', label: 'Submissions' },
  { to: '/contributor/rewards', label: 'Points & Rewards' },
  { to: '/contributor/campaigns', label: 'Campaigns' },
];

export function ContributorPortalPage({
  section,
}: {
  section: 'dashboard' | 'tasks' | 'submissions' | 'rewards' | 'campaigns';
}) {
  const { claimedTaskIds, claimedTaskSet, toggleClaimTask } = useAppState();
  const { pushToast } = useToast();
  const [data, setData] = useState<ContributorOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getContributorOverview()
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load contributor data.'))
      .finally(() => setLoading(false));
  }, []);

  const totalPoints =
    data?.pointsLedger.reduce((acc, entry) => acc + entry.deltaPoints, 0) ?? 0;
  const eligibleCampaignVnd =
    data?.rewardLedger
      .filter((r) => r.status === 'eligible' || r.status === 'accrued')
      .reduce((acc, entry) => acc + entry.amountVnd, 0) ?? 0;

  return (
    <PortalLayout
      portalTitle="Contributor Portal"
      portalSubtitle="Ho Chi Minh City Field Verification Network"
      navItems={CONTRIBUTOR_NAV}
    >
      {loading ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-44" />
        </div>
      ) : error || !data ? (
        <ErrorState message={error ?? 'Unable to load contributor portal.'} />
      ) : (
        <div className="space-y-8">
          {section === 'dashboard' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#111111]">
                    Contributor Dashboard
                  </h2>
                  <p className="mt-1 text-sm text-[#575752]">
                    Points and campaign monetary rewards are audited in separate ledgers.
                  </p>
                </div>
                <Link
                  to="/submit-shop"
                  className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap self-start sm:self-auto"
                >
                  New Shop Submission
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
                  <p className="text-xs text-[#575752]">Points Ledger (Non-Monetary)</p>
                  <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                    {totalPoints} pts
                  </p>
                </div>
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
                  <p className="text-xs text-[#575752]">Verified Campaign Rewards</p>
                  <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                    {formatNumber(eligibleCampaignVnd)} VND
                  </p>
                  <p className="mt-1 text-[11px] text-[#787872]">
                    Pending admin payout batch (not a wallet)
                  </p>
                </div>
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
                  <p className="text-xs text-[#575752]">Your Claimed Tasks</p>
                  <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                    {claimedTaskIds.length} / {data.tasks.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
                  <p className="text-xs text-[#575752]">Submissions Logged</p>
                  <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                    {data.submissions.length}
                  </p>
                </div>
              </div>
            </>
          )}

          {(section === 'dashboard' || section === 'tasks') && (
            <section className="space-y-4">
              <h3 className="font-display text-xl font-bold text-[#111111]">Field Tasks</h3>
              {data.tasks.length === 0 ? (
                <EmptyState title="No tasks assigned" description="Check active Saigon campaigns for open verification assignments." />
              ) : (
                <div className="divide-y divide-[#E3E3DD] bg-white border border-[#E3E3DD] rounded-xl overflow-hidden">
                  {data.tasks.map((task) => {
                    const isClaimed = claimedTaskSet.has(task.id);
                    const displayStatus =
                      task.status === 'approved'
                        ? 'Approved'
                        : isClaimed
                          ? 'Assigned to you'
                          : 'Open';
                    return (
                      <div key={task.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-xs text-[#575752]">
                            {task.campaignTitle} · {task.district} · Due {task.dueDate}
                          </p>
                          <p className="mt-1 font-display text-base font-semibold text-[#111111]">
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs font-mono tabular-nums text-[#575752]">
                            +{task.pointsReward} pts · {formatNumber(task.monetaryRewardVnd)} VND · Status:{' '}
                            <span className={isClaimed ? 'text-[#166534] font-medium' : 'text-[#111111]'}>
                              {displayStatus}
                            </span>
                          </p>
                        </div>
                        {task.status !== 'approved' && (
                          <Button
                            size="sm"
                            variant={isClaimed ? 'secondary' : 'primary'}
                            onClick={() => {
                              const claimedNow = toggleClaimTask(task.id);
                              pushToast(
                                claimedNow
                                  ? `Claimed field task: ${task.title}`
                                  : `Released task: ${task.title}`,
                                claimedNow ? 'success' : 'neutral'
                              );
                            }}
                            className="self-start sm:self-center shrink-0"
                          >
                            {isClaimed ? 'Release Task' : 'Claim Task'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {section === 'submissions' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#111111]">My Submissions</h2>
                <Link to="/submit-shop" className="text-sm font-medium text-[#C83E2B] hover:underline">
                  + Submit Shop
                </Link>
              </div>
              {data.submissions.length === 0 ? (
                <EmptyState title="No submissions yet" description="Submit a Ho Chi Minh City store to start building your verified record." />
              ) : (
                <div className="divide-y divide-[#E3E3DD] bg-white border border-[#E3E3DD] rounded-xl overflow-hidden">
                  {data.submissions.map((sub) => (
                    <div key={sub.id} className="p-5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-mono">{sub.id} · {sub.categorySlug}</span>
                        <span className="font-medium text-[#111111] capitalize">
                          Status: {sub.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="font-display text-lg font-semibold text-[#111111]">{sub.shopName}</p>
                      <p className="text-sm text-[#575752]">{sub.address}</p>
                      {sub.reviewNote && (
                        <p className="text-xs text-[#575752] pt-1">Moderator note: {sub.reviewNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'rewards' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111111]">
                    Community Points Ledger
                  </h2>
                  <p className="mt-1 text-xs text-[#575752]">
                    Table: <span className="font-mono">contributor_points_ledger</span> — reputation &amp; badges only; non-redeemable for cash.
                  </p>
                </div>
                <div className="divide-y divide-[#EFEFEB]">
                  {data.pointsLedger.map((entry) => (
                    <div key={entry.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="text-[#111111] font-medium">{entry.reason}</p>
                        <p className="text-xs text-[#787872]">
                          {entry.referenceType} · {formatShortDate(entry.createdAt)}
                        </p>
                      </div>
                      <span className="font-mono font-medium tabular-nums text-[#166534] whitespace-nowrap">
                        +{entry.deltaPoints} pts
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111111]">
                    Campaign Monetary Rewards Ledger
                  </h2>
                  <p className="mt-1 text-xs text-[#575752]">
                    Table: <span className="font-mono">contributor_reward_ledger</span> — strictly linked to approved campaign tasks &amp; admin payout batches.
                  </p>
                </div>
                <div className="divide-y divide-[#EFEFEB]">
                  {data.rewardLedger.map((entry) => (
                    <div key={entry.id} className="py-3 space-y-1 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono font-medium tabular-nums text-[#111111]">
                          {formatNumber(entry.amountVnd)} VND
                        </span>
                        <span className="text-xs font-medium text-[#575752] capitalize">
                          {entry.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[#575752]">{entry.note}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {section === 'campaigns' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Paid Data Collection Campaigns
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {data.campaigns.map((camp) => (
                  <article key={camp.id} className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#575752]">
                      <span className="font-mono text-[#111111]">{camp.code}</span>
                      <span className="capitalize">{camp.status} · {camp.district}</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#111111]">{camp.title}</h3>
                    <p className="text-sm text-[#575752]">{camp.description}</p>
                    <dl className="pt-3 border-t border-[#EFEFEB] space-y-1 text-xs font-mono tabular-nums">
                      <div className="flex justify-between">
                        <dt className="text-[#575752] font-sans">Reward per approved task</dt>
                        <dd className="text-[#111111]">
                          {formatNumber(camp.rewardVndPerApprovedTask)} VND (+{camp.pointsPerApprovedTask} pts)
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#575752] font-sans">Budget committed / cap</dt>
                        <dd className="text-[#111111]">
                          {formatNumber(camp.committedVnd)} / {formatNumber(camp.budgetCapVnd)} VND
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PortalLayout>
  );
}
