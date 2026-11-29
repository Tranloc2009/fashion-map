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
  headerTone = 'paper',
}: {
  children: React.ReactNode;
  fullBleed?: boolean;
  headerTone?: 'paper' | 'obsidian';
}) {
  const location = useLocation();
  const isMapPage = location.pathname === '/map';
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const isDarkHeader = headerTone === 'obsidian';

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
    <div className="min-h-screen flex flex-col bg-[#F4F1EA] text-[#0E0E0D]">
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-sm focus:bg-[#0A0A09] focus:text-[#F4F1EA] focus:text-xs focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Global Brutalist-Editorial Header — 52px mobile / 64px desktop (keeps mobile sticky chrome <= 15% and preserves /map calc heights) */}
      <header
        className={`sticky top-0 z-30 h-[52px] lg:h-[64px] backdrop-blur-xl border-b transition-colors ${
          isDarkHeader
            ? 'bg-[#0A0A09]/92 border-white/12 text-[#F4F1EA]'
            : 'bg-[#F4F1EA]/94 border-[#D8D3C8] text-[#0E0E0D]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-4 xl:gap-6">
          {/* Left: Editorial Masthead + Desktop Primary Navigation */}
          <div className="flex items-center gap-6 xl:gap-10 min-w-0">
            <Link
              to="/"
              translate="no"
              className="group inline-flex items-center gap-2.5 py-1 whitespace-nowrap shrink-0"
            >
              <span
                className="h-2.5 w-2.5 bg-[#E63B1E] shrink-0 transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              />
              <span
                className={`font-display text-lg lg:text-[21px] font-extrabold tracking-[-0.045em] ${
                  isDarkHeader ? 'text-[#F4F1EA]' : 'text-[#0E0E0D]'
                }`}
              >
                LOCALFIT
              </span>
              <span
                className={`hidden xl:inline font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${
                  isDarkHeader
                    ? 'text-white/55 group-hover:text-[#E63B1E]'
                    : 'text-[#7A776F] group-hover:text-[#E63B1E]'
                }`}
              >
                SGN / 02
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className={`hidden lg:flex items-center gap-6 xl:gap-7 text-[12px] font-mono uppercase tracking-[0.12em] ${
                isDarkHeader ? 'text-white/70' : 'text-[#52504A]'
              }`}
            >
              {PRIMARY_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `relative whitespace-nowrap shrink-0 py-1.5 transition-colors duration-150 ${
                      isActive
                        ? `${
                            isDarkHeader ? 'text-white' : 'text-[#0E0E0D]'
                          } font-semibold after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#E63B1E]`
                        : isDarkHeader
                          ? 'hover:text-white'
                          : 'hover:text-[#0E0E0D]'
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
            <GlobalSearch variant="desktop" tone={isDarkHeader ? 'dark' : 'light'} />

            <NavLink
              to="/contributors"
              className={({ isActive }) =>
                `min-h-[36px] px-3.5 py-1.5 rounded-sm border font-mono text-[11px] uppercase tracking-[0.1em] font-medium whitespace-nowrap shrink-0 inline-flex items-center transition-colors ${
                  isActive
                    ? 'border-[#E63B1E] bg-[#E63B1E] text-white'
                    : isDarkHeader
                      ? 'border-white/20 bg-white/5 text-[#F4F1EA] hover:border-white hover:bg-white hover:text-[#0A0A09]'
                      : 'border-[#0E0E0D] bg-transparent text-[#0E0E0D] hover:bg-[#0A0A09] hover:text-[#F4F1EA]'
                }`
              }
            >
              Contribute
            </NavLink>

            <UserMenu tone={isDarkHeader ? 'dark' : 'light'} />
          </div>

          {/* Right (Mobile & Tablet < 1024px): Search entry + Account Menu */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              aria-expanded={mobileSearchOpen}
              className={`min-h-[40px] min-w-[40px] rounded-sm border inline-flex items-center justify-center transition-colors cursor-pointer ${
                isDarkHeader
                  ? 'border-white/20 bg-white/10 text-[#F4F1EA] hover:bg-white/20'
                  : 'border-[#D8D3C8] bg-white text-[#0E0E0D] hover:border-[#0E0E0D]'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <UserMenu compact tone={isDarkHeader ? 'dark' : 'light'} />
          </div>
        </div>
      </header>

      {/* Mobile Search Overlay */}
      {mobileSearchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search LOCALFIT Ho Chi Minh City"
          className="fixed inset-0 z-50 lg:hidden bg-[#F4F1EA] flex flex-col"
        >
          <div className="h-[52px] px-4 border-b border-[#D8D3C8] flex items-center justify-between gap-3 bg-[#0A0A09] text-[#F4F1EA]">
            <span className="font-mono text-xs uppercase tracking-[0.16em] font-semibold">
              Search Saigon Index
            </span>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label="Close search"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-sm flex items-center justify-center text-[#F4F1EA] hover:bg-white/10 cursor-pointer"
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
            : 'max-w-[1440px] w-full mx-auto px-4 lg:px-8 py-6 lg:py-10 pb-24 lg:pb-14'
        }`}
      >
        {children}
      </main>

      {/* Monumental Brutalist Obsidian Footer (hidden on fullscreen map view) */}
      {!isMapPage ? (
        <footer className="bg-[#0A0A09] text-[#F4F1EA] border-t border-white/12 pb-24 lg:pb-14">
          <div className="max-w-[1440px] mx-auto px-4 lg:px-8 pt-14 lg:pt-20 pb-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-white/12">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E63B1E]">
                  HO CHI MINH CITY · STREETWEAR &amp; VINTAGE ATLAS · 10.77°N 106.70°E
                </p>
                <p
                  translate="no"
                  className="mt-3 font-display text-[clamp(3rem,8vw,6.2rem)] font-extrabold tracking-[-0.05em] leading-[0.86] text-[#F4F1EA]"
                >
                  LOCALFIT
                </p>
                <p className="mt-5 text-sm text-white/65 leading-relaxed max-w-lg">
                  Independent fashion spaces mapped across Saigon—from second-floor Chung Cu
                  archives and local cut-and-sew ateliers to transparent VND thrift lofts.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/map"
                  className="min-h-[46px] px-6 py-2.5 rounded-sm bg-[#E63B1E] text-white font-mono text-xs uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-2 hover:bg-[#C72E14] transition-colors"
                >
                  <span>Launch Saigon Map</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/submit-shop"
                  className="min-h-[46px] px-5 py-2.5 rounded-sm border border-white/25 text-[#F4F1EA] font-mono text-xs uppercase tracking-[0.12em] inline-flex items-center gap-2 hover:border-white hover:bg-white hover:text-[#0A0A09] transition-colors"
                >
                  <span>Submit a Shop</span>
                </Link>
              </div>
            </div>

            <div className="pt-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                  01 / Explore
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-white/75">
                  <Link to="/discover" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Discover Index
                  </Link>
                  <Link to="/map" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Interactive Map
                  </Link>
                  <Link to="/collections" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Curated Collections
                  </Link>
                  <Link to="/routes" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Weekend Routes
                  </Link>
                  <Link to="/deals" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Drops &amp; Deals
                  </Link>
                  <Link to="/checkins" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Community Check-ins
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                  02 / Saigon Districts
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-white/75">
                  <Link to="/area/district-1" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    District 1
                  </Link>
                  <Link to="/area/district-3" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    District 3
                  </Link>
                  <Link to="/area/thao-dien" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Thao Dien
                  </Link>
                  <Link to="/area/phu-nhuan" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Phu Nhuan
                  </Link>
                  <Link to="/area/binh-thanh" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Binh Thanh
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                  03 / Formats
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-white/75">
                  <Link to="/category/vintage" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Vintage Archives
                  </Link>
                  <Link to="/category/thrift" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Thrift Lofts
                  </Link>
                  <Link to="/category/secondhand" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Secondhand Resale
                  </Link>
                  <Link to="/category/streetwear" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Streetwear
                  </Link>
                  <Link to="/category/local-brand" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Local Brands
                  </Link>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                  04 / Network
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-xs text-white/75">
                  <Link to="/contributors" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Join Contributors
                  </Link>
                  <Link to="/contributor/dashboard" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Contributor Dashboard
                  </Link>
                  <Link to="/business/claim" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Shop Owner Portal
                  </Link>
                  <Link to="/about" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    About LOCALFIT
                  </Link>
                  <Link to="/privacy" className="hover:text-[#E63B1E] transition-colors py-0.5">
                    Privacy &amp; Terms
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] font-mono text-white/45">
              <span>© 2026 LOCALFIT HO CHI MINH CITY</span>
              <span>CURATED PROTOTYPE DIRECTORY · ILLUSTRATIVE EDITORIAL IMAGERY</span>
            </div>
          </div>
        </footer>
      ) : null}

      {/* Dedicated 5-tab Mobile Bottom Navigation (60px height; combined with 52px header <= 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-[60px] bg-[#0A0A09]/96 backdrop-blur-xl border-t border-white/12 grid grid-cols-5 items-center pb-safe"
      >
        {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono uppercase tracking-[0.06em] transition-colors ${
                isActive
                  ? 'text-[#E63B1E] font-semibold before:absolute before:top-0 before:left-1/2 before:-translate-x-1/2 before:w-7 before:h-[2px] before:bg-[#E63B1E]'
                  : 'text-white/65'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
