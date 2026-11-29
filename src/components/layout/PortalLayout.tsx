import React from 'react';
import { NavLink } from 'react-router-dom';
import { AppShell } from './AppShell';

export interface PortalNavItem {
  to: string;
  label: string;
}

export function PortalLayout({
  portalTitle,
  portalSubtitle,
  navItems,
  children,
}: {
  portalTitle: string;
  portalSubtitle: string;
  navItems: PortalNavItem[];
  children: React.ReactNode;
}) {
  return (
    <AppShell>
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Desktop Sidebar & Mobile Horizontal Nav */}
        <aside className="lg:w-60 shrink-0">
          <div className="lg:sticky lg:top-24">
            <div className="pb-4 border-b border-[#E3E3DD]">
              <h1 className="font-display text-xl font-bold text-[#111111]">{portalTitle}</h1>
              <p className="mt-1 text-xs text-[#575752]">{portalSubtitle}</p>
            </div>

            <nav
              aria-label={`${portalTitle} navigation`}
              className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0"
            >
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/profile' || item.to === '/admin'}
                  className={({ isActive }) =>
                    `min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap shrink-0 flex items-center transition-[background-color,color] duration-150 ${
                      isActive
                        ? 'bg-[#111111] text-[#F7F7F5]'
                        : 'text-[#575752] hover:bg-[#EFEFEB] hover:text-[#111111]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </AppShell>
  );
}
