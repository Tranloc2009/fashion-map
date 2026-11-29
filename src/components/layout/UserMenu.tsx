import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Camera,
  ChevronDown,
  FolderOpen,
  LogIn,
  LogOut,
  Plus,
  Settings,
  Shield,
  User,
} from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';

export function UserMenu({
  compact = false,
  tone = 'light',
}: {
  compact?: boolean;
  tone?: 'light' | 'dark';
}) {
  const { user, savedShopSlugs, signOutDemo } = useAppState();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const isGuest = user.role === 'guest';
  const isDark = tone === 'dark';

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleSignOut = () => {
    signOutDemo();
    setOpen(false);
    navigate('/');
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={isGuest ? 'Open account menu' : `Open account menu for ${user.displayName}`}
        className={
          compact
            ? isDark
              ? 'min-h-[40px] min-w-[40px] rounded-sm border border-white/20 bg-white/10 text-[#F4F1EA] hover:bg-white/20 inline-flex items-center justify-center transition-colors cursor-pointer'
              : 'min-h-[40px] min-w-[40px] rounded-sm border border-[#D8D3C8] bg-white text-[#0E0E0D] hover:border-[#0A0A09] inline-flex items-center justify-center transition-colors cursor-pointer'
            : isDark
              ? 'min-h-[36px] px-3 py-1.5 rounded-sm bg-[#F4F1EA] text-[#0A0A09] hover:bg-white font-mono text-[11px] uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer'
              : 'min-h-[36px] px-3 py-1.5 rounded-sm bg-[#0A0A09] text-[#F4F1EA] hover:bg-[#232320] font-mono text-[11px] uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer'
        }
      >
        <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {!compact && (
          <>
            <span className="max-w-[96px] truncate">
              {isGuest ? 'Account' : user.displayName.split(' ')[0]}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="User menu"
          className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-sm bg-white border border-[#0A0A09] shadow-[0_24px_48px_-14px_rgba(10,10,9,0.36)] overflow-hidden z-50 text-[#0E0E0D]"
        >
          <div className="px-4 py-3 border-b border-[#EFEFEB] bg-[#FAF9F7]">
            <p className="font-display text-sm font-semibold text-[#111111] truncate">
              {isGuest ? 'Guest Explorer' : user.displayName}
            </p>
            <p className="text-xs text-[#575752] truncate">
              {isGuest
                ? 'Explore freely · sign in to sync lists'
                : `@${user.handle} · ${user.role.replace('_', ' ')}`}
            </p>
            {!isGuest && user.isDemoSession && (
              <p className="mt-1 text-[11px] font-medium text-[#9A3412]">
                Demo preview session (local only)
              </p>
            )}
          </div>

          <div className="p-1.5 space-y-0.5 text-sm">
            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <User className="h-4 w-4 text-[#575752]" aria-hidden="true" />
              Profile Overview
            </Link>

            <Link
              to="/profile/saved"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center justify-between text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-xs font-medium">
                <Bookmark className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                Saved Shops
              </span>
              <span className="font-mono text-xs text-[#787872] tabular-nums">
                {savedShopSlugs.length}
              </span>
            </Link>

            <Link
              to="/profile/collections"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <FolderOpen className="h-4 w-4 text-[#575752]" aria-hidden="true" />
              My Collections
            </Link>

            <Link
              to="/profile/checkins"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <Camera className="h-4 w-4 text-[#575752]" aria-hidden="true" />
              Check-in Log
            </Link>

            <Link
              to="/profile/badges"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#575752]" aria-hidden="true" />
              Explorer Badges
            </Link>

            <Link
              to="/profile/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
            >
              <Settings className="h-4 w-4 text-[#575752]" aria-hidden="true" />
              Account Settings
            </Link>

            {(user.role === 'admin' || user.role === 'moderator') && (
              <Link
                to="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="min-h-[40px] px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium text-[#111111] hover:bg-[#F3F3EE] transition-colors"
              >
                <Shield className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                Admin Control Center
              </Link>
            )}
          </div>

          <div className="p-1.5 border-t border-[#EFEFEB]">
            {isGuest ? (
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  to="/login"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] px-3 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#2A2A27] transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in
                </Link>
                <Link
                  to="/register"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] px-3 py-2 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-xs font-medium inline-flex items-center justify-center hover:bg-[#EFEFEB] transition-colors"
                >
                  Register
                </Link>
              </div>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="w-full min-h-[40px] px-3 py-2 rounded-md text-xs font-medium text-[#C83E2B] hover:bg-[#FEF2F2] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
