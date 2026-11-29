import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { api, type BusinessOverviewResponse } from '../../services/api';
import { BusinessClaimView } from './BusinessClaimView';
import { BusinessDashboardView, BusinessAnalyticsView } from './BusinessDashboardAndAnalytics';
import { BusinessDealManager } from './BusinessDealManager';
import { BusinessProfileEditor } from './BusinessProfileEditor';

const BUSINESS_NAV = [
  { to: '/business/dashboard', label: 'Dashboard' },
  { to: '/business/claim', label: 'Claim Shop' },
  { to: '/business/profile', label: 'Profile Editor' },
  { to: '/business/deals', label: 'Deal Manager' },
  { to: '/business/analytics', label: 'Analytics (DEMO)' },
];

export function BusinessPortalPage({
  section,
}: {
  section: 'claim' | 'dashboard' | 'profile' | 'deals' | 'analytics';
}) {
  const { user, demoSimulationAllowed, setDemoRole, reloadCatalog } = useAppState();
  const { pushToast } = useToast();

  const [overview, setOverview] = useState<BusinessOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canWrite = user.role === 'shop_owner' || user.role === 'admin';

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getBusinessOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Shop Owner Portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadOverview(), reloadCatalog()]);
  }, [loadOverview, reloadCatalog]);

  const handleSwitchOwnerRole = () => {
    const ok = setDemoRole('shop_owner');
    if (ok) {
      pushToast('Switched to Shop Owner (DEMO) preview role.', 'success');
    } else {
      pushToast('Demo role simulation is disabled in this environment.', 'error');
    }
  };

  return (
    <PortalLayout
      portalTitle="Shop Owner Portal"
      portalSubtitle="Verified Storefronts, Profile Editor, Demo Drops & Analytics"
      navItems={BUSINESS_NAV}
    >
      {!canWrite && section !== 'claim' && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#92400E]">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Viewing in read-only mode as <span className="font-semibold">{user.role}</span>.
              Switch to the <span className="font-semibold">Shop Owner (DEMO)</span> role to edit
              storefront profiles and manage demo deals.
            </p>
          </div>
          {demoSimulationAllowed && (
            <Button type="button" size="sm" onClick={handleSwitchOwnerRole}>
              Switch to Shop Owner Role
            </Button>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-4" aria-label="Loading Shop Owner Portal…">
          <SkeletonBlock className="h-10 w-64" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="h-24 w-full" />
          </div>
          <SkeletonBlock className="h-56 w-full" />
        </div>
      ) : error || !overview ? (
        <ErrorState
          title="Unable to load Shop Owner Portal"
          message={error ?? 'No business data returned.'}
          onRetry={() => void loadOverview()}
        />
      ) : (
        <>
          {section === 'dashboard' && <BusinessDashboardView data={overview} />}

          {section === 'claim' && (
            <BusinessClaimView
              allShops={overview.allShops}
              claims={overview.claims}
              onClaimsUpdated={handleRefreshAll}
            />
          )}

          {section === 'profile' && (
            <BusinessProfileEditor
              managedShops={overview.managedShops}
              actorRole={user.role}
              actorName={user.displayName}
              canWrite={canWrite}
              onProfileSaved={handleRefreshAll}
            />
          )}

          {section === 'deals' && (
            <BusinessDealManager
              managedShops={overview.managedShops}
              deals={overview.deals}
              actorRole={user.role}
              canWrite={canWrite}
              onDealsUpdated={handleRefreshAll}
            />
          )}

          {section === 'analytics' && <BusinessAnalyticsView data={overview} />}
        </>
      )}
    </PortalLayout>
  );
}
