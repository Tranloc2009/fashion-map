import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Camera, Home, Map, Search, Store, User, X } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111111]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-[#111111] focus:text-[#F7F7F5] focus:text-xs focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Global Header — 52px mobile / 64px desktop (keeps total mobile sticky chrome <= 15% and preserves /map calc heights) */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-[64px] bg-[#F7F7F5]/95 backdrop-blur-md border-b border-[#E3E3DD]">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-4 xl:gap-6">
          {/* Left: Brand Logo + Desktop Primary Navigation */}
          <div className="flex items-center gap-6 xl:gap-8 min-w-0">
            <Link
              to="/"
              translate="no"
              className="font-display text-lg lg:text-xl font-bold tracking-tight text-[#111111] whitespace-nowrap shrink-0 py-1"
            >
              LOCALFIT
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-[#575752]"
            >
              {PRIMARY_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors duration-150 ${
                      isActive
                        ? 'text-[#111111] font-semibold border-[#111111]'
                        : 'border-transparent hover:text-[#111111] hover:border-[#D8D8D1]'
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
                `min-h-[40px] px-3.5 py-2 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center transition-colors ${
                  isActive
                    ? 'border-[#111111] bg-[#EFEFEB] text-[#111111]'
                    : 'border-[#D8D8D1] bg-white text-[#111111] hover:border-[#111111] hover:bg-[#EFEFEB]'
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
              className="min-h-[44px] min-w-[44px] rounded-md border border-[#D8D8D1] bg-white text-[#111111] hover:bg-[#EFEFEB] inline-flex items-center justify-center transition-colors cursor-pointer"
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
          className="fixed inset-0 z-50 lg:hidden bg-[#F7F7F5] flex flex-col"
        >
          <div className="h-[52px] px-4 border-b border-[#E3E3DD] flex items-center justify-between gap-3 bg-white">
            <span className="font-display text-sm font-bold text-[#111111]">
              Search Saigon Stores
            </span>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label="Close search"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-md flex items-center justify-center text-[#111111] hover:bg-[#EFEFEB] cursor-pointer"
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

      {/* Clean editorial footer (hidden on fullscreen map view) */}
      {!isMapPage ? (
        <footer className="border-t border-[#E3E3DD] bg-white pb-20 lg:pb-10">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div>
              <p translate="no" className="font-display text-base font-bold text-[#111111]">
                LOCALFIT
              </p>
              <p className="mt-2 text-xs text-[#575752] leading-relaxed">
                Independent fashion map and community discovery guide for Ho Chi Minh City.
              </p>
              <div className="mt-4 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/about" className="hover:text-[#111111] py-0.5">
                  About
                </Link>
                <Link to="/privacy" className="hover:text-[#111111] py-0.5">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="hover:text-[#111111] py-0.5">
                  Terms of Service
                </Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Explore Saigon</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/discover" className="hover:text-[#111111] py-0.5">
                  Discover Feed
                </Link>
                <Link to="/map" className="hover:text-[#111111] py-0.5">
                  Interactive Map
                </Link>
                <Link to="/collections" className="hover:text-[#111111] py-0.5">
                  Collections
                </Link>
                <Link to="/deals" className="hover:text-[#111111] py-0.5">
                  Drops &amp; Deals
                </Link>
                <Link to="/routes" className="hover:text-[#111111] py-0.5">
                  Shopping Routes
                </Link>
                <Link to="/checkins" className="hover:text-[#111111] py-0.5">
                  Community Check-ins
                </Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Districts &amp; Categories</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/area/district-1" className="hover:text-[#111111] py-0.5">
                  District 1
                </Link>
                <Link to="/area/thao-dien" className="hover:text-[#111111] py-0.5">
                  Thao Dien
                </Link>
                <Link to="/area/phu-nhuan" className="hover:text-[#111111] py-0.5">
                  Phu Nhuan
                </Link>
                <Link to="/category/vintage" className="hover:text-[#111111] py-0.5">
                  Vintage Shops
                </Link>
                <Link to="/category/local-brand" className="hover:text-[#111111] py-0.5">
                  Local Brands
                </Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Community &amp; Portals</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/contributors" className="hover:text-[#111111] py-0.5">
                  Join Contributors
                </Link>
                <Link to="/submit-shop" className="hover:text-[#111111] py-0.5">
                  Submit a Shop
                </Link>
                <Link to="/contributor/dashboard" className="hover:text-[#111111] py-0.5">
                  Contributor Dashboard
                </Link>
                <Link to="/business/claim" className="hover:text-[#111111] py-0.5">
                  Shop Owner Portal
                </Link>
                <Link to="/admin" className="hover:text-[#111111] py-0.5">
                  Admin Control Center
                </Link>
              </div>
            </div>
          </div>
          <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 border-t border-[#EFEFEB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#787872]">
            <span>© 2026 LOCALFIT Ho Chi Minh City</span>
            <span>Map engine powered by MapLibre GL JS · Demo Mode</span>
          </div>
        </footer>
      ) : null}

      {/* Dedicated 5-tab Mobile Bottom Navigation (60px height; combined with 52px header <= 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-[60px] bg-white/95 backdrop-blur-md border-t border-[#E3E3DD] grid grid-cols-5 items-center pb-safe"
      >
        {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#C83E2B]' : 'text-[#575752]'
              }`
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
