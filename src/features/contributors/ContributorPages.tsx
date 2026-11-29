import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Edit3,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  ALL_ADMIN_REVIEW_STATES,
  ALL_REWARD_STATES,
  computeDashboardStats,
  getReviewStateMeta,
  getRewardStateMeta,
  getTaskStateMeta,
  summarizeDualLedgers,
} from '../../lib/contributorEngine';
import { formatNumber, formatShortDate } from '../../lib/formatters';
import { formatVndRange } from '../../lib/mapEngine';
import { api, type ContributorOverviewResponse } from '../../services/api';
import type {
  ContributorTask,
  RewardLedgerEntry,
  RewardLedgerStatus,
  SubmissionStatus,
} from '../../types/domain';
import { TaskDetailPanel } from './TaskDetailPanel';

const CONTRIBUTOR_NAV = [
  { to: '/contributor/dashboard', label: 'Dashboard' },
  { to: '/contributor/tasks', label: 'Tasks' },
  { to: '/contributor/submissions', label: 'Submissions' },
  { to: '/contributor/rewards', label: 'Points & Rewards' },
  { to: '/contributor/campaigns', label: 'Campaigns' },
];

type TaskFilterKey = 'all' | 'open' | 'active' | 'needs_revision' | 'submitted' | 'completed';

