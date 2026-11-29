import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, Heart, MapPin, Navigation, Route as RouteIcon } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import {
  EmptyState,
  ErrorState,
  FilterButtonGroup,
  SkeletonBlock,
} from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { buildExternalDirectionsUrl } from '../../lib/mapEngine';
import { formatNumber, formatShortDate } from '../../lib/formatters';
import { shopSubmissionSchema } from '../../lib/validators';
import { api } from '../../services/api';
import type {
  Campaign,
  Checkin,
  Collection,
  Deal,
  ShopCategorySlug,
  ShoppingRoute,
} from '../../types/domain';

export function CollectionsPage() {
  const { shops } = useAppState();
  const [searchParams] = useSearchParams();
  const activeSlug = searchParams.get('slug');
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCollections()
      .then((res) => setCollections(res.collections))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load collections'))
      .finally(() => setLoading(false));
  }, []);

  const orderedCollections = activeSlug
    ? [
        ...collections.filter((c) => c.slug === activeSlug),
        ...collections.filter((c) => c.slug !== activeSlug),
      ]
    : collections;

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#575752]">Curated Lists</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">Collections</h1>
            <p className="mt-2 text-sm text-[#575752]">
              Editorial and community-curated lists across Ho Chi Minh City’s fashion scene.
            </p>
          </div>
          <Link
            to="/profile/collections"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] whitespace-nowrap transition-colors"
          >
            Manage my personal lists
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SkeletonBlock className="h-56" />
            <SkeletonBlock className="h-56" />
            <SkeletonBlock className="h-56" />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : orderedCollections.length === 0 ? (
          <EmptyState title="No public collections yet" description="Check back soon for new Saigon curation lists." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {orderedCollections.map((col) => {
              const items = shops.filter((s) => col.shopSlugs.includes(s.slug));
              const isHighlighted = activeSlug === col.slug;
              return (
                <article
                  key={col.id}
                  id={`collection-${col.slug}`}
                  className={`bg-white rounded-xl p-6 flex flex-col transition-colors ${
                    isHighlighted
                      ? 'border-2 border-[#111111] shadow-[0_12px_28px_-14px_rgba(17,17,17,0.2)]'
                      : 'border border-[#E3E3DD]'
                  }`}
                >
                  <p className="text-xs text-[#575752]">
                    {col.curatorName} · Updated {col.updatedAt}
                  </p>
                  <h2 className="mt-2 font-display text-xl font-bold text-[#111111]">{col.title}</h2>
                  <p className="mt-2 text-sm text-[#575752] leading-relaxed">{col.description}</p>
                  <ul className="mt-5 pt-4 border-t border-[#EFEFEB] space-y-2 text-sm">
                    {items.map((shop) => (
                      <li key={shop.id} className="flex items-center justify-between gap-2">
                        <Link
                          to={`/shop/${shop.slug}`}
                          className="font-medium text-[#111111] hover:text-[#C83E2B] truncate"
                        >
                          {shop.name}
                        </Link>
                        <span className="text-xs text-[#787872] whitespace-nowrap">{shop.district}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function DealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDeals()
      .then((res) => setDeals(res.deals))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load deals'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6">
          <p className="text-xs font-medium text-[#575752]">Verified In-Store Offers</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">Drops &amp; Deals</h1>
          <p className="mt-2 text-sm text-[#575752]">
            Archive sample racks, Saturday thrift restocks, and verified check-in perks.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-32" />
            <SkeletonBlock className="h-32" />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : deals.length === 0 ? (
          <EmptyState title="No active deals right now" description="Partner stores publish weekend drops and sample sales here." />
        ) : (
          <div className="space-y-4">
            {deals.map((deal) => (
              <article
                key={deal.id}
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#575752]">
                    <span className="font-medium text-[#111111]">{deal.shopName}</span>
                    {' · '}
                    {deal.district}
                    {' · '}
                    Valid through {deal.validUntil}
                  </p>
                  <h2 className="mt-1.5 font-display text-xl font-bold text-[#111111]">{deal.title}</h2>
                  <p className="mt-1.5 text-sm text-[#575752]">{deal.summary}</p>
                  <p className="mt-2 text-xs text-[#787872]">{deal.terms}</p>
                </div>
                <Link
                  to={`/shop/${deal.shopSlug}`}
                  className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] whitespace-nowrap shrink-0 self-start md:self-center"
                >
                  View Store
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function RoutesPage() {
  const { shopBySlugMap } = useAppState();
  const [routes, setRoutes] = useState<ShoppingRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getRoutes()
      .then((res) => setRoutes(res.routes))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load shopping routes'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6">
          <p className="text-xs font-medium text-[#575752]">Walking &amp; Motorbike Itineraries</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">Shopping Routes</h1>
          <p className="mt-2 text-sm text-[#575752]">
            Multi-stop Saigon shopping loops with interactive map preview and direct directions for each stop.
          </p>
        </div>

        {loading ? (
          <div className="space-y-5">
            <SkeletonBlock className="h-48" />
            <SkeletonBlock className="h-48" />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : (
          <div className="space-y-6">
            {routes.map((route) => {
              const stops = route.stopShopSlugs
                .map((slug) => shopBySlugMap.get(slug))
                .filter((s): s is NonNullable<typeof s> => Boolean(s));

              return (
                <article key={route.id} className="bg-white border border-[#E3E3DD] rounded-xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                    <span>
                      {route.district} · {stops.length} stops · ~{route.estimatedMinutes} min
                    </span>
                    <span>Curated by {route.createdBy}</span>
                  </div>
                  <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#111111]">{route.title}</h2>
                      <p className="mt-1.5 text-sm text-[#575752] max-w-3xl">{route.description}</p>
                    </div>
                    <Link
                      to={`/map?route=${route.slug}`}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] whitespace-nowrap shrink-0 self-start"
                    >
                      <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      View Route on Map
                    </Link>
                  </div>

                  <ol className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {stops.map((stop, idx) => (
                      <li
                        key={stop.id}
                        className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-4 flex items-start justify-between gap-3"
                      >
                        <div>
                          <p className="font-mono text-xs text-[#787872] tabular-nums">
                            Stop 0{idx + 1} · {stop.categoryName}
                          </p>
                          <Link
                            to={`/shop/${stop.slug}`}
                            className="mt-0.5 block font-display text-base font-semibold text-[#111111] hover:text-[#C83E2B]"
                          >
                            {stop.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-[#575752]">{stop.address}</p>
                        </div>
                        <a
                          href={buildExternalDirectionsUrl(stop)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Directions to ${stop.name}`}
                          className="min-h-[44px] min-w-[44px] rounded-md border border-[#D8D8D1] bg-white flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] shrink-0"
                        >
                          <Navigation className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function CheckinsPage() {
  const { likedCheckinSet, toggleLocalCheckinLike } = useAppState();
  const [searchParams] = useSearchParams();
  const activePostId = searchParams.get('post');
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [methodFilter, setMethodFilter] = useState<'all' | 'gps' | 'community'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load check-ins'))
      .finally(() => setLoading(false));
  }, []);

  const baseVisible =
    methodFilter === 'all' ? checkins : checkins.filter((c) => c.method === methodFilter);
  const visibleCheckins = activePostId
    ? [
        ...baseVisible.filter((c) => c.id === activePostId),
        ...baseVisible.filter((c) => c.id !== activePostId),
      ]
    : baseVisible;

  const handleToggleLike = async (checkinId: string) => {
    const nextLiked = toggleLocalCheckinLike(checkinId);
    setCheckins((prev) =>
      prev.map((c) =>
        c.id === checkinId
          ? { ...c, likesCount: Math.max(0, c.likesCount + (nextLiked ? 1 : -1)) }
          : c
      )
    );
    try {
      await api.toggleCheckinLike(checkinId, nextLiked);
    } catch {
      // Keep optimistic state in demo preview
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#575752]">Community Field Log</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">
              Recent Check-ins
            </h1>
            <p className="mt-2 text-sm text-[#575752]">
              Real-time rack notes, restock alerts, and entrance cues shared by Saigon shoppers.
            </p>
          </div>
          <Link
            to="/shops"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] whitespace-nowrap transition-colors"
          >
            Pick a store to check in
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <FilterButtonGroup
          label="Filter check-ins by verification method"
          value={methodFilter}
          onChange={setMethodFilter}
          options={[
            { value: 'all', label: `All (${checkins.length})` },
            { value: 'gps', label: 'GPS Check-ins' },
            { value: 'community', label: 'Community Notes' },
          ]}
        />

        {loading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-28" />
            <SkeletonBlock className="h-28" />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : visibleCheckins.length === 0 ? (
          <EmptyState title="No check-ins in this view" description="Visit any shop profile to publish a check-in." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleCheckins.map((chk) => {
              const isLiked = likedCheckinSet.has(chk.id);
              const isHighlighted = activePostId === chk.id;
              return (
                <article
                  key={chk.id}
                  id={`checkin-${chk.id}`}
                  className={`bg-white rounded-xl p-5 space-y-3 flex flex-col transition-colors ${
                    isHighlighted
                      ? 'border-2 border-[#111111] shadow-[0_12px_28px_-14px_rgba(17,17,17,0.2)]'
                      : 'border border-[#E3E3DD]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-[#575752]">
                    <span className="font-medium text-[#111111]">{chk.userName}</span>
                    <span>
                      {chk.method === 'gps' ? 'GPS check-in' : 'Community'} ·{' '}
                      {formatShortDate(chk.createdAt)}
                    </span>
                  </div>
                  <Link
                    to={`/shop/${chk.shopSlug}`}
                    className="inline-flex items-center gap-1.5 font-display text-lg font-semibold text-[#111111] hover:text-[#C83E2B]"
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    {chk.shopName}
                    <span className="text-xs font-sans font-normal text-[#787872]">({chk.district})</span>
                  </Link>
                  <p className="text-sm text-[#575752] leading-relaxed">{chk.note}</p>
                  <div className="mt-auto pt-3 border-t border-[#EFEFEB] flex items-center justify-between text-xs">
                    <Link
                      to={`/shop/${chk.shopSlug}`}
                      className="inline-flex items-center gap-1 font-medium text-[#575752] hover:text-[#111111] transition-colors"
                    >
                      Inspect store
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(chk.id)}
                      aria-pressed={isLiked}
                      aria-label={
                        isLiked
                          ? `Unlike check-in by ${chk.userName} at ${chk.shopName}`
                          : `Like check-in by ${chk.userName} at ${chk.shopName}`
                      }
                      className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-md inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                        isLiked
                          ? 'text-[#C83E2B] bg-[#FEF6F5]'
                          : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${isLiked ? 'fill-[#C83E2B]' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono tabular-nums">{chk.likesCount}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function ContributorsPublicPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getContributorOverview()
      .then((res) => setCampaigns(res.campaigns))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-10">
        <div className="border-b border-[#E3E3DD] pb-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <p className="text-xs font-medium text-[#C83E2B]">LOCALFIT Field Network</p>
            <h1 className="mt-2 font-display text-3xl lg:text-4xl font-bold text-[#111111]">
              Verify Saigon’s hidden fashion map.
            </h1>
            <p className="mt-3 text-base text-[#575752] leading-relaxed max-w-2xl">
              Contributors document alley boutiques, floor access, opening hours, and rack price
              bands. Community points and paid campaign rewards are tracked in separate audited
              ledgers, and every submission is reviewed independently.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
            <Link
              to="/submit-shop"
              className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27]"
            >
              Submit a Shop
            </Link>
            <Link
              to="/contributor/dashboard"
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-sm font-medium text-[#111111] hover:bg-[#EFEFEB]"
            >
              Contributor Portal
            </Link>
          </div>
        </div>

        <section>
          <h2 className="font-display text-2xl font-bold text-[#111111]">Active Saigon Campaigns</h2>
          {loading ? (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
              <SkeletonBlock className="h-44" />
              <SkeletonBlock className="h-44" />
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              {campaigns.map((camp) => (
                <article key={camp.id} className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#575752]">
                    <span className="font-mono text-[#111111]">{camp.code}</span>
                    <span>{camp.district} · Ends {camp.endsAt}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#111111]">{camp.title}</h3>
                  <p className="text-sm text-[#575752] leading-relaxed">{camp.description}</p>
                  <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="text-[#111111]">
                      +{camp.pointsPerApprovedTask} pts · {formatNumber(camp.rewardVndPerApprovedTask)} VND / approved task
                    </span>
                    <span className="text-[#575752]">
                      {camp.approvedSubmissions}/{camp.targetSubmissions} verified
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export function SubmitShopPage() {
  const { user, categories, areas } = useAppState();
  const { pushToast } = useToast();

  const [shopName, setShopName] = useState('');
  const [categorySlug, setCategorySlug] = useState<ShopCategorySlug>('vintage');
  const [areaSlug, setAreaSlug] = useState('district-1');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('10.7756');
  const [lng, setLng] = useState('106.7019');
  const [priceMinVnd, setPriceMinVnd] = useState('200000');
  const [priceMaxVnd, setPriceMaxVnd] = useState('900000');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmittedId(null);

    const parsed = shopSubmissionSchema.safeParse({
      shopName,
      categorySlug,
      areaSlug,
      address,
      lat: Number(lat),
      lng: Number(lng),
      priceMinVnd: Number(priceMinVnd),
      priceMaxVnd: Number(priceMaxVnd),
      instagramHandle: instagramHandle || undefined,
      notes,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      const fieldIdMap: Record<string, string> = {
        shopName: 'sub-name',
        address: 'sub-address',
        lat: 'sub-lat',
        lng: 'sub-lng',
        priceMinVnd: 'sub-min',
        priceMaxVnd: 'sub-max',
        notes: 'sub-notes',
      };
      const firstKey = Object.keys(nextErrors)[0];
      if (firstKey && fieldIdMap[firstKey]) {
        document.getElementById(fieldIdMap[firstKey])?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createSubmission(parsed.data, {
        id: user.id,
        displayName: user.displayName,
      });
      setSubmittedId(res.submission.id);
      setShopName('');
      setAddress('');
      setInstagramHandle('');
      setNotes('');
      pushToast('Shop submission queued for independent moderation review', 'success');
    } catch (err) {
      setFieldErrors({
        form: err instanceof Error ? err.message : 'Unable to submit shop.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="border-b border-[#E3E3DD] pb-5">
          <p className="text-xs font-medium text-[#C83E2B]">Contributor Intake</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">
            Submit a Ho Chi Minh City Shop
          </h1>
          <p className="mt-2 text-sm text-[#575752]">
            All new listings enter the independent moderation queue. Submitters cannot approve their
            own entries.
          </p>
        </div>

        {submittedId && (
          <div
            role="status"
            className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm text-[#166534]"
          >
            Submission <span className="font-mono font-medium">{submittedId}</span> received and
            queued for moderator review.{' '}
            <Link to="/contributor/submissions" className="underline font-medium">
              Track status in Contributor Portal
            </Link>
          </div>
        )}

        {fieldErrors.form && <ErrorState message={fieldErrors.form} />}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
        >
          <FormField id="sub-name" label="Shop Name" error={fieldErrors.shopName} required>
            <Input
              id="sub-name"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="e.g. Goc Pho Denim Room"
              hasError={Boolean(fieldErrors.shopName)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="sub-cat" label="Primary Category" required>
              <Select
                id="sub-cat"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value as ShopCategorySlug)}
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </Select>
            </FormField>

            <FormField id="sub-area" label="District / Area" required>
              <Select
                id="sub-area"
                value={areaSlug}
                onChange={(e) => {
                  setAreaSlug(e.target.value);
                  const found = areas.find((a) => a.slug === e.target.value);
                  if (found) {
                    setLat(String(found.center.lat));
                    setLng(String(found.center.lng));
                  }
                }}
              >
                {areas.map((a) => (
                  <option key={a.slug} value={a.slug}>{a.name}</option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField id="sub-address" label="Street Address (including floor or alley cue)" error={fieldErrors.address} required>
            <Input
              id="sub-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="2nd Floor, 14 Ton That Dam, Ben Nghe, District 1"
              hasError={Boolean(fieldErrors.address)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="sub-lat" label="Latitude (HCMC)" error={fieldErrors.lat} required>
              <Input id="sub-lat" type="number" step="0.0001" value={lat} onChange={(e) => setLat(e.target.value)} hasError={Boolean(fieldErrors.lat)} />
            </FormField>
            <FormField id="sub-lng" label="Longitude (HCMC)" error={fieldErrors.lng} required>
              <Input id="sub-lng" type="number" step="0.0001" value={lng} onChange={(e) => setLng(e.target.value)} hasError={Boolean(fieldErrors.lng)} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="sub-min" label="Observed Min Price (VND)" error={fieldErrors.priceMinVnd} required>
              <Input id="sub-min" type="number" step="10000" value={priceMinVnd} onChange={(e) => setPriceMinVnd(e.target.value)} hasError={Boolean(fieldErrors.priceMinVnd)} />
            </FormField>
            <FormField id="sub-max" label="Observed Max Price (VND)" error={fieldErrors.priceMaxVnd} required>
              <Input id="sub-max" type="number" step="10000" value={priceMaxVnd} onChange={(e) => setPriceMaxVnd(e.target.value)} hasError={Boolean(fieldErrors.priceMaxVnd)} />
            </FormField>
          </div>

          <FormField id="sub-ig" label="Instagram Handle (optional)">
            <Input
              id="sub-ig"
              name="instagramHandle"
              autoComplete="off"
              spellCheck={false}
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              placeholder="@shop.saigon"
            />
          </FormField>

          <FormField id="sub-notes" label="Field Verification Notes" error={fieldErrors.notes} required>
            <Textarea
              id="sub-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe garment focus, stair/alley access, and observed opening hours."
              hasError={Boolean(fieldErrors.notes)}
            />
          </FormField>

          <div className="pt-2 flex items-center justify-between gap-4">
            <span className="text-xs text-[#575752]">
              Submitting as <strong className="text-[#111111]">{user.displayName}</strong>
            </span>
            <Button type="submit" loading={submitting}>
              Submit for Review
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}

export function StaticEditorialPage({ type }: { type: 'about' | 'privacy' | 'terms' }) {
  const copy = {
    about: {
      kicker: 'About LOCALFIT',
      title: 'A field-verified fashion map built for Ho Chi Minh City.',
      sections: [
        {
          heading: 'Why we built LOCALFIT',
          body: 'Saigon’s best vintage rooms, secondhand lofts, and independent cut-and-sew studios sit inside unmarked apartment blocks and quiet alleyways. LOCALFIT combines an editorial directory with PostGIS mapping and community verification.',
        },
        {
          heading: 'Editorial & Data Integrity',
          body: 'Public users can browse shops, hours, and price observations without registering. Contributor submissions are independently moderated, and community points remain strictly separate from campaign-based monetary rewards.',
        },
      ],
    },
    privacy: {
      kicker: 'Legal · Privacy',
      title: 'Privacy Policy',
      sections: [
        {
          heading: 'Location Data',
          body: 'Browser geolocation is requested strictly on-demand when you center the map or submit an optional GPS check-in. We never track background location.',
        },
        {
          heading: 'Account & Storage Security',
          body: 'Authentication and user profiles are protected by PostgreSQL Row Level Security (RLS). Service role keys remain exclusively server-side.',
        },
      ],
    },
    terms: {
      kicker: 'Legal · Terms',
      title: 'Terms of Service',
      sections: [
        {
          heading: 'Community & Contributor Rules',
          body: 'Submissions must reflect real, physical Ho Chi Minh City clothing stores. Contributors may not review or approve their own submissions.',
        },
        {
          heading: 'Campaign Rewards',
          body: 'Monetary rewards apply strictly to approved tasks within funded campaigns and are settled through verified admin payout batches—never through unverified points conversion.',
        },
      ],
    },
  }[type];

  return (
    <AppShell>
      <div className="max-w-3xl space-y-8">
        <div className="border-b border-[#E3E3DD] pb-6">
          <p className="text-xs font-medium text-[#C83E2B]">{copy.kicker}</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold text-[#111111]">{copy.title}</h1>
        </div>
        <div className="space-y-6">
          {copy.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#111111]">{sec.heading}</h2>
              <p className="text-sm text-[#575752] leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
        <div className="pt-4 border-t border-[#E3E3DD] flex items-center gap-4 text-xs text-[#575752]">
          <Link to="/map" className="text-[#111111] font-medium hover:text-[#C83E2B] inline-flex items-center gap-1">
            Explore Map <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Link to="/contributors" className="hover:text-[#111111]">Contributor Network</Link>
        </div>
      </div>
    </AppShell>
  );
}
