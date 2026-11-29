import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  canPerformAdminMutation,
  computeCampaignBudgetStatus,
  getDataQualityCategoryMeta,
} from '../../lib/adminEngine';
import { formatNumber } from '../../lib/formatters';
import { api, type AdminOverviewResponse, type HealthStatus } from '../../services/api';
import { AdminCampaignsView, AdminTasksView } from './AdminCampaignsAndTasks';
import {
  AdminApplicationsView,
  AdminContributorsView,
  AdminInvitationsView,
  AdminUsersView,
} from './AdminContributorsAndInvites';
import {
  AdminCheckinsView,
  AdminReportsView,
  AdminReviewsView,
  AdminSubmissionsView,
} from './AdminModerationViews';
import {
  AdminDataQualityView,
  AdminPayoutsView,
  AdminRewardsView,
} from './AdminRewardsAndQuality';
import { AdminShopManager } from './AdminShopManager';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard' },
  { to: '/admin/shops', label: 'Shops' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/contributors', label: 'Contributors' },
  { to: '/admin/applications', label: 'Applications' },
  { to: '/admin/invitations', label: 'Invitations' },
  { to: '/admin/campaigns', label: 'Campaigns' },
  { to: '/admin/tasks', label: 'Tasks' },
  { to: '/admin/submissions', label: 'Submissions' },
  { to: '/admin/checkins', label: 'Check-ins' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/rewards', label: 'Rewards' },
  { to: '/admin/payouts', label: 'Payouts (DEMO)' },
  { to: '/admin/data-quality', label: 'Data Quality' },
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

export function AdminPortalPage({ section }: { section: AdminSection }) {
  const { user, demoSimulationAllowed, setDemoRole } = useAppState();
  const { pushToast } = useToast();

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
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

  const isStaff = user.role === 'admin' || user.role === 'moderator';
  const canWrite = canPerformAdminMutation(
    user.role,
    demoSimulationAllowed && health?.demoRoleSimulationAllowed !== false
  );

  return (
    <PortalLayout
      portalTitle="Admin Control Center"
      portalSubtitle="Operations, Moderation & Ledger Governance"
      navItems={ADMIN_NAV}
    >
      {!isStaff && (
        <div className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#92400E]">
          <span>
            {demoSimulationAllowed
              ? `Viewing in ${user.role} preview mode. Admin mutations require Admin or Moderator role.`
              : 'Admin write actions require verified staff authentication. Demo admin simulation is disabled in production.'}
          </span>
          {demoSimulationAllowed && (
            <Button
              size="sm"
              variant="secondary"
              data-testid="switch-admin-role-btn"
              onClick={() => {
                const ok = setDemoRole('admin');
                if (ok) pushToast('Switched to Demo Admin role');
              }}
            >
              Switch to Admin Role
            </Button>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-64" />
        </div>
      ) : error || !overview ? (
        <ErrorState message={error ?? 'Failed to load admin overview.'} onRetry={loadAdmin} />
      ) : (
        <div className="space-y-8">
          {section === 'overview' && (
            <AdminDashboardView overview={overview} />
          )}

          {section === 'shops' && (
            <AdminShopManager
              shops={overview.shops}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'users' && <AdminUsersView users={overview.users} />}

          {section === 'contributors' && (
            <AdminContributorsView
              contributors={overview.contributors}
              campaigns={overview.campaigns}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'applications' && (
            <AdminApplicationsView
              applications={overview.applications}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'invitations' && (
            <AdminInvitationsView
              invitations={overview.invitations}
              campaigns={overview.campaigns}
              canWrite={canWrite}
              actorRole={user.role}
              actorName={user.displayName}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'campaigns' && (
            <AdminCampaignsView
              campaigns={overview.campaigns}
              contributors={overview.contributors}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'tasks' && (
            <AdminTasksView
              tasks={overview.tasks}
              campaigns={overview.campaigns}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'submissions' && (
            <AdminSubmissionsView
              submissions={overview.submissions}
              reviewerId={user.id}
              reviewerRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'checkins' && (
            <AdminCheckinsView
              checkins={overview.checkins}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'reviews' && (
            <AdminReviewsView
              reviews={overview.reviews}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'reports' && (
            <AdminReportsView
              reports={overview.reports}
              canWrite={canWrite}
              actorRole={user.role}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'rewards' && (
            <AdminRewardsView
              pointsLedger={overview.pointsLedger}
              rewardLedger={overview.rewardLedger}
              financialAuditLog={overview.financialAuditLog}
              canWrite={canWrite}
              actorRole={user.role}
              actorName={user.displayName}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'payouts' && (
            <AdminPayoutsView
              rewardLedger={overview.rewardLedger}
              payoutBatches={overview.payoutBatches}
              canWrite={canWrite}
              actorRole={user.role}
              actorName={user.displayName}
              onRefresh={loadAdmin}
            />
          )}

          {section === 'data-quality' && (
            <AdminDataQualityView issues={overview.dataQualityIssues} />
          )}

          {section === 'settings' && (
            <AdminSettingsView
              health={health}
              demoSimulationAllowed={demoSimulationAllowed}
            />
          )}
        </div>
      )}
    </PortalLayout>
  );
}

function AdminDashboardView({ overview }: { overview: AdminOverviewResponse }) {
  const { metrics } = overview;
  const budgetPct = Math.round(
    (metrics.rewardBudgetCommittedVnd / Math.max(1, metrics.rewardBudgetCapVnd)) * 100
  );

  const kpis = [
    { label: 'Total Shops', value: String(metrics.totalShops), to: '/admin/shops' },
    { label: 'Verified Shops', value: String(metrics.verifiedShops), to: '/admin/shops' },
    {
      label: 'Pending Submissions',
      value: String(metrics.pendingSubmissions),
      to: '/admin/submissions',
    },
    { label: 'Active Campaigns', value: String(metrics.activeCampaigns), to: '/admin/campaigns' },
    { label: 'Contributors', value: String(metrics.contributorsCount), to: '/admin/contributors' },
    { label: 'Check-ins', value: String(metrics.totalCheckins), to: '/admin/checkins' },
    { label: 'Reports', value: String(metrics.openReportsCount), to: '/admin/reports' },
    {
      label: 'Reward Budget (DEMO)',
      value: `${(metrics.rewardBudgetCommittedVnd / 1_000_000).toFixed(1)}M / ${(metrics.rewardBudgetCapVnd / 1_000_000).toFixed(1)}M VND`,
      sub: `${budgetPct}% committed · ${formatNumber(metrics.rewardBudgetCommittedVnd)} VND DEMO`,
      to: '/admin/rewards',
    },
  ];

  const budgetWarnings = overview.campaigns
    .map((camp) => ({ camp, status: computeCampaignBudgetStatus(camp) }))
    .filter((item) => item.status.level !== 'healthy');

  const highSeverityIssues = overview.dataQualityIssues.slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E3E3DD] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Ho Chi Minh City Operations Dashboard
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            All figures below are clearly identified <strong>Demo Mode statistics</strong> computed
            from the live in-memory prototype directory. No production database or real payments are
            connected.
          </p>
        </div>
        <span className="font-mono text-xs text-[#92400E] whitespace-nowrap">
          Demo statistics active
        </span>
      </div>

      {/* All 8 Required Dashboard KPIs */}
      <div
        data-testid="admin-kpi-grid"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="bg-white border border-[#E3E3DD] rounded-xl p-4 hover:border-[#111111] transition-colors flex flex-col justify-start"
          >
            <p className="text-xs text-[#575752]">{kpi.label}</p>
            <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#111111] whitespace-nowrap">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-[#73736C] truncate">{kpi.sub ?? 'Demo snapshot'}</p>
          </Link>
        ))}
      </div>

      {/* Operational Triage Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Campaign Budget Warnings */}
        <section className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#111111]">
              Campaign Budget Alerts (DEMO)
            </h3>
            <Link
              to="/admin/campaigns"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:text-[#C83E2B]"
            >
              Manage campaigns
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {budgetWarnings.length === 0 ? (
            <p className="text-sm text-[#575752]">
              All active campaigns are within healthy budget thresholds (&lt;75% DEMO committed).
            </p>
          ) : (
            <div className="space-y-3">
              {budgetWarnings.map(({ camp, status }) => (
                <div
                  key={camp.id}
                  className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] space-y-1"
                >
                  <p className="font-semibold text-[#111111] flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                    {camp.code} · {camp.title} ({status.utilizationPct}%)
                  </p>
                  <p>{status.warningMessage}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Data Quality Watchlist */}
        <section className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#111111]">
              Data Quality Watchlist ({overview.dataQualityIssues.length})
            </h3>
            <Link
              to="/admin/data-quality"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:text-[#C83E2B]"
            >
              Inspect all 6 checks
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="divide-y divide-[#EFEFEB]">
            {highSeverityIssues.map((dq) => (
              <div key={dq.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#111111]">
                    {dq.shopName} ·{' '}
                    <span className="text-[#575752]">
                      {getDataQualityCategoryMeta(dq.category).label}
                    </span>
                  </p>
                  <p className="text-[#575752] mt-0.5 line-clamp-1">{dq.issue}</p>
                </div>
                <Link
                  to={dq.adminEditHref}
                  className="font-medium text-[#111111] underline hover:text-[#C83E2B] whitespace-nowrap shrink-0"
                >
                  Fix
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function AdminSettingsView({
  health,
  demoSimulationAllowed,
}: {
  health: HealthStatus | null;
  demoSimulationAllowed: boolean;
}) {
  return (
    <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
      <div>
        <h2 className="font-display text-xl font-bold text-[#111111]">
          Platform Settings &amp; Integration Governance
        </h2>
        <p className="mt-1 text-xs text-[#575752]">
          External Supabase, Geoapify, and banking payout APIs remain decoupled and paused during
          the UI/UX prototype phase.
        </p>
      </div>
      <dl className="divide-y divide-[#EFEFEB] text-sm">
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Runtime Environment</dt>
          <dd className="font-mono text-[#111111]">{health?.environment ?? 'development'}</dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">External Integrations</dt>
          <dd className="font-mono text-[#111111]">
            {health?.externalIntegrationsPaused !== false
              ? 'Paused (UI/UX Demo Mode)'
              : 'Active'}
          </dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Supabase Persistence</dt>
          <dd className="font-mono text-[#111111]">
            {health?.supabaseConfigured ? 'Connected' : 'Paused · Demo Data Active'}
          </dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Map Provider</dt>
          <dd className="font-mono text-[#111111]">
            {health?.mapProvider === 'geoapify'
              ? 'Geoapify Vector Tiles'
              : 'CARTO Positron · Demo Map'}
          </dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Real Payment Transfers</dt>
          <dd className="font-mono text-[#111111]">Disabled (Manual DEMO Simulation Only)</dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Anti-Self-Approval Policy</dt>
          <dd className="font-mono text-[#111111]">Enforced (reviewer_id ≠ submitted_by)</dd>
        </div>
        <div className="py-3 flex justify-between gap-4">
          <dt className="text-[#575752]">Demo Admin Role Simulation</dt>
          <dd className="font-mono text-[#111111]">
            {demoSimulationAllowed && health?.demoRoleSimulationAllowed !== false
              ? 'Allowed (Dev/Preview Only)'
              : 'Blocked (Production Policy)'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
