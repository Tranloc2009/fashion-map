import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Info, LocateFixed, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { CheckinCard } from '../../components/community/CheckinCard';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  filterAndSortCheckins,
  type CheckinFeedTab,
  type GpsPermissionState,
} from '../../lib/checkinEngine';
import { HCMC_CENTER } from '../../lib/mapEngine';
import { api } from '../../services/api';
import type { Checkin } from '../../types/domain';

const FEED_TABS: Array<{ id: CheckinFeedTab; label: string }> = [
  { id: 'latest', label: 'Latest' },
  { id: 'popular', label: 'Popular' },
  { id: 'nearby', label: 'Nearby' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'local-brand', label: 'Local Brand' },
];

export function CheckinsFeedPage() {
  const navigate = useNavigate();
  const { shopBySlugMap, preferences } = useAppState();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const activePostId = searchParams.get('post');
  const initialTabParam = searchParams.get('tab') as CheckinFeedTab | null;
  const [activeTab, setActiveTab] = useState<CheckinFeedTab>(
    initialTabParam && FEED_TABS.some((t) => t.id === initialTabParam) ? initialTabParam : 'latest'
  );
  const [methodFilter, setMethodFilter] = useState<'all' | 'gps' | 'community'>('all');
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Nearby permission state (only requested when user opts in)
  const [nearbyState, setNearbyState] = useState<GpsPermissionState>(
    preferences.location.permission === 'granted' ? 'idle' : 'idle'
  );
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load check-ins.'))
      .finally(() => setLoading(false));
  }, []);

  const requestNearbyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyState('unavailable');
      pushToast('Browser geolocation is unavailable on this device.', 'neutral');
      return;
    }
    setNearbyState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setNearbyState('granted');
        pushToast('Sorting Saigon check-ins by nearest boutique', 'success');
      },
      (err) => {
        setNearbyState(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60_000 }
    );
  };

  const handleSelectTab = (tab: CheckinFeedTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === 'latest') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  };

  const visibleItems = useMemo(
    () =>
      filterAndSortCheckins(checkins, {
        tab: activeTab,
        methodFilter,
        shopBySlugMap,
        userCoords,
        activePostId,
      }),
    [checkins, activeTab, methodFilter, shopBySlugMap, userCoords, activePostId]
  );

  const handleCheckinUpdated = (updated: Checkin) => {
    setCheckins((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Editorial Header */}
        <div className="border-b border-[#E3E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#C83E2B]">Community Field Log</p>
            <h1 className="mt-1 font-display text-3xl lg:text-4xl font-bold text-[#111111] text-balance">
              Saigon Check-ins
            </h1>
            <p className="mt-2 text-sm text-[#575752] max-w-2xl leading-relaxed">
              Rack updates, restock notes, and alleyway entrance cues shared by Ho Chi Minh City
              shoppers. Public discovery never requires an account.
            </p>
          </div>
          <Link
            to="/checkin/create"
            data-control="CHECKIN-OPEN-COMPOSER"
            className="min-h-[44px] px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-end"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Check-in
          </Link>
        </div>

        {/* Prototype & Privacy Transparency Strip */}
        <div className="rounded-xl border border-[#E3E3DD] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#575752]">
          <div className="flex items-start sm:items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#111111] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong className="text-[#111111]">Privacy &amp; Demo Preview:</strong> Exact GPS
              coordinates are never published in public posts, uploaded photos have EXIF metadata
              stripped, and engagement counts reflect starter examples plus your local session only.
            </span>
          </div>
          <Link
            to="/profile/checkins"
            className="font-medium text-[#111111] hover:text-[#C83E2B] underline underline-offset-4 whitespace-nowrap"
          >
            My Check-ins
          </Link>
        </div>

        {/* Feed Tabs (Latest, Popular, Nearby, Vintage, Streetwear, Local Brand) + Method Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Check-in feed views"
            className="flex items-center gap-1 p-1 rounded-lg bg-[#EFEFEB] overflow-x-auto max-w-full"
          >
            {FEED_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-feed-tab={tab.id}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`min-h-[40px] sm:min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#111111] text-[#F7F7F5]'
                      : 'text-[#575752] hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Filter check-ins by method"
            className="flex flex-wrap items-center gap-1.5 text-xs"
          >
            {(
              [
                { value: 'all', label: 'All methods' },
                { value: 'gps', label: 'GPS (Simulated)' },
                { value: 'community', label: 'Community Unverified' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={methodFilter === opt.value}
                onClick={() => setMethodFilter(opt.value)}
                className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  methodFilter === opt.value
                    ? 'bg-white border border-[#111111] text-[#111111]'
                    : 'text-[#575752] border border-transparent hover:bg-[#EFEFEB]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nearby Location Permission State */}
        {activeTab === 'nearby' && !userCoords && (
          <section
            data-testid="nearby-permission-panel"
            className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <LocateFixed className="h-5 w-5 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  {nearbyState === 'denied'
                    ? 'Location permission denied'
                    : nearbyState === 'unavailable'
                      ? 'Location unavailable right now'
                      : 'Enable location to sort Nearby check-ins'}
                </h2>
                <p className="text-sm text-[#575752] leading-relaxed max-w-2xl">
                  {nearbyState === 'denied'
                    ? 'Your browser declined location access. You can retry after allowing location in browser settings, preview using District 1 center, or return to the Latest feed.'
                    : 'Nearby only activates when browser location data is available. Your coordinates stay in your browser to compute shop distances and are never shared publicly.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                size="sm"
                loading={nearbyState === 'loading'}
                onClick={requestNearbyLocation}
              >
                {nearbyState === 'denied' || nearbyState === 'unavailable' ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry location
                  </>
                ) : (
                  <>
                    <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    Use my location
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setUserCoords(HCMC_CENTER);
                  setNearbyState('granted');
                  pushToast('Previewing Nearby feed from central District 1 (Demo)', 'neutral');
                }}
              >
                Preview from District 1 Center (Demo)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleSelectTab('latest')}
              >
                View Latest instead
              </Button>
            </div>
          </section>
        )}

        {activeTab === 'nearby' && userCoords && (
          <div className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#111111]" aria-hidden="true" />
              Showing public Saigon check-ins sorted by nearest boutique (your coordinates stay private on-device).
            </span>
            <button
              type="button"
              onClick={() => {
                setUserCoords(null);
                setNearbyState('idle');
              }}
              className="font-medium text-[#111111] underline underline-offset-4 cursor-pointer"
            >
              Clear location
            </button>
          </div>
        )}

        {/* Feed Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SkeletonBlock className="h-80" />
            <SkeletonBlock className="h-80" />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : activeTab === 'nearby' && !userCoords ? null : visibleItems.length === 0 ? (
          <EmptyState
            title="No check-ins match this view yet"
            description="Be the first Saigon shopper to share a restock sighting or fit note in this category."
            actionLabel="Create Check-in"
            onAction={() => navigate('/checkin/create')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {visibleItems.map(({ checkin, shop, distanceKm }) => (
              <CheckinCard
                key={checkin.id}
                checkin={checkin}
                shop={shop}
                distanceKm={activeTab === 'nearby' ? distanceKm : null}
                isHighlighted={activePostId === checkin.id}
                onUpdated={handleCheckinUpdated}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
