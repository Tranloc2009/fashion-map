import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  Eye,
  MapPin,
  MessageSquare,
  Navigation,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { EmptyState, FilterButtonGroup } from '../../components/ui/Primitives';
import {
  canOwnerRemoveCommunityReview,
  computeShopProfileCompleteness,
} from '../../lib/businessEngine';
import { formatNumber } from '../../lib/formatters';
import type { BusinessOverviewResponse } from '../../services/api';

export function BusinessDashboardView({ data }: { data: BusinessOverviewResponse }) {
  const [communityTab, setCommunityTab] = useState<'reviews' | 'checkins'>('reviews');
  const reviewPolicy = canOwnerRemoveCommunityReview();
  const { totals, perShop } = data.analytics;
  const shopAnalyticsMap = new Map(perShop.map((row) => [row.shopSlug, row]));

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#575752]">
            Shop Owner Overview · Clearly Labeled DEMO Statistics
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
            Business Dashboard
          </h2>
          <p className="mt-1 text-sm text-[#575752]">
            Track managed Ho Chi Minh City storefronts, profile completeness, saves, direction
            clicks (DEMO), and independent community activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/business/profile"
            className="min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-md border border-[#E3E3DD] bg-white text-xs font-medium text-[#111111] hover:border-[#111111] transition-colors"
          >
            Edit Profile
          </Link>
          <Link
            to="/business/claim"
            className="min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] transition-colors"
          >
            Claim Another Shop
          </Link>
        </div>
      </div>

      {/* KPI Strip — Uniform Height & Baseline Alignment */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <p className="text-xs text-[#575752]">Managed Shops</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(data.managedShops.length)}
          </p>
          <p className="mt-1 text-[11px] text-[#166534]">Verified Owner Access</p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <p className="text-xs text-[#575752]">Saves (DEMO)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.savesCount)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Shopper bookmarks</p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <p className="text-xs text-[#575752]">Direction Clicks (DEMO)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.directionClicksDemo)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Map route launches</p>
        </div>
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <p className="text-xs text-[#575752]">Check-ins (DEMO)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.checkinsCount)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Community visits</p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <p className="text-xs text-[#575752]">Reviews</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.reviewsCount)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Independent &amp; read-only</p>
        </div>
      </div>

      {/* Managed Shops & Profile Completeness */}
      <section className="space-y-3" aria-label="Managed shops">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#111111]">
            Managed Shops &amp; Profile Completeness
          </h3>
          <Link
            to="/business/analytics"
            className="text-xs font-medium text-[#111111] hover:text-[#C83E2B] inline-flex items-center gap-1"
          >
            Full DEMO Analytics
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.managedShops.map((shop) => {
            const completeness = computeShopProfileCompleteness(shop);
            const metrics = shopAnalyticsMap.get(shop.slug);
            return (
              <article
                key={shop.id}
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#166534]">
                      Claimed &amp; Verified · {shop.district}
                    </p>
                    <h4 className="mt-0.5 font-display text-lg font-bold text-[#111111]">
                      {shop.name}
                    </h4>
                    <p className="text-xs text-[#575752]">{shop.address}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#111111] border border-[#E3E3DD] rounded px-2 py-1 bg-[#FAF9F7]">
                    {completeness.scorePct}% complete
                  </span>
                </div>

                {/* Profile Completeness Meter */}
                <div className="space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-[#EFEFEB] overflow-hidden">
                    <div
                      className="h-full bg-[#111111]"
                      style={{ width: `${completeness.scorePct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#575752]">
                    {completeness.checks.map((c) => (
                      <span
                        key={c.id}
                        className={`inline-flex items-center gap-1 ${
                          c.complete ? 'text-[#166534]' : 'text-[#575752]'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {c.id}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Shop Stats */}
                <div className="grid grid-cols-4 gap-2 border-t border-[#EFEFEB] pt-3 text-center">
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                      {formatNumber(shop.saveCount)}
                    </p>
                    <p className="text-[11px] text-[#575752]">Saves</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                      {formatNumber(metrics?.directionClicksDemo ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#575752]">Directions</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                      {formatNumber(metrics?.communityCheckinsCount ?? shop.checkinCount)}
                    </p>
                    <p className="text-[11px] text-[#575752]">Check-ins</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">
                      {shop.ratingAvg.toFixed(1)}
                    </p>
                    <p className="text-[11px] text-[#575752]">Rating</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <Link
                      to="/business/profile"
                      className="font-medium text-[#111111] hover:text-[#C83E2B]"
                    >
                      Edit Profile
                    </Link>
                    <Link
                      to="/business/deals"
                      className="font-medium text-[#111111] hover:text-[#C83E2B]"
                    >
                      Manage Deals
                    </Link>
                  </div>
                  <Link
                    to={`/shop/${shop.slug}`}
                    className="inline-flex items-center gap-1 font-medium text-[#575752] hover:text-[#111111]"
                  >
                    Public View
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recent Activity + Community Reviews & Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Activity */}
        <section
          className="lg:col-span-6 bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4"
          aria-label="Recent storefront activity"
        >
          <div className="flex items-center justify-between border-b border-[#EFEFEB] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">Recent Activity</h3>
              <p className="text-xs text-[#575752]">
                Latest saves, map directions (DEMO), check-ins, reviews, and storefront updates.
              </p>
            </div>
          </div>

          <ul className="divide-y divide-[#EFEFEB]">
            {data.recentActivity.map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#111111]">{item.shopName}</span>
                  <span className="font-mono tabular-nums text-[#575752]">{item.createdAt}</span>
                </div>
                <p className="text-sm text-[#575752] leading-snug">{item.summary}</p>
                <p className="text-[11px] text-[#575752]">
                  {item.actor}
                  {item.isDemoMetric ? ' · DEMO telemetry' : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Community Reviews & Check-ins (Read-Only Integrity Enforced) */}
        <section
          className="lg:col-span-6 bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-4"
          aria-label="Community reviews and check-ins"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEB] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                Community Reviews &amp; Check-ins
              </h3>
              <p className="text-xs text-[#575752]">
                Read shopper feedback across your claimed listings.
              </p>
            </div>
            <FilterButtonGroup
              label="Community feed tab"
              value={communityTab}
              onChange={setCommunityTab}
              options={[
                { value: 'reviews', label: `Reviews (${data.reviews.length})` },
                { value: 'checkins', label: `Check-ins (${data.checkins.length})` },
              ]}
            />
          </div>

          {/* Explicit Review Integrity Guardrail — NO delete/remove controls */}
          <div
            data-testid="owner-review-integrity-policy"
            className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#575752]"
          >
            <ShieldCheck className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
            <p>{reviewPolicy.reason}</p>
          </div>

          {communityTab === 'reviews' ? (
            data.reviews.length === 0 ? (
              <EmptyState
                title="No community reviews yet"
                description="Reviews written by Saigon shoppers for your claimed stores will appear here."
              />
            ) : (
              <ul className="divide-y divide-[#EFEFEB]">
                {data.reviews.map((rev) => (
                  <li key={rev.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#111111]">{rev.userName}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#111111]">
                        <Star className="h-3.5 w-3.5 fill-[#C83E2B] text-[#C83E2B]" aria-hidden="true" />
                        {rev.rating}.0 · {rev.createdAt}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#111111]">{rev.title}</p>
                    <p className="text-xs text-[#575752] leading-relaxed">{rev.body}</p>
                  </li>
                ))}
              </ul>
            )
          ) : data.checkins.length === 0 ? (
            <EmptyState
              title="No recent check-ins"
              description="Shopper check-ins at your claimed boutiques will appear here."
            />
          ) : (
            <ul className="divide-y divide-[#EFEFEB]">
              {data.checkins.map((chk) => (
                <li key={chk.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#111111]">
                      {chk.userName} · {chk.shopName}
                    </span>
                    <span className="font-mono tabular-nums text-[#575752]">
                      {chk.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">{chk.note}</p>
                  <p className="text-[11px] text-[#575752]">
                    {chk.method === 'gps' ? 'GPS Check-in (Simulated)' : 'Community Unverified'} ·{' '}
                    <span className="font-mono tabular-nums">{chk.likesCount}</span> likes
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function BusinessAnalyticsView({ data }: { data: BusinessOverviewResponse }) {
  const { totals, perShop } = data.analytics;
  const maxImpressions = Math.max(1, ...perShop.map((row) => row.mapImpressionsDemo));
  const maxProfileViews = Math.max(1, ...perShop.map((row) => row.profileViewsDemo));

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3E3DD] pb-4">
        <p className="text-xs font-medium text-[#C83E2B]">
          DEMO PROTOTYPE STATISTICS · NOT LIVE PRODUCTION TELEMETRY
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
          Storefront Analytics (DEMO)
        </h2>
        <p className="mt-1 text-sm text-[#575752]">
          All profile views, map impressions, saves, directions clicks, and community activity
          metrics below are clearly labeled DEMO prototype figures generated from the Ho Chi Minh
          City seed catalog.
        </p>
      </div>

      {/* 5 Required Analytics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <div className="flex items-start justify-between gap-2 min-h-[32px] text-xs leading-snug text-[#575752]">
            <span>Profile Views (DEMO)</span>
            <Eye className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.profileViewsDemo)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">30-day prototype estimate</p>
        </div>

        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <div className="flex items-start justify-between gap-2 min-h-[32px] text-xs leading-snug text-[#575752]">
            <span>Map Impressions (DEMO)</span>
            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.mapImpressionsDemo)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Pin views in HCMC explorer</p>
        </div>

        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <div className="flex items-start justify-between gap-2 min-h-[32px] text-xs leading-snug text-[#575752]">
            <span>Saves (DEMO)</span>
            <Bookmark className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.savesCount)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Shortlists &amp; saved shops</p>
        </div>

        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <div className="flex items-start justify-between gap-2 min-h-[32px] text-xs leading-snug text-[#575752]">
            <span>Directions Clicks (DEMO)</span>
            <Navigation className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.directionClicksDemo)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">Map route &amp; address taps</p>
        </div>

        <div className="bg-white border border-[#E3E3DD] rounded-xl p-4 flex flex-col justify-start">
          <div className="flex items-start justify-between gap-2 min-h-[32px] text-xs leading-snug text-[#575752]">
            <span>Community Activity (DEMO)</span>
            <MessageSquare className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
            {formatNumber(totals.communityActivityCount)}
          </p>
          <p className="mt-1 text-[11px] text-[#575752]">
            {formatNumber(totals.checkinsCount)} check-ins · {formatNumber(totals.reviewsCount)}{' '}
            reviews
          </p>
        </div>
      </div>

      {/* Visual Funnel Comparison per Managed Shop */}
      <section className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEB] pb-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#111111]">
              Discovery Funnel by Managed Shop (DEMO)
            </h3>
            <p className="text-xs text-[#575752]">
              Comparison of Map Impressions vs. Profile Views across your verified boutiques.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#575752]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            DEMO SNAPSHOT
          </span>
        </div>

        <div className="space-y-4">
          {perShop.map((row) => {
            const mapPct = Math.max(8, Math.round((row.mapImpressionsDemo / maxImpressions) * 100));
            const viewPct = Math.max(8, Math.round((row.profileViewsDemo / maxProfileViews) * 100));
            return (
              <div key={row.shopSlug} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link
                    to={`/shop/${row.shopSlug}`}
                    className="font-medium text-[#111111] hover:text-[#C83E2B]"
                  >
                    {row.shopName}{' '}
                    <span className="text-xs font-normal text-[#575752]">· {row.district}</span>
                  </Link>
                  <span className="font-mono text-xs tabular-nums text-[#575752]">
                    {formatNumber(row.mapImpressionsDemo)} impressions ·{' '}
                    {formatNumber(row.profileViewsDemo)} views (DEMO)
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span className="w-28 text-[11px] text-[#575752] shrink-0">Map Impressions</span>
                    <div className="flex-1 h-2 rounded-full bg-[#EFEFEB] overflow-hidden">
                      <div className="h-full bg-[#111111]" style={{ width: `${mapPct}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-28 text-[11px] text-[#575752] shrink-0">Profile Views</span>
                    <div className="flex-1 h-2 rounded-full bg-[#EFEFEB] overflow-hidden">
                      <div className="h-full bg-[#C83E2B]" style={{ width: `${viewPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-Shop Breakdown Table */}
      <div className="bg-white border border-[#E3E3DD] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E3E3DD] bg-[#FAF9F7] text-xs text-[#575752]">
            <tr>
              <th className="px-4 py-3 font-medium">Managed Store</th>
              <th className="px-4 py-3 font-medium">District</th>
              <th className="px-4 py-3 font-medium text-right">Profile Views (DEMO)</th>
              <th className="px-4 py-3 font-medium text-right">Map Impressions (DEMO)</th>
              <th className="px-4 py-3 font-medium text-right">Saves (DEMO)</th>
              <th className="px-4 py-3 font-medium text-right">Directions (DEMO)</th>
              <th className="px-4 py-3 font-medium text-right">Community Activity</th>
              <th className="px-4 py-3 font-medium text-right">Completeness</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFEB]">
            {perShop.map((row) => (
              <tr key={row.shopSlug} className="hover:bg-[#FAF9F7]">
                <td className="px-4 py-3 font-medium text-[#111111]">
                  <Link
                    to={`/shop/${row.shopSlug}`}
                    className="hover:text-[#C83E2B] hover:underline"
                  >
                    {row.shopName}
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#575752]">{row.district}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                  {formatNumber(row.profileViewsDemo)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                  {formatNumber(row.mapImpressionsDemo)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                  {formatNumber(row.savesCount)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                  {formatNumber(row.directionClicksDemo)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111111]">
                  {formatNumber(row.communityCheckinsCount + row.communityReviewsCount)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#166534]">
                  {row.profileCompletenessPct}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
