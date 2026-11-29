import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Map } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ShopCard } from '../../components/shops/ShopCard';
import { ErrorState, ResilientImage, ShopGridSkeleton } from '../../components/ui/Primitives';
import { useAppState } from '../../hooks/useAppState';

const HERO_IMAGE = '/src/assets/images/hero_saigon_streetwear_1795928914171.jpg';

export function HomePage() {
  const { shops, categories, areas, loadingCatalog, catalogError, reloadCatalog } = useAppState();
  const featuredShops = shops.slice(0, 6);

  return (
    <AppShell>
      {/* Section 1: Editorial Hero Split (items-stretch balanced 2-column grid) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between py-2">
          <div>
            <p className="text-xs font-medium text-[#575752]">
              Ho Chi Minh City · Independent Fashion Index
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold tracking-tight leading-[1.06] text-[#111111]">
              Map the hidden racks of Saigon.
            </h1>
            <p className="mt-5 text-base text-[#575752] leading-relaxed max-w-prose">
              Discover verified vintage lofts, thrift rooms, secondhand consignment, and independent
              Vietnamese streetwear labels across District 1, District 3, Phu Nhuan, and Thao Dien.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/map"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
              >
                <Map className="h-4 w-4" aria-hidden="true" />
                Open Interactive Map
              </Link>
              <Link
                to="/discover"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
              >
                Browse Directory
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Quiet Category Directory Links */}
          <div className="mt-10 pt-6 border-t border-[#E3E3DD]">
            <p className="text-xs font-medium text-[#575752]">Browse by category</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[#111111]">
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className="hover:text-[#C83E2B] transition-colors whitespace-nowrap"
                >
                  {cat.name}
                  <span className="ml-1 font-mono text-xs text-[#787872] tabular-nums">
                    ({cat.shopCount})
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 min-h-[280px] lg:min-h-[460px] rounded-xl overflow-hidden bg-[#EAEAE4] border border-[#E3E3DD]">
          <ResilientImage
            src={HERO_IMAGE}
            alt="Sunlit Ho Chi Minh City streetwear concept store with raw denim and concrete architecture"
            fallbackTitle="LOCALFIT Saigon"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Full-width Editorial Index Strip (4-column KPI bar below hero split) */}
      <section
        aria-label="Ho Chi Minh City directory metrics"
        className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E3E3DD] py-6"
      >
        <div>
          <p className="font-mono text-2xl font-medium text-[#111111] tabular-nums">
            {shops.length || 12}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Mapped HCMC boutiques</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium text-[#111111] tabular-nums">
            {areas.length || 5}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Active Saigon districts</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium text-[#111111] tabular-nums">
            {shops.filter((s) => s.isVerified).length || 11}
          </p>
          <p className="mt-1 text-xs text-[#575752]">Field-verified listings</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium text-[#111111] tabular-nums">
            80k–6.5M
          </p>
          <p className="mt-1 text-xs text-[#575752]">Observed VND price span</p>
        </div>
      </section>

      {/* Section 2: Curated Ho Chi Minh City Shop Grid */}
      <section className="mt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#111111]">
              Featured Saigon Stores
            </h2>
            <p className="mt-1.5 text-sm text-[#575752]">
              Field-checked opening hours, floor cues, and real VND rack observations.
            </p>
          </div>
          <Link
            to="/shops"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111111] hover:text-[#C83E2B] whitespace-nowrap"
          >
            View all stores
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-7">
          {loadingCatalog ? (
            <ShopGridSkeleton count={6} />
          ) : catalogError ? (
            <ErrorState message={catalogError} onRetry={reloadCatalog} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredShops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Neighborhood Index & Contributor Network */}
      <section className="mt-16 pt-12 border-t border-[#E3E3DD] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Explore by Neighborhood
          </h2>
          <p className="mt-1.5 text-sm text-[#575752]">
            From heritage apartment blocks in District 1 to limestone showrooms in Thao Dien.
          </p>

          <div className="mt-6 divide-y divide-[#E3E3DD] border-y border-[#E3E3DD]">
            {areas.map((area) => (
              <Link
                key={area.slug}
                to={`/area/${area.slug}`}
                className="py-4 flex items-center justify-between gap-4 group hover:bg-white/70 px-2 -mx-2 rounded transition-colors"
              >
                <div>
                  <p className="font-display text-base font-semibold text-[#111111] group-hover:text-[#C83E2B] transition-colors">
                    {area.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#575752]">{area.description}</p>
                </div>
                <span className="font-mono text-xs text-[#575752] tabular-nums whitespace-nowrap shrink-0">
                  {area.shopCount} shops
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E3E3DD] rounded-xl p-6 lg:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#C83E2B]">Contributor Network</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#111111]">
              Help keep Saigon’s fashion map accurate.
            </h2>
            <p className="mt-3 text-sm text-[#575752] leading-relaxed">
              Submit hidden upstairs thrift rooms, verify weekend hours, or join active Ho Chi Minh
              City data campaigns to earn community points and approved campaign rewards.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/submit-shop"
              className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
            >
              Submit a Shop
            </Link>
            <Link
              to="/contributors"
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
            >
              View Campaigns
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
