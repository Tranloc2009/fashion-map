import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, Camera, Home, Map, Search, Store, User, X } from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { UserMenu } from './UserMenu';

const PRIMARY_NAV_LINKS = [
  { to: '/discover', label: 'Discover' },
  { to: '/map', label: 'Map' },
  { to: '/shops', label: 'Shops' },
  { to: '/checkins', label: 'Check-ins' },
  { to: '/collections', label: 'Collections' },
];

const MOBILE_BOTTOM_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/map', label: 'Map', icon: Map, end: false },
  { to: '/shops', label: 'Shops', icon: Store, end: false },
  { to: '/checkins', label: 'Check-ins', icon: Camera, end: false },
  { to: '/profile', label: 'Account', icon: User, end: false },
];

export function AppShell({
  children,
  fullBleed = false,
}: {
  children: React.ReactNode;
  fullBleed?: boolean;
}) {
  const location = useLocation();
  const isMapPage = location.pathname === '/map';
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  // Close mobile search overlay on route change
  useEffect(() => {
    setMobileSearchOpen(false);
  }, [location.pathname, location.search]);

  // Lock body scroll when mobile search sheet is open
  useEffect(() => {
    if (!mobileSearchOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileSearchOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F4F0] text-[#10100F]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-[#10100F] focus:text-[#F5F4F0] focus:text-xs focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Global Editorial Header — 52px mobile / 64px desktop (keeps mobile sticky chrome <= 15% and preserves /map calc heights) */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-[64px] bg-[#F5F4F0]/92 backdrop-blur-xl border-b border-[#DFDED6]">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-4 xl:gap-6">
          {/* Left: Brand Masthead + Desktop Primary Navigation */}
          <div className="flex items-center gap-6 xl:gap-9 min-w-0">
            <Link
              to="/"
              translate="no"
              className="group inline-flex items-baseline gap-2 py-1 whitespace-nowrap shrink-0"
            >
              <span className="font-display text-lg lg:text-[21px] font-extrabold tracking-[-0.04em] text-[#10100F]">
                LOCALFIT
              </span>
              <span className="hidden xl:inline font-mono text-[10px] uppercase tracking-[0.16em] text-[#787770] group-hover:text-[#C83E2B] transition-colors">
                SGN
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-6 xl:gap-7 text-[13px] font-medium text-[#54534E]"
            >
              {PRIMARY_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `relative whitespace-nowrap shrink-0 py-1.5 transition-colors duration-150 ${
                      isActive
                        ? 'text-[#10100F] font-semibold after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#C83E2B]'
                        : 'hover:text-[#10100F]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right (Desktop >= 1024px): Global Search + Contributor CTA + User Menu */}
          <div className="hidden lg:flex items-center gap-3 xl:gap-3.5 shrink-0">
            <GlobalSearch variant="desktop" />

            <NavLink
              to="/contributors"
              className={({ isActive }) =>
                `min-h-[38px] px-3.5 py-2 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center transition-colors ${
                  isActive
                    ? 'border-[#10100F] bg-[#10100F] text-[#F5F4F0]'
                    : 'border-[#D4D3CA] bg-white/80 text-[#10100F] hover:border-[#10100F] hover:bg-white'
                }`
              }
            >
              Contribute
            </NavLink>

            <UserMenu />
          </div>

          {/* Right (Mobile & Tablet < 1024px): Search entry + Account Menu */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              aria-expanded={mobileSearchOpen}
              className="min-h-[44px] min-w-[44px] rounded-md border border-[#D4D3CA] bg-white/90 text-[#10100F] hover:bg-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <UserMenu compact />
          </div>
        </div>
      </header>

      {/* Mobile Search Overlay */}
      {mobileSearchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search LOCALFIT Ho Chi Minh City"
          className="fixed inset-0 z-50 lg:hidden bg-[#F5F4F0] flex flex-col"
        >
          <div className="h-[52px] px-4 border-b border-[#DFDED6] flex items-center justify-between gap-3 bg-white">
            <span className="font-display text-sm font-bold tracking-tight text-[#10100F]">
              Search Saigon Stores
            </span>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label="Close search"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-md flex items-center justify-center text-[#10100F] hover:bg-[#ECEBE5] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="p-4 flex-1 overflow-y-auto overscroll-contain">
            <GlobalSearch
              variant="mobile"
              autoFocus
              onNavigateComplete={() => setMobileSearchOpen(false)}
            />
          </div>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 focus:outline-none ${
          fullBleed
            ? ''
            : 'max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 lg:py-10 pb-24 lg:pb-14'
        }`}
      >
        {children}
      </main>

      {/* Redesigned Obsidian Editorial Footer (hidden on fullscreen map view) */}
      {!isMapPage ? (
        <footer className="bg-[#0D0D0C] text-[#F5F4F0] border-t border-white/10 pb-24 lg:pb-16">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-14 lg:pt-20 pb-12">
            {/* Editorial Masthead Band */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-white/10">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E05A47]">
                  Ho Chi Minh City · Streetwear &amp; Vintage Atlas
                </p>
                <p
                  translate="no"
                  className="mt-3 font-display text-[clamp(2.5rem,6vw,4.5rem)] font-extrabold tracking-[-0.045em] leading-[0.9] text-[#F5F4F0]"
                >
                  LOCALFIT
                </p>
                <p className="mt-4 text-sm text-[#A8A79F] leading-relaxed max-w-md">
                  Independent fashion spaces across Saigon—from second-floor Chung Cu archives and
                  local cut-and-sew ateliers to transparent VND thrift lofts.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/map"
                  className="min-h-[44px] px-5 py-2.5 rounded-md bg-[#F5F4F0] text-[#0D0D0C] text-xs font-semibold tracking-wide inline-flex items-center gap-2 hover:bg-white transition-colors"
                >
                  <span>Open Saigon Map</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/submit-shop"
                  className="min-h-[44px] px-5 py-2.5 rounded-md border border-white/20 text-[#F5F4F0] text-xs font-medium inline-flex items-center gap-2 hover:border-white/50 hover:bg-white/5 transition-colors"
                >
                  <span>Submit a Shop</span>
                </Link>
              </div>
            </div>

            {/* Structured Directory Columns */}
            <div className="pt-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8D85]">
                  Explore
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-[#C7C6BE]">
                  <Link to="/discover" className="hover:text-white transition-colors py-0.5">
                    Discover Feed
                  </Link>
                  <Link to="/map" className="hover:text-white transition-colors py-0.5">
                    Interactive Map
                  </Link>
                  <Link to="/collections" className="hover:text-white transition-colors py-0.5">
                    Curated Collections
                  </Link>
                  <Link to="/routes" className="hover:text-white transition-colors py-0.5">
                    Weekend Routes
                  </Link>
                  <Link to="/deals" className="hover:text-white transition-colors py-0.5">
                    Drops &amp; Deals
                  </Link>
                  <Link to="/checkins" className="hover:text-white transition-colors py-0.5">
                    Community Check-ins
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8D85]">
                  Saigon Districts
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-[#C7C6BE]">
                  <Link to="/area/district-1" className="hover:text-white transition-colors py-0.5">
                    District 1
                  </Link>
                  <Link to="/area/district-3" className="hover:text-white transition-colors py-0.5">
                    District 3
                  </Link>
                  <Link to="/area/thao-dien" className="hover:text-white transition-colors py-0.5">
                    Thao Dien
                  </Link>
                  <Link to="/area/phu-nhuan" className="hover:text-white transition-colors py-0.5">
                    Phu Nhuan
                  </Link>
                  <Link to="/area/binh-thanh" className="hover:text-white transition-colors py-0.5">
                    Binh Thanh
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8D85]">
                  Categories
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-[#C7C6BE]">
                  <Link to="/category/vintage" className="hover:text-white transition-colors py-0.5">
                    Vintage Archives
                  </Link>
                  <Link to="/category/thrift" className="hover:text-white transition-colors py-0.5">
                    Thrift Lofts
                  </Link>
                  <Link to="/category/secondhand" className="hover:text-white transition-colors py-0.5">
                    Secondhand Resale
                  </Link>
                  <Link to="/category/streetwear" className="hover:text-white transition-colors py-0.5">
                    Streetwear
                  </Link>
                  <Link to="/category/local-brand" className="hover:text-white transition-colors py-0.5">
                    Local Brands
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E8D85]">
                  Community &amp; Info
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-[#C7C6BE]">
                  <Link to="/contributors" className="hover:text-white transition-colors py-0.5">
                    Join Contributors
                  </Link>
                  <Link to="/contributor/dashboard" className="hover:text-white transition-colors py-0.5">
                    Contributor Dashboard
                  </Link>
                  <Link to="/business/claim" className="hover:text-white transition-colors py-0.5">
                    Shop Owner Portal
                  </Link>
                  <Link to="/about" className="hover:text-white transition-colors py-0.5">
                    About LOCALFIT
                  </Link>
                  <Link to="/privacy" className="hover:text-white transition-colors py-0.5">
                    Privacy &amp; Terms
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] font-mono text-[#7E7D75]">
              <span>© 2026 LOCALFIT HO CHI MINH CITY</span>
              <span>CURATED PROTOTYPE DIRECTORY · ILLUSTRATIVE EDITORIAL IMAGERY</span>
            </div>
          </div>
        </footer>
      ) : null}

      {/* Dedicated 5-tab Mobile Bottom Navigation (60px height; combined with 52px header <= 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-[60px] bg-[#F5F4F0]/95 backdrop-blur-xl border-t border-[#DFDED6] grid grid-cols-5 items-center pb-safe"
      >
        {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-[#C83E2B] before:absolute before:top-0 before:left-1/2 before:-translate-x-1/2 before:w-7 before:h-[2px] before:rounded-full before:bg-[#C83E2B]'
                  : 'text-[#54534E]'
              }`
            }
          >
            <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