export function ContributorPortalPage({
  section,
}: {
  section: 'dashboard' | 'tasks' | 'submissions' | 'rewards' | 'campaigns';
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, demoSimulationAllowed, setDemoRole } = useAppState();
  const { pushToast } = useToast();

  const [data, setData] = useState<ContributorOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tasks UI state
  const [taskFilter, setTaskFilter] = useState<TaskFilterKey>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string>(searchParams.get('task') ?? '');
  const campaignParam = searchParams.get('campaign') ?? '';

  // Submissions UI state
  const [reviewFilter, setReviewFilter] = useState<'all' | SubmissionStatus>('all');
  const [expandedFeedbackIds, setExpandedFeedbackIds] = useState<Record<string, boolean>>({});
  const [revisingSubId, setRevisingSubId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState('');

  // Rewards UI state
  const [rewardStateFilter, setRewardStateFilter] = useState<'all' | RewardLedgerStatus>('all');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getContributorOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contributor data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Sync ?task= query param
  useEffect(() => {
    const paramTask = searchParams.get('task');
    if (paramTask) {
      setSelectedTaskId(paramTask);
    }
  }, [searchParams]);

  const dashboardStats = useMemo(() => {
    if (!data) return null;
    return computeDashboardStats({
      tasks: data.tasks,
      submissions: data.submissions,
      pointsLedger: data.pointsLedger,
      rewardLedger: data.rewardLedger,
    });
  }, [data]);

  const dualLedgers = useMemo(() => {
    if (!data) return null;
    return summarizeDualLedgers(data.pointsLedger, data.rewardLedger);
  }, [data]);

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    return data.tasks.filter((t) => {
      if (campaignParam && t.campaignId !== campaignParam) return false;
      switch (taskFilter) {
        case 'open':
          return t.status === 'open';
        case 'active':
          return t.status === 'accepted' || t.status === 'in_progress';
        case 'needs_revision':
          return t.status === 'needs_revision';
        case 'submitted':
          return t.status === 'submitted' || t.status === 'under_review';
        case 'completed':
          return t.status === 'approved' || t.status === 'rejected';
        default:
          return true;
      }
    });
  }, [data, taskFilter, campaignParam]);

  const selectedTask = useMemo(() => {
    if (!data || data.tasks.length === 0) return null;
    const matchInFiltered = filteredTasks.find((t) => t.id === selectedTaskId);
    if (matchInFiltered) return matchInFiltered;
    return filteredTasks[0] ?? data.tasks.find((t) => t.id === selectedTaskId) ?? data.tasks[0];
  }, [data, filteredTasks, selectedTaskId]);

  const filteredSubmissions = useMemo(() => {
    if (!data) return [];
    if (reviewFilter === 'all') return data.submissions;
    return data.submissions.filter((sub) => sub.status === reviewFilter);
  }, [data, reviewFilter]);

  const filteredRewards = useMemo(() => {
    if (!data) return [];
    if (rewardStateFilter === 'all') return data.rewardLedger;
    return data.rewardLedger.filter((entry) => entry.status === rewardStateFilter);
  }, [data, rewardStateFilter]);

  const handleTaskUpdated = (
    updatedTask: ContributorTask,
    updatedRewardLedger?: RewardLedgerEntry[]
  ) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updatedTask.id ? updatedTask : t)),
        rewardLedger: updatedRewardLedger ?? prev.rewardLedger,
      };
    });
  };

  const handleSubmissionRevision = (subId: string) => {
    if (revisionNote.trim().length < 10) {
      pushToast('Add at least 10 characters explaining your revision.', 'error');
      return;
    }
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === subId
            ? {
                ...s,
                status: 'pending',
                notes: `${s.notes}\n[Contributor revision]: ${revisionNote.trim()}`,
                reviewNote:
                  'Revision resubmitted by contributor. Back in moderation queue for independent review.',
              }
            : s
        ),
      };
    });
    setRevisingSubId(null);
    setRevisionNote('');
    pushToast('Revision submitted back to moderation queue.', 'success');
  };

  return (
    <PortalLayout
      portalTitle="Contributor Portal"
      portalSubtitle="Ho Chi Minh City Field Verification Network"
      navItems={CONTRIBUTOR_NAV}
    >
      {/* Non-intrusive Demo Contributor role notice */}
      {user.role !== 'contributor' && user.role !== 'admin' && user.role !== 'moderator' && (
        <div className="mb-6 rounded-xl border border-[#E3E3DD] bg-[#FAF9F7] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#575752]">
          <span>
            Viewing Contributor Portal as <strong className="text-[#111111]">{user.displayName}</strong>{' '}
            (Demo Preview). Switch to the Contributor demo profile or redeem an invitation code.
          </span>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {demoSimulationAllowed && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (setDemoRole('contributor')) {
                    pushToast('Switched to Demo Contributor profile (Minh Khanh).', 'success');
                  }
                }}
              >
                Switch to Contributor Preview
              </Button>
            )}
            <Link
              to="/contributors/invite"
              className="text-xs font-medium text-[#111111] underline underline-offset-2 whitespace-nowrap px-2"
            >
              Redeem Invite
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-52" />
        </div>
      ) : error || !data || !dashboardStats || !dualLedgers ? (
        <ErrorState message={error ?? 'Unable to load contributor portal.'} onRetry={loadOverview} />
      ) : (
        <div className="space-y-8">
          {/* ==============================================================
              1. CONTRIBUTOR DASHBOARD (/contributor/dashboard)
          ============================================================== */}
          {section === 'dashboard' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-5">
                <div className="min-w-0 max-w-xl">
                  <p className="text-xs font-mono text-[#787872]">
                    Saigon Field Scout · {user.displayName}
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111111]">
                    Contributor Dashboard
                  </h2>
                  <p className="mt-1 text-sm text-[#575752]">
                    Track field tasks, moderation outcomes, and strictly separated Points vs.
                    Monetary (DEMO) ledgers.
                  </p>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 self-start sm:self-end">
                  <Link
                    to="/contributor/tasks"
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#FAF9F7] whitespace-nowrap shrink-0"
                  >
                    Open Task Queue
                  </Link>
                  <Link
                    to="/submit-shop"
                    className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap shrink-0"
                  >
                    New Shop Submission
                  </Link>
                </div>
              </div>

              {/* 5 Operational Counters: Active tasks, Assigned campaigns, Completed tasks, Pending reviews, Approved submissions */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  {
                    label: 'Active Tasks',
                    value: dashboardStats.activeTasksCount,
                    sub: 'Accepted, in progress or revision',
                    to: '/contributor/tasks',
                  },
                  {
                    label: 'Assigned Campaigns',
                    value: dashboardStats.assignedCampaignsCount,
                    sub: `of ${data.campaigns.length} active Saigon sprints`,
                    to: '/contributor/campaigns',
                  },
                  {
                    label: 'Completed Tasks',
                    value: dashboardStats.completedTasksCount,
                    sub: 'Approved field verifications',
                    to: '/contributor/tasks',
                  },
                  {
                    label: 'Pending Reviews',
                    value: dashboardStats.pendingReviewsCount,
                    sub: 'Tasks & shops awaiting mod sign-off',
                    to: '/contributor/submissions',
                  },
                  {
                    label: 'Approved Submissions',
                    value: dashboardStats.approvedSubmissionsCount,
                    sub: `of ${data.submissions.length} logged submissions`,
                    to: '/contributor/submissions',
                  },
                ].map((metric) => (
                  <Link
                    key={metric.label}
                    to={metric.to}
                    className="bg-white border border-[#E3E3DD] rounded-xl p-4 hover:border-[#111111] transition-colors flex flex-col justify-between gap-2"
                  >
                    <p className="text-xs text-[#575752]">{metric.label}</p>
                    <p className="font-mono text-2xl font-semibold tabular-nums text-[#111111]">
                      {metric.value}
                    </p>
                    <p className="text-[11px] text-[#787872] leading-snug">{metric.sub}</p>
                  </Link>
                ))}
              </div>

              {/* Strictly Separated Dual Balance Cards: Points vs. Monetary Rewards (DEMO) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                        <Sparkles className="w-3.5 h-3.5" />
                        Points Ledger (Non-Monetary)
                      </span>
                      <Link
                        to="/contributor/rewards"
                        className="text-xs font-medium text-[#111111] underline underline-offset-2 whitespace-nowrap"
                      >
                        View Points Ledger
                      </Link>
                    </div>
                    <p className="font-mono text-3xl font-bold tabular-nums text-[#111111]">
                      {formatNumber(dashboardStats.pointsTotal)} pts
                    </p>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">
                    Reputation &amp; badge progression across {dualLedgers.pointsEntriesCount}{' '}
                    verified entries. Community points cannot be redeemed for cash and are never
                    merged with VND rewards.
                  </p>
                </section>

                <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111]">
                        <Coins className="w-3.5 h-3.5 text-[#C83E2B]" />
                        Monetary Rewards · DEMO
                      </span>
                      <Link
                        to="/contributor/rewards"
                        className="text-xs font-medium text-[#111111] underline underline-offset-2 whitespace-nowrap"
                      >
                        View Monetary Ledger
                      </Link>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <p className="font-mono text-3xl font-bold tabular-nums text-[#111111]">
                        {formatNumber(dashboardStats.monetaryActiveVnd)} VND
                      </p>
                      <span className="font-mono text-xs font-semibold text-[#B45309]">
                        DEMO · Active Pipeline
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">
                    Settled prototype total:{' '}
                    <span className="font-mono tabular-nums font-medium text-[#111111]">
                      {formatNumber(dashboardStats.monetaryPaidVnd)} VND (DEMO)
                    </span>
                    . Prototype payouts always display DEMO and never transfer real funds.
                  </p>
                </section>
              </div>

              {/* Active Tasks & Assigned Campaigns Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-7 bg-white border border-[#E3E3DD] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#EFEFEB] flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold text-[#111111]">
                      Priority Field Tasks
                    </h3>
                    <Link
                      to="/contributor/tasks"
                      className="text-xs font-medium text-[#C83E2B] hover:underline whitespace-nowrap"
                    >
                      Manage all ({data.tasks.length})
                    </Link>
                  </div>
                  <div className="divide-y divide-[#EFEFEB]">
                    {data.tasks.slice(0, 4).map((task) => {
                      const meta = getTaskStateMeta(task.status);
                      return (
                        <div
                          key={task.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <p className="text-xs text-[#575752]">
                              {task.assignedArea} · Due {task.dueDate}
                            </p>
                            <p className="font-display text-base font-semibold text-[#111111]">
                              {task.title}
                            </p>
                            <p className="text-xs font-mono tabular-nums text-[#575752]">
                              <span className="text-[#166534]">+{task.pointsReward} pts</span>
                              {' · '}
                              <span className="text-[#111111]">
                                {formatNumber(task.monetaryRewardVnd)} VND DEMO
                              </span>
                              {' · '}
                              <span className={`font-medium ${meta.toneClass}`}>{meta.label}</span>
                            </p>
                          </div>
                          <Link
                            to={`/contributor/tasks?task=${encodeURIComponent(task.id)}`}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#FAF9F7] whitespace-nowrap self-start sm:self-center"
                          >
                            Open Task
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#EFEFEB] flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold text-[#111111]">
                      Assigned Campaigns
                    </h3>
                    <Link
                      to="/contributor/campaigns"
                      className="text-xs font-medium text-[#111111] hover:underline whitespace-nowrap"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="divide-y divide-[#EFEFEB]">
                    {data.campaigns.map((camp) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (camp.approvedSubmissions / Math.max(1, camp.targetSubmissions)) * 100
                        )
                      );
                      return (
                        <div key={camp.id} className="p-5 space-y-2.5">
                          <div className="flex items-center justify-between text-xs text-[#575752]">
                            <span className="font-mono text-[#111111]">{camp.code}</span>
                            <span>{camp.district}</span>
                          </div>
                          <p className="font-display text-base font-semibold text-[#111111]">
                            {camp.title}
                          </p>
                          <div className="h-1.5 rounded-full bg-[#EFEFEB] overflow-hidden">
                            <div className="h-full bg-[#111111]" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#575752]">
                            <span>
                              +{camp.pointsPerApprovedTask} pts ·{' '}
                              {formatNumber(camp.rewardVndPerApprovedTask)} VND DEMO
                            </span>
                            <Link
                              to={`/contributor/tasks?campaign=${encodeURIComponent(camp.id)}`}
                              className="font-sans font-medium text-[#111111] hover:text-[#C83E2B]"
                            >
                              Tasks
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}

          {/* ==============================================================
              2. CONTRIBUTOR TASKS & TASK DETAIL (/contributor/tasks)
          ============================================================== */}
          {section === 'tasks' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-5">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
                    Field Verification Tasks
                  </h2>
                  <p className="mt-1 text-sm text-[#575752]">
                    Select a Saigon task to accept, start, upload EXIF-stripped evidence, save a
                    draft, submit, edit revisions, or inspect moderator feedback.
                  </p>
                </div>
                {campaignParam && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      searchParams.delete('campaign');
                      setSearchParams(searchParams);
                    }}
                  >
                    Clear Campaign Filter
                  </Button>
                )}
              </div>

              {/* Filter Tabs */}
              <div
                className="flex flex-wrap gap-1.5 p-1 bg-[#EFEFEB] rounded-lg w-fit max-w-full"
                role="tablist"
                aria-label="Filter tasks by status"
              >
                {(
                  [
                    { key: 'all', label: `All (${data.tasks.length})` },
                    {
                      key: 'open',
                      label: `Open (${data.tasks.filter((t) => t.status === 'open').length})`,
                    },
                    {
                      key: 'active',
                      label: `Active (${
                        data.tasks.filter(
                          (t) => t.status === 'accepted' || t.status === 'in_progress'
                        ).length
                      })`,
                    },
                    {
                      key: 'needs_revision',
                      label: `Needs Revision (${
                        data.tasks.filter((t) => t.status === 'needs_revision').length
                      })`,
                    },
                    {
                      key: 'submitted',
                      label: `Submitted (${
                        data.tasks.filter(
                          (t) => t.status === 'submitted' || t.status === 'under_review'
                        ).length
                      })`,
                    },
                    {
                      key: 'completed',
                      label: `Completed (${
                        data.tasks.filter((t) => t.status === 'approved' || t.status === 'rejected')
                          .length
                      })`,
                    },
                  ] as const
                ).map((tab) => {
                  const active = taskFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTaskFilter(tab.key)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#111111] shadow-sm'
                          : 'text-[#575752] hover:text-[#111111]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {filteredTasks.length === 0 ? (
                <EmptyState
                  title="No tasks match this filter"
                  description="Switch status filters or clear the campaign filter to view available Saigon assignments."
                  actionLabel="Show All Tasks"
                  onAction={() => {
                    setTaskFilter('all');
                    if (campaignParam) {
                      searchParams.delete('campaign');
                      setSearchParams(searchParams);
                    }
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Task Queue List */}
                  <div className="lg:col-span-5 space-y-2.5" role="list" aria-label="Task list">
                    {filteredTasks.map((task) => {
                      const meta = getTaskStateMeta(task.status);
                      const isSelected = selectedTask?.id === task.id;
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => {
                            setSelectedTaskId(task.id);
                            const next = new URLSearchParams(searchParams);
                            next.set('task', task.id);
                            setSearchParams(next, { replace: true });
                          }}
                          className={`w-full text-left rounded-xl border p-4 transition-colors space-y-1.5 ${
                            isSelected
                              ? 'bg-white border-[#111111] ring-1 ring-[#111111]'
                              : 'bg-white border-[#E3E3DD] hover:border-[#9E9E95]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-[#787872]">
                              {task.district} · Due {task.dueDate}
                            </span>
                            <span className={`font-medium whitespace-nowrap ${meta.toneClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="font-display text-base font-semibold text-[#111111]">
                            {task.title}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-[#575752]">
                            <span className="text-[#166534]">+{task.pointsReward} pts</span>
                            {' · '}
                            <span className="text-[#111111]">
                              {formatNumber(task.monetaryRewardVnd)} VND DEMO
                            </span>
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Selected Task Detail */}
                  <div className="lg:col-span-7">
                    {selectedTask && (
                      <TaskDetailPanel
                        task={selectedTask}
                        onTaskUpdated={handleTaskUpdated}
                      />
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ==============================================================
              3. SUBMISSIONS & ALL 5 ADMIN REVIEW STATES (/contributor/submissions)
          ============================================================== */}
          {section === 'submissions' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E3DD] pb-5">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
                    My Submissions &amp; Review States
                  </h2>
                  <p className="mt-1 text-sm text-[#575752]">
                    Every shop submission moves through 5 transparent moderation states with clear
                    reviewer feedback and anti-self-approval checks.
                  </p>
                </div>
                <Link
                  to="/submit-shop"
                  className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap self-start sm:self-auto"
                >
                  Submit New Shop
                </Link>
              </div>

              {/* Filter Bar for all 5 Admin Review States */}
              <div
                className="flex flex-wrap gap-1.5 p-1 bg-[#EFEFEB] rounded-lg w-fit max-w-full"
                role="tablist"
                aria-label="Filter submissions by admin review state"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === 'all'}
                  onClick={() => setReviewFilter('all')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    reviewFilter === 'all'
                      ? 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#575752] hover:text-[#111111]'
                  }`}
                >
                  All ({data.submissions.length})
                </button>
                {ALL_ADMIN_REVIEW_STATES.map((stateKey) => {
                  const meta = getReviewStateMeta(stateKey);
                  const count = data.submissions.filter((s) => s.status === stateKey).length;
                  const active = reviewFilter === stateKey;
                  return (
                    <button
                      key={stateKey}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setReviewFilter(stateKey)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#111111] shadow-sm'
                          : 'text-[#575752] hover:text-[#111111]'
                      }`}
                    >
                      {meta.label} ({count})
                    </button>
                  );
                })}
              </div>

              {filteredSubmissions.length === 0 ? (
                <EmptyState
                  title="No submissions in this review state"
                  description="Switch review state tabs or submit a new Ho Chi Minh City boutique."
                  actionLabel="Show All Submissions"
                  onAction={() => setReviewFilter('all')}
                />
              ) : (
                <div className="space-y-4">
                  {filteredSubmissions.map((sub) => {
                    const meta = getReviewStateMeta(sub.status);
                    const feedbackOpen = expandedFeedbackIds[sub.id] ?? true;
                    const isRevising = revisingSubId === sub.id;

                    return (
                      <article
                        key={sub.id}
                        className="bg-white border border-[#E3E3DD] rounded-xl p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                          <span className="font-mono">
                            {sub.id} · {sub.categorySlug} · {formatShortDate(sub.createdAt)}
                          </span>
                          <span className={`font-semibold ${meta.toneClass}`}>
                            Review State: {meta.label}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-display text-xl font-bold text-[#111111]">
                            {sub.shopName}
                          </h3>
                          <p className="text-sm text-[#575752]">
                            {sub.address} ·{' '}
                            <span className="font-mono tabular-nums text-[#111111]">
                              {formatVndRange(sub.priceMinVnd, sub.priceMaxVnd)}
                            </span>
                          </p>
                          <p className="text-sm text-[#111111] pt-1 leading-relaxed whitespace-pre-line">
                            {sub.notes}
                          </p>
                        </div>

                        {/* Feedback Section (Always provides state-appropriate guidance) */}
                        {feedbackOpen && (
                          <div
                            className={`rounded-lg border p-4 space-y-1.5 text-sm ${
                              sub.status === 'needs_changes'
                                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                                : sub.status === 'approved'
                                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                                  : sub.status === 'rejected'
                                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                                    : 'border-[#E3E3DD] bg-[#FAF9F7] text-[#111111]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                              <span>Moderator Feedback · {meta.label}</span>
                              {sub.reviewedBy && (
                                <span className="font-mono">Reviewed by {sub.reviewedBy}</span>
                              )}
                            </div>
                            <p className="leading-relaxed">
                              {sub.reviewNote ?? meta.defaultFeedback}
                            </p>
                            <p className="text-xs opacity-85 pt-0.5">Next step: {meta.nextStep}</p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-expanded={feedbackOpen}
                            onClick={() =>
                              setExpandedFeedbackIds((prev) => ({
                                ...prev,
                                [sub.id]: !feedbackOpen,
                              }))
                            }
                            className="gap-1.5 border border-[#E3E3DD]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {feedbackOpen ? 'Hide Feedback' : 'View Feedback'}
                          </Button>

                          {sub.status === 'needs_changes' && !isRevising && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                setRevisingSubId(sub.id);
                                setRevisionNote('');
                              }}
                              className="gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Revise &amp; Resubmit
                            </Button>
                          )}
                        </div>

                        {isRevising && (
                          <div className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] p-4 space-y-3">
                            <label
                              htmlFor={`revise-note-${sub.id}`}
                              className="block text-xs font-medium text-[#111111]"
                            >
                              Add requested revision details for {sub.shopName}
                            </label>
                            <textarea
                              id={`revise-note-${sub.id}`}
                              rows={3}
                              value={revisionNote}
                              onChange={(e) => setRevisionNote(e.target.value)}
                              placeholder="e.g. Confirmed motorbike parking inside courtyard and attached daylight sign photo..."
                              className="w-full px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                            />
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setRevisingSubId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleSubmissionRevision(sub.id)}
                              >
                                Submit Revision
                              </Button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ==============================================================
              4. STRICTLY SEPARATED DUAL REWARD LEDGERS (/contributor/rewards)
          ============================================================== */}
          {section === 'rewards' && (
            <div className="space-y-8">
              <div className="border-b border-[#E3E3DD] pb-5 space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
                  Points &amp; Monetary Reward Ledgers
                </h2>
                <p className="text-sm text-[#575752]">
                  Community Points and Campaign Monetary Rewards are audited in two permanently
                  separate ledgers and are never merged into a single balance.
                </p>
              </div>

              {/* Mandatory DEMO Prototype Payment Disclosure */}
              <div
                className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-start gap-3 text-sm text-[#92400E]"
                role="note"
              >
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309]" />
                <div>
                  <p className="font-semibold text-[#78350F]">
                    DEMO Prototype Payouts — Separate Dual-Ledger Policy
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed">
                    Every monetary figure and payout state below is labeled{' '}
                    <strong className="font-mono">DEMO</strong> for UI/UX validation. No real bank
                    payouts or e-wallet balances exist in this prototype. Community Points are
                    non-monetary reputation units only.
                  </p>
                </div>
              </div>

              {/* LEDGER 1: POINTS LEDGER (NON-MONETARY) */}
              <section
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
                aria-label="Points Ledger (Non-Monetary)"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFEFEB] pb-4">
                  <div>
                    <p className="text-xs font-mono text-[#787872]">
                      01. Points Ledger · contributor_points_ledger
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#111111]">
                      Community Points (Non-Monetary)
                    </h3>
                    <p className="mt-1 text-xs text-[#575752]">
                      Tracks scout reputation, badges, and leaderboard eligibility. Never converted
                      to VND or combined with monetary payouts.
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#787872]">Total Reputation Points</p>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#166534]">
                      {formatNumber(dualLedgers.pointsTotal)} pts
                    </p>
                  </div>
                </div>

                {data.pointsLedger.length === 0 ? (
                  <EmptyState
                    title="No points recorded yet"
                    description="Complete field tasks or approved shop submissions to earn community points."
                  />
                ) : (
                  <div className="divide-y divide-[#EFEFEB]">
                    {data.pointsLedger.map((entry) => (
                      <div
                        key={entry.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#111111]">{entry.reason}</p>
                          <p className="text-xs text-[#787872] font-mono">
                            {entry.id} · {entry.referenceType} · {formatShortDate(entry.createdAt)}
                          </p>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[#166534] whitespace-nowrap">
                          +{entry.deltaPoints} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* LEDGER 2: MONETARY REWARD LEDGER (DEMO) */}
              <section
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
                aria-label="Monetary Reward Ledger (DEMO)"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFEFEB] pb-4">
                  <div>
                    <p className="text-xs font-mono text-[#787872]">
                      02. Monetary Reward Ledger · contributor_reward_ledger · DEMO
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#111111]">
                      Campaign Monetary Rewards (DEMO)
                    </h3>
                    <p className="mt-1 text-xs text-[#575752]">
                      Audits campaign-funded task payouts across all 6 settlement states. Strictly
                      separate from Community Points.
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#787872]">Active Pipeline (Pending + Approved + Payable)</p>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#111111]">
                      {formatNumber(dualLedgers.monetaryActiveVnd)} VND{' '}
                      <span className="text-sm font-semibold text-[#B45309]">DEMO</span>
                    </p>
                  </div>
                </div>

                {/* 6-State Breakdown Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {ALL_REWARD_STATES.map((stateKey) => {
                    const meta = getRewardStateMeta(stateKey);
                    const total = dualLedgers.monetaryByState[stateKey];
                    const count = dualLedgers.monetaryCountsByState[stateKey];
                    const selected = rewardStateFilter === stateKey;
                    return (
                      <button
                        key={stateKey}
                        type="button"
                        onClick={() =>
                          setRewardStateFilter((prev) => (prev === stateKey ? 'all' : stateKey))
                        }
                        aria-pressed={selected}
                        className={`text-left rounded-lg border p-3 transition-colors space-y-1 ${
                          selected
                            ? 'border-[#111111] bg-[#FAF9F7] ring-1 ring-[#111111]'
                            : 'border-[#EFEFEB] bg-[#FAF9F7]/60 hover:border-[#9E9E95]'
                        }`}
                      >
                        <p className={`text-xs font-semibold ${meta.toneClass}`}>
                          {meta.label} ({count})
                        </p>
                        <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                          {formatNumber(total)} VND
                        </p>
                        <p className="font-mono text-[10px] text-[#787872]">DEMO</p>
                      </button>
                    );
                  })}
                </div>

                {/* Filter Bar */}
                <div
                  className="flex flex-wrap gap-1.5 p-1 bg-[#EFEFEB] rounded-lg w-fit max-w-full"
                  role="tablist"
                  aria-label="Filter monetary rewards by state"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rewardStateFilter === 'all'}
                    onClick={() => setRewardStateFilter('all')}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      rewardStateFilter === 'all'
                        ? 'bg-white text-[#111111] shadow-sm'
                        : 'text-[#575752] hover:text-[#111111]'
                    }`}
                  >
                    All States ({data.rewardLedger.length})
                  </button>
                  {ALL_REWARD_STATES.map((stateKey) => {
                    const meta = getRewardStateMeta(stateKey);
                    const active = rewardStateFilter === stateKey;
                    return (
                      <button
                        key={stateKey}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setRewardStateFilter(stateKey)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#111111] shadow-sm'
                            : 'text-[#575752] hover:text-[#111111]'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                {/* Entries Table/List */}
                {filteredRewards.length === 0 ? (
                  <EmptyState
                    title="No monetary entries in this state"
                    description="Select All States to inspect the complete DEMO monetary reward audit trail."
                  />
                ) : (
                  <div className="divide-y divide-[#EFEFEB]">
                    {filteredRewards.map((entry) => {
                      const meta = getRewardStateMeta(entry.status);
                      return (
                        <div key={entry.id} className="py-4 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span className="font-mono text-base font-semibold tabular-nums text-[#111111]">
                                {formatNumber(entry.amountVnd)} VND · DEMO
                              </span>
                              <span className="text-xs font-mono text-[#787872]">
                                {entry.campaignCode ?? entry.campaignId} ·{' '}
                                {formatShortDate(entry.createdAt)}
                              </span>
                            </div>
                            <span className={`text-xs font-semibold ${meta.toneClass}`}>
                              State: {meta.label}
                            </span>
                          </div>
                          <p className="text-sm text-[#575752]">{entry.note}</p>
                          <p className="text-xs text-[#787872]">{meta.description}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ==============================================================
              5. CAMPAIGNS (/contributor/campaigns)
          ============================================================== */}
          {section === 'campaigns' && (
            <section className="space-y-6">
              <div className="border-b border-[#E3E3DD] pb-5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
                  Saigon Data Collection Campaigns
                </h2>
                <p className="mt-1 text-sm text-[#575752]">
                  Structured Ho Chi Minh City verification sprints with transparent Points and
                  DEMO Monetary budgets.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                {data.campaigns.map((camp) => {
                  const pct = Math.min(
                    100,
                    Math.round(
                      (camp.approvedSubmissions / Math.max(1, camp.targetSubmissions)) * 100
                    )
                  );
                  const campaignTasks = data.tasks.filter((t) => t.campaignId === camp.id);
                  const assignedHere = campaignTasks.some((t) => t.status !== 'open');

                  return (
                    <article
                      key={camp.id}
                      className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-mono text-[#111111]">{camp.code}</span>
                        <span>
                          {assignedHere ? 'Assigned · ' : ''}
                          {camp.district} · Ends {camp.endsAt}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-bold text-[#111111]">
                          {camp.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-[#575752] leading-relaxed">
                          {camp.description}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-mono tabular-nums text-[#575752]">
                          <span>Approved submissions</span>
                          <span className="text-[#111111]">
                            {camp.approvedSubmissions} / {camp.targetSubmissions} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#EFEFEB] overflow-hidden">
                          <div className="h-full bg-[#111111]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      <dl className="pt-3 border-t border-[#EFEFEB] space-y-1.5 text-xs font-mono tabular-nums">
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#575752] font-sans">Points per approved task</dt>
                          <dd className="text-[#166534] font-semibold">
                            +{camp.pointsPerApprovedTask} pts (Non-Monetary)
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#575752] font-sans">Monetary reward per task</dt>
                          <dd className="text-[#111111] font-semibold">
                            {formatNumber(camp.rewardVndPerApprovedTask)} VND · DEMO
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#575752] font-sans">Campaign budget committed / cap</dt>
                          <dd className="text-[#111111]">
                            {formatNumber(camp.committedVnd)} / {formatNumber(camp.budgetCapVnd)}{' '}
                            VND · DEMO
                          </dd>
                        </div>
                      </dl>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#575752]">
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          {campaignTasks.length} field tasks available
                        </span>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            navigate(`/contributor/tasks?campaign=${encodeURIComponent(camp.id)}`)
                          }
                          className="gap-1.5"
                        >
                          View Campaign Tasks
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </PortalLayout>
  );
}
