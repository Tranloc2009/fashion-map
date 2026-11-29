import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Camera, Home, Map, Search, Sparkles, Store, User, X } from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { UserMenu } from './UserMenu';

const PRIMARY_NAV_LINKS = [
  { to: '/discover', label: 'Discover', activeBg: 'bg-[#245BFF] text-white' },
  { to: '/map', label: 'Map', activeBg: 'bg-[#20DFFF] text-[#151322]' },
  { to: '/shops', label: 'Shops', activeBg: 'bg-[#FF3D9A] text-white' },
  { to: '/checkins', label: 'Check-ins', activeBg: 'bg-[#FF6B24] text-white' },
  { to: '/collections', label: 'Collections', activeBg: 'bg-[#D7FF38] text-[#151322]' },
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

  useEffect(() => {
    setMobileSearchOpen(false);
  }, [location.pathname, location.search]);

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
    <div className="min-h-screen flex flex-col bg-[#F8F7FF] text-[#151322]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#D7FF38] focus:text-[#151322] focus:border-2 focus:border-[#151322] focus:text-xs focus:font-extrabold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Global Header — 56px mobile / 76px desktop in Deep Black with Dopamine Rainbow Accent Rail */}
      <header className="sticky top-0 z-30 h-[56px] lg:h-[76px] bg-[#151322]/96 backdrop-blur-md border-b-2 border-[#792EFF]/70 text-white">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-3 xl:gap-6">
          {/* Left: Colorful LOCALFIT Brand Logo */}
          <Link
            to="/"
            translate="no"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 py-1 group"
          >
            <span
              className="h-8 w-8 lg:h-9 lg:w-9 rounded-xl bg-dopamine-purple-pink border-2 border-[#D7FF38] flex items-center justify-center shadow-[0_0_20px_rgba(255,61,154,0.4)] transition-transform group-hover:rotate-6"
              aria-hidden="true"
            >
              <Sparkles className="h-4 w-4 text-[#D7FF38]" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg lg:text-2xl font-extrabold tracking-[-0.03em] text-white">
                LOCAL<span className="text-[#D7FF38]">FIT</span>
              </span>
              <span className="hidden xl:block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#20DFFF] mt-0.5">
                SAIGON STYLE MAP
              </span>
            </span>
          </Link>

          {/* Center: 5 Primary Nav Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1.5 xl:gap-2"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `min-h-[40px] px-3.5 py-2 rounded-full text-xs xl:text-sm font-display font-bold whitespace-nowrap shrink-0 inline-flex items-center transition-all duration-150 ${
                    isActive
                      ? `${item.activeBg} shadow-[0_6px_18px_rgba(121,46,255,0.28)]`
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right (Desktop): Search + Colorful Contribute CTA + User Menu */}
          <div className="hidden lg:flex items-center gap-2.5 xl:gap-3 shrink-0">
            <GlobalSearch variant="desktop" />

            <NavLink
              to="/contributors"
              className={({ isActive }) =>
                `min-h-[40px] px-3.5 py-2 rounded-xl border-2 text-xs font-display font-extrabold whitespace-nowrap shrink-0 inline-flex items-center transition-all ${
                  isActive
                    ? 'border-[#D7FF38] bg-[#FF3D9A] text-white'
                    : 'border-[#FF3D9A] bg-[#FF3D9A]/15 text-[#FF3D9A] hover:bg-[#FF3D9A] hover:text-white'
                }`
              }
            >
              Contribute
            </NavLink>

            <UserMenu />
          </div>

          {/* Right (Mobile & Tablet < 1024px): Search Icon + Account Menu */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              aria-expanded={mobileSearchOpen}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-white/20 bg-[#211D31] text-[#D7FF38] hover:bg-[#792EFF] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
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
          className="fixed inset-0 z-50 lg:hidden bg-[#F8F7FF] flex flex-col"
        >
          <div className="h-[56px] px-4 border-b-2 border-[#792EFF] flex items-center justify-between gap-3 bg-[#151322] text-white">
            <span className="font-display text-sm font-extrabold tracking-tight">
              Search Saigon Fashion Spots
            </span>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label="Close search"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-white hover:text-[#D7FF38] hover:bg-white/10 cursor-pointer"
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

      {/* Bold Dopamine Deep Black Footer (Section 10) */}
      {!isMapPage ? (
        <footer className="bg-[#151322] text-white border-t-4 border-[#D7FF38] pb-20 lg:pb-12 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-14 pb-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/15">
              <div>
                <p
                  translate="no"
                  className="font-display text-5xl sm:text-7xl lg:text-8xl font-extrabold tracking-[-0.04em] leading-none text-white"
                >
                  LOCAL<span className="text-[#D7FF38]">FIT</span>
                </p>
                <p className="mt-3 max-w-md text-sm text-white/75 leading-relaxed">
                  Your colorful city guide to independent fashion boutiques, vintage rooms, thrift
                  lofts, and local labels across Ho Chi Minh City.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/map"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#792EFF] text-white font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center hover:bg-[#621CE6] transition-colors"
                >
                  Open Saigon Map
                </Link>
                <Link
                  to="/submit-shop"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D7FF38] text-[#151322] font-display text-xs font-extrabold uppercase tracking-[0.06em] inline-flex items-center hover:bg-[#C6F01E] transition-colors"
                >
                  Submit a Shop
                </Link>
              </div>
            </div>

            <div className="py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FF3D9A]">
                  Explore
                </p>
                <div className="mt-3.5 flex flex-col gap-2.5 text-xs text-white/80">
                  <Link to="/discover" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Discover Feed
                  </Link>
                  <Link to="/map" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Interactive Map
                  </Link>
                  <Link to="/shops" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    All Saigon Shops
                  </Link>
                  <Link to="/collections" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Curated Collections
                  </Link>
                  <Link to="/routes" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Weekend Routes
                  </Link>
                  <Link to="/deals" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Drops &amp; Deals
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#20DFFF]">
                  Vibes &amp; Areas
                </p>
                <div className="mt-3.5 flex flex-col gap-2.5 text-xs text-white/80">
                  <Link to="/category/vintage" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Vintage Rooms
                  </Link>
                  <Link to="/category/thrift" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Thrift Lofts
                  </Link>
                  <Link to="/category/streetwear" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Streetwear &amp; Skate
                  </Link>
                  <Link to="/category/local-brand" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Local Brands
                  </Link>
                  <Link to="/area/district-1" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    District 1
                  </Link>
                  <Link to="/area/thao-dien" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Thao Dien
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#D7FF38]">
                  Community
                </p>
                <div className="mt-3.5 flex flex-col gap-2.5 text-xs text-white/80">
                  <Link to="/checkins" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Community Check-ins
                  </Link>
                  <Link to="/contributors" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Become a Contributor
                  </Link>
                  <Link to="/contributor/dashboard" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Contributor Dashboard
                  </Link>
                  <Link to="/submit-shop" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Submit a Shop
                  </Link>
                  <Link to="/business/claim" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Shop Owner Portal
                  </Link>
                  <Link to="/admin" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Admin Control Center
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FF6B24]">
                  LOCALFIT &amp; Legal
                </p>
                <div className="mt-3.5 flex flex-col gap-2.5 text-xs text-white/80">
                  <Link to="/about" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    About LOCALFIT
                  </Link>
                  <Link to="/privacy" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Privacy Policy
                  </Link>
                  <Link to="/terms" className="hover:text-[#D7FF38] py-0.5 transition-colors">
                    Terms of Service
                  </Link>
                  <span className="pt-2 font-mono text-[11px] text-white/60">
                    IG @localfit.saigon
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/60">
              <span>© 2026 LOCALFIT Ho Chi Minh City · Independent Fashion Discovery</span>
              <span className="font-mono text-[11px] text-[#20DFFF]">
                MapLibre GL JS · Illustrative Demo Mode
              </span>
            </div>
          </div>
        </footer>
      ) : null}

      {/* Dedicated 5-tab Mobile Bottom Navigation (60px height; combined with 56px header = 116px <= 15% cap on 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-[60px] bg-[#151322]/96 backdrop-blur-md border-t-2 border-[#792EFF] grid grid-cols-5 items-center pb-safe px-1"
      >
        {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold transition-colors ${
                isActive ? 'text-[#D7FF38]' : 'text-white/70 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`px-2.5 py-0.5 rounded-full transition-colors ${
                    isActive ? 'bg-[#792EFF] text-[#D7FF38]' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full px-0.5 leading-none">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
