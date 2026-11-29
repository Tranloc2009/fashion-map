import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Compass, Map, Store, User } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';

const PRIMARY_NAV_LINKS = [
  { to: '/discover', label: 'Discover' },
  { to: '/map', label: 'Map' },
  { to: '/shops', label: 'Shops' },
  { to: '/routes', label: 'Routes' },
  { to: '/contributors', label: 'Contributors' },
];

const MOBILE_BOTTOM_TABS = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/map', label: 'Map', icon: Map },
  { to: '/shops', label: 'Shops', icon: Store },
  { to: '/profile', label: 'Profile', icon: User },
];

export function AppShell({
  children,
  fullBleed = false,
}: {
  children: React.ReactNode;
  fullBleed?: boolean;
}) {
  const { user } = useAppState();
  const location = useLocation();
  const isMapPage = location.pathname === '/map';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111111]">
      {/* Strict 3-Zone Top Bar Contract: [Brand] — [5 single-line nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-[64px] bg-[#F7F7F5]/95 backdrop-blur-md border-b border-[#E3E3DD]">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg lg:text-xl font-bold tracking-tight text-[#111111] whitespace-nowrap shrink-0"
          >
            LOCALFIT
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#575752]"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                    isActive
                      ? 'text-[#111111] border-[#111111]'
                      : 'border-transparent hover:text-[#111111] hover:border-[#D8D8D1]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="shrink-0">
            <Link
              to={user.role === 'guest' ? '/login' : '/profile'}
              className="inline-flex items-center justify-center min-h-[38px] lg:min-h-[40px] px-4 py-2 text-xs font-medium rounded-md bg-[#111111] text-[#F7F7F5] hover:bg-[#2A2A27] transition-colors whitespace-nowrap shrink-0"
            >
              {user.role === 'guest' ? 'Sign in' : 'Account'}
            </Link>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 ${
          fullBleed ? '' : 'max-w-7xl w-full mx-auto px-4 lg:px-8 py-8 lg:py-10'
        } pb-20 lg:pb-12`}
      >
        {children}
      </main>

      {/* Clean editorial footer (hidden on fullscreen map view) */}
      {!isMapPage && (
        <footer className="border-t border-[#E3E3DD] bg-white pb-20 lg:pb-10">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
            <div>
              <p className="font-display text-base font-bold text-[#111111]">LOCALFIT</p>
              <p className="mt-2 text-xs text-[#575752] leading-relaxed">
                Editorial fashion map and community directory for Ho Chi Minh City.
              </p>
              <div className="mt-4 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/about" className="hover:text-[#111111]">About</Link>
                <Link to="/privacy" className="hover:text-[#111111]">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-[#111111]">Terms of Service</Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Explore Saigon</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/map" className="hover:text-[#111111]">Interactive Map</Link>
                <Link to="/collections" className="hover:text-[#111111]">Collections</Link>
                <Link to="/deals" className="hover:text-[#111111]">Drops &amp; Deals</Link>
                <Link to="/routes" className="hover:text-[#111111]">Shopping Routes</Link>
                <Link to="/checkins" className="hover:text-[#111111]">Community Check-ins</Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Districts &amp; Categories</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/area/district-1" className="hover:text-[#111111]">District 1</Link>
                <Link to="/area/thao-dien" className="hover:text-[#111111]">Thao Dien</Link>
                <Link to="/area/phu-nhuan" className="hover:text-[#111111]">Phu Nhuan</Link>
                <Link to="/category/vintage" className="hover:text-[#111111]">Vintage Shops</Link>
                <Link to="/category/local-brand" className="hover:text-[#111111]">Local Brands</Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111111]">Portals</p>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#575752]">
                <Link to="/submit-shop" className="hover:text-[#111111]">Submit a Shop</Link>
                <Link to="/contributor/dashboard" className="hover:text-[#111111]">Contributor Dashboard</Link>
                <Link to="/business/claim" className="hover:text-[#111111]">Shop Owner Portal</Link>
                <Link to="/admin" className="hover:text-[#111111]">Admin Control Center</Link>
              </div>
            </div>
          </div>
          <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 border-t border-[#EFEFEB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#787872]">
            <span>© 2026 LOCALFIT Ho Chi Minh City</span>
            <span>Map data via MapLibre GL JS &amp; Geoapify provider abstraction</span>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation (60px height; combined with 52px top bar = 112px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-[60px] bg-white/95 backdrop-blur-md border-t border-[#E3E3DD] grid grid-cols-4 items-center pb-safe"
      >
        {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#C83E2B]' : 'text-[#575752]'
              }`
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
