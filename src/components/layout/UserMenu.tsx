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

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, savedShopSlugs, signOutDemo } = useAppState();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const isGuest = user.role === 'guest';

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
            ? 'min-h-[44px] min-w-[44px] rounded-xl border border-white/20 bg-[#211D31] text-white hover:bg-[#792EFF] hover:border-[#D7FF38] inline-flex items-center justify-center transition-colors cursor-pointer'
            : 'min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D7FF38] text-[#151322] border-2 border-[#151322] hover:bg-[#C6F01E] text-xs font-display font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer'
        }
      >
        <User className="h-4 w-4 shrink-0" aria-hidden="true" />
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
          className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-2xl bg-white border-2 border-[#151322] shadow-[6px_6px_0px_#FF3D9A] overflow-hidden z-50 text-[#151322]"
        >
          <div className="px-4 py-3 border-b border-[#DDD6F6] bg-[#151322] text-white">
            <p className="font-display text-sm font-extrabold truncate">
              {isGuest ? 'Guest Explorer' : user.displayName}
            </p>
            <p className="text-xs text-white/75 truncate">
              {isGuest
                ? 'Explore freely · sign in to sync lists'
                : `@${user.handle} · ${user.role.replace('_', ' ')}`}
            </p>
            {!isGuest && user.isDemoSession && (
              <p className="mt-1 inline-flex items-center rounded-full bg-[#D7FF38] text-[#151322] px-2 py-0.5 font-mono text-[10px] font-bold">
                DEMO PREVIEW SESSION
              </p>
            )}
          </div>

          <div className="p-1.5 space-y-0.5 text-sm">
            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <User className="h-4 w-4 text-[#792EFF]" aria-hidden="true" />
              Profile Overview
            </Link>

            <Link
              to="/profile/saved"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-xs font-bold">
                <Bookmark className="h-4 w-4 text-[#FF3D9A]" aria-hidden="true" />
                Saved Shops
              </span>
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FF3D9A]/15 text-[#BE185D] tabular-nums">
                {savedShopSlugs.length}
              </span>
            </Link>

            <Link
              to="/profile/collections"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <FolderOpen className="h-4 w-4 text-[#245BFF]" aria-hidden="true" />
              My Collections
            </Link>

            <Link
              to="/profile/checkins"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <Camera className="h-4 w-4 text-[#0E7490]" aria-hidden="true" />
              Check-in Log
            </Link>

            <Link
              to="/profile/badges"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#FF6B24]" aria-hidden="true" />
              Explorer Badges
            </Link>

            <Link
              to="/profile/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
            >
              <Settings className="h-4 w-4 text-[#4A4461]" aria-hidden="true" />
              Account Settings
            </Link>

            {(user.role === 'admin' || user.role === 'moderator') && (
              <Link
                to="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-[#151322] hover:bg-[#F0ECFF] transition-colors"
              >
                <Shield className="h-4 w-4 text-[#792EFF]" aria-hidden="true" />
                Admin Control Center
              </Link>
            )}
          </div>

          <div className="p-2 border-t border-[#DDD6F6] bg-[#F8F7FF]">
            {isGuest ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#792EFF] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#621CE6] transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in
                </Link>
                <Link
                  to="/register"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border-2 border-[#151322] bg-white text-[#151322] text-xs font-bold inline-flex items-center justify-center hover:bg-[#D7FF38] transition-colors"
                >
                  Register
                </Link>
              </div>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold text-[#BE185D] hover:bg-[#FFEAF4] flex items-center gap-2.5 transition-colors cursor-pointer"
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
