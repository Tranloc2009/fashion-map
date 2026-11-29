import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Camera,
  CheckCircle2,
  Compass,
  FolderOpen,
  Info,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { CheckinCard } from '../../components/community/CheckinCard';
import { ShopCard } from '../../components/shops/ShopCard';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  buildAvatarInitials,
  computeExplorerBadges,
  extractFieldErrors,
  personalInfoSchema,
} from '../../lib/authProfileEngine';
import { formatShortDate } from '../../lib/formatters';
import { collectionSchema } from '../../lib/validators';
import { api } from '../../services/api';
import type { Checkin, UserRoleName } from '../../types/domain';

const PROFILE_NAV = [
  { to: '/profile', label: 'Overview' },
  { to: '/profile/saved', label: 'Saved Shops' },
  { to: '/profile/checkins', label: 'Check-ins' },
  { to: '/profile/collections', label: 'Collections' },
  { to: '/profile/badges', label: 'Badges' },
  { to: '/profile/settings', label: 'Settings' },
];

function SettingToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="py-3.5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-[#111111] cursor-pointer block">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-[#575752] leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-0.5 ${
          checked ? 'bg-[#111111]' : 'bg-[#D8D8D1]'
        }`}
      >
        <span className="sr-only">{label}</span>
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function ProfileSectionPage({
  section,
}: {
  section: 'overview' | 'saved' | 'checkins' | 'collections' | 'badges' | 'settings';
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activePostId = searchParams.get('post');
  const {
    user,
    demoSimulationAllowed,
    shops,
    shopBySlugMap,
    areas,
    savedShopSet,
    savedCheckinSet,
    userCollections,
    createUserCollection,
    toggleShopInCollection,
    updateProfileInfo,
    preferences,
    updatePreferences,
    resetPreferences,
    signOutDemo,
    setDemoRole,
  } = useAppState();
  const { pushToast } = useToast();

  const isGuest = user.role === 'guest';

  // Community / personal check-ins
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [checkinFilter, setCheckinFilter] = useState<'mine' | 'saved' | 'all'>('all');

  // Create collection form
  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [colError, setColError] = useState<string | null>(null);

  // Settings — Personal information form state
  const [editDisplayName, setEditDisplayName] = useState(user.displayName);
  const [editHandle, setEditHandle] = useState(user.handle);
  const [editBio, setEditBio] = useState(user.bio);
  const [editCity, setEditCity] = useState(user.city);
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setEditDisplayName(user.displayName);
    setEditHandle(user.handle);
    setEditBio(user.bio);
    setEditCity(user.city);
    setPersonalErrors({});
  }, [user.displayName, user.handle, user.bio, user.city]);

  useEffect(() => {
    if (section === 'checkins' || section === 'overview' || section === 'badges') {
      api
        .getCheckins()
        .then((res) => setCheckins(res.checkins))
        .catch(() => {});
    }
  }, [section]);

  const savedShops = useMemo(
    () => shops.filter((s) => savedShopSet.has(s.slug)),
    [shops, savedShopSet]
  );

  const distinctSavedDistricts = useMemo(
    () => new Set(savedShops.map((s) => s.areaSlug)).size,
    [savedShops]
  );

  const myCheckins = useMemo(
    () =>
      checkins.filter(
        (c) =>
          c.userId === user.id ||
          c.userName.toLowerCase() === user.displayName.toLowerCase()
      ),
    [checkins, user.id, user.displayName]
  );

  const savedCheckinsList = useMemo(
    () => checkins.filter((c) => savedCheckinSet.has(c.id)),
    [checkins, savedCheckinSet]
  );

  const displayedCheckins = useMemo(() => {
    const base =
      checkinFilter === 'mine'
        ? myCheckins
        : checkinFilter === 'saved'
          ? savedCheckinsList
          : checkins.filter(
              (c) =>
                (c.visibility ?? 'public') === 'public' ||
                c.userId === user.id ||
                c.userName.toLowerCase() === user.displayName.toLowerCase()
            );
    if (!activePostId) return base;
    return [...base.filter((c) => c.id === activePostId), ...base.filter((c) => c.id !== activePostId)];
  }, [checkinFilter, myCheckins, savedCheckinsList, checkins, user.id, user.displayName, activePostId]);

  const badges = useMemo(
    () =>
      computeExplorerBadges({
        savedCount: savedShops.length,
        collectionsCount: userCollections.length,
        checkinsCount: checkins.length,
        distinctSavedDistricts,
      }),
    [savedShops.length, userCollections.length, checkins.length, distinctSavedDistricts]
  );

  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;
  const initials = buildAvatarInitials(user.displayName);

  const handleCreateCollection = (e: React.FormEvent) => {
    e.preventDefault();
    setColError(null);
    const parsed = collectionSchema.safeParse({
      title: newColTitle,
      description: newColDesc || undefined,
    });
    if (!parsed.success) {
      setColError(parsed.error.issues[0]?.message ?? 'Enter a valid collection title.');
      document.getElementById('profile-col-title')?.focus();
      return;
    }
    const created = createUserCollection(parsed.data.title, parsed.data.description);
    setNewColTitle('');
    setNewColDesc('');
    pushToast(`Created collection "${created.title}"`, 'success');
  };

  const handleSavePersonalInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = personalInfoSchema.safeParse({
      displayName: editDisplayName,
      handle: editHandle,
      bio: editBio,
      city: editCity,
    });
    if (!parsed.success) {
      const errs = extractFieldErrors(parsed.error);
      setPersonalErrors(errs);
      const firstKey = Object.keys(errs)[0];
      if (firstKey === 'displayName') document.getElementById('settings-display-name')?.focus();
      if (firstKey === 'handle') document.getElementById('settings-username')?.focus();
      if (firstKey === 'bio') document.getElementById('settings-bio')?.focus();
      if (firstKey === 'city') document.getElementById('settings-city')?.focus();
      return;
    }
    setPersonalErrors({});
    updateProfileInfo(parsed.data);
    pushToast('Personal information updated', 'success');
  };

  const handleRequestLocationPermission = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      updatePreferences((prev) => ({
        ...prev,
        location: { ...prev.location, permission: 'denied' },
      }));
      pushToast('Geolocation is unavailable in this browser. Default district will be used.', 'neutral');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocating(false);
        updatePreferences((prev) => ({
          ...prev,
          location: { ...prev.location, permission: 'granted' },
        }));
        pushToast('Location access granted for nearby Saigon discovery', 'success');
      },
      () => {
        setLocating(false);
        updatePreferences((prev) => ({
          ...prev,
          location: { ...prev.location, permission: 'denied' },
        }));
        pushToast('Location permission declined. Using your default district instead.', 'neutral');
      },
      { timeout: 6000 }
    );
  };

  return (
    <PortalLayout
      portalTitle={user.displayName}
      portalSubtitle={
        isGuest
          ? 'Guest Explorer · Local device session'
          : `@${user.handle} · ${user.city} · ${user.isDemoSession ? 'Demo Preview' : user.role.replace('_', ' ')}`
      }
      navItems={PROFILE_NAV}
    >
      <div className="space-y-6">
        {/* DEMO SESSION HONESTY STRIP (when signed into a demo preview session) */}
        {!isGuest && user.isDemoSession && (
          <div
            data-testid="demo-session-banner"
            className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9A3412]"
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <Info className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                <strong>Demo Preview Session</strong> ({user.role.replace('_', ' ')}) — local
                browser preview only, not real server authentication.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                signOutDemo();
                pushToast('Signed out to Guest Explorer mode', 'neutral');
              }}
              className="font-semibold underline underline-offset-4 hover:text-[#111111] cursor-pointer whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        )}

        {/* GUEST ONBOARDING BANNER (non-blocking — public & local saved items stay accessible) */}
        {isGuest && section !== 'settings' && (
          <div
            data-testid="guest-onboarding-banner"
            className="rounded-xl border border-[#E3E3DD] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-[#111111]">
                Exploring as Guest — public discovery never requires login
              </p>
              <p className="text-xs text-[#575752] leading-relaxed">
                Your {savedShops.length} saved stores stay right on this device. Sign in or create a
                profile to customize your bio, username, and account settings.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/login"
                className="min-h-[40px] px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in
              </Link>
              <Link
                to="/register"
                className="min-h-[40px] px-4 py-2 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#EFEFEB] transition-colors whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Create account
              </Link>
            </div>
          </div>
        )}

        {/* ============================================================
            1. /profile — OVERVIEW (Avatar, Name, Username, Bio, Saved, Check-ins, Collections, Badges)
           ============================================================ */}
        {section === 'overview' && (
          <div className="space-y-8">
            {/* Profile Identity Card */}
            <section
              data-section="profile-identity"
              className="bg-white border border-[#E3E3DD] rounded-xl p-6 flex flex-col sm:flex-row items-start justify-between gap-6"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div
                  data-testid="profile-avatar"
                  aria-label={`${user.displayName} avatar`}
                  style={{ backgroundColor: user.avatarColor || '#111111' }}
                  className="h-16 w-16 rounded-full text-[#F7F7F5] font-display text-xl font-bold flex items-center justify-center shrink-0 select-none"
                >
                  {initials}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2 className="font-display text-2xl font-bold text-[#111111]">
                      {user.displayName}
                    </h2>
                    <span className="font-mono text-xs text-[#575752]">@{user.handle}</span>
                  </div>
                  <p className="text-sm text-[#575752] leading-relaxed max-w-2xl">{user.bio}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#787872] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {user.city}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{user.role.replace('_', ' ')}</span>
                    {user.joinedAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Joined {formatShortDate(user.joinedAt)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to="/profile/settings"
                  className="min-h-[40px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit profile
                </Link>
                {!isGuest && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      signOutDemo();
                      pushToast('Signed out to Guest mode', 'neutral');
                    }}
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </Button>
                )}
              </div>
            </section>

            {/* 4-column Profile Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Link
                to="/profile/saved"
                className="bg-white border border-[#E3E3DD] hover:border-[#111111] rounded-xl p-4 transition-colors"
              >
                <p className="text-xs text-[#575752]">Saved Shops</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
                  {savedShops.length}
                </p>
              </Link>
              <Link
                to="/profile/checkins"
                className="bg-white border border-[#E3E3DD] hover:border-[#111111] rounded-xl p-4 transition-colors"
              >
                <p className="text-xs text-[#575752]">Check-ins</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
                  {checkins.length}
                </p>
              </Link>
              <Link
                to="/profile/collections"
                className="bg-white border border-[#E3E3DD] hover:border-[#111111] rounded-xl p-4 transition-colors"
              >
                <p className="text-xs text-[#575752]">Collections</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
                  {userCollections.length}
                </p>
              </Link>
              <Link
                to="/profile/badges"
                className="bg-white border border-[#E3E3DD] hover:border-[#111111] rounded-xl p-4 transition-colors"
              >
                <p className="text-xs text-[#575752]">Badges Unlocked</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#111111]">
                  {unlockedBadgesCount}/{badges.length}
                </p>
              </Link>
            </div>

            {/* Saved Shops Preview */}
            <section data-section="profile-saved-preview" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                  Saved Shops
                </h3>
                <Link
                  to="/profile/saved"
                  className="text-xs font-medium text-[#111111] hover:text-[#C83E2B] inline-flex items-center gap-1"
                >
                  View all ({savedShops.length})
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {savedShops.length === 0 ? (
                <EmptyState
                  title="No saved shops yet"
                  description="Bookmark independent boutiques while browsing the directory or Saigon map."
                  actionLabel="Explore shops"
                  onAction={() => navigate('/discover')}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {savedShops.slice(0, 2).map((shop) => (
                    <ShopCard key={shop.id} shop={shop} />
                  ))}
                </div>
              )}
            </section>

            {/* Collections & Badges Side-by-Side Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section
                data-section="profile-collections-preview"
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#111111] flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                    Personal Collections
                  </h3>
                  <Link
                    to="/profile/collections"
                    className="text-xs font-medium text-[#111111] hover:text-[#C83E2B]"
                  >
                    Manage →
                  </Link>
                </div>
                <div className="divide-y divide-[#EFEFEB]">
                  {userCollections.slice(0, 3).map((col) => (
                    <div key={col.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111111] truncate">{col.title}</p>
                        <p className="text-xs text-[#787872] truncate">{col.description}</p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#575752] shrink-0">
                        {col.shopSlugs.length} stores
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section
                data-section="profile-badges-preview"
                className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#111111] flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                    Explorer Badges
                  </h3>
                  <Link
                    to="/profile/badges"
                    className="text-xs font-medium text-[#111111] hover:text-[#C83E2B]"
                  >
                    View all →
                  </Link>
                </div>
                <div className="divide-y divide-[#EFEFEB]">
                  {badges.slice(0, 3).map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {b.unlocked ? (
                          <CheckCircle2 className="h-4 w-4 text-[#166534] shrink-0" aria-hidden="true" />
                        ) : (
                          <Award className="h-4 w-4 text-[#A3A39C] shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-sm font-medium text-[#111111] truncate">{b.title}</span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#575752] shrink-0">
                        {b.progressLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Check-in History Preview */}
            <section
              data-section="profile-checkins-preview"
              className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#111111] flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[#575752]" aria-hidden="true" />
                  Recent Check-in History
                </h3>
                <Link
                  to="/profile/checkins"
                  className="text-xs font-medium text-[#111111] hover:text-[#C83E2B]"
                >
                  Full log →
                </Link>
              </div>
              {checkins.length === 0 ? (
                <p className="text-xs text-[#575752]">
                  No check-ins recorded yet. Open any Saigon shop page to post a field note.
                </p>
              ) : (
                <div className="divide-y divide-[#EFEFEB]">
                  {checkins.slice(0, 3).map((c) => (
                    <div key={c.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <Link
                          to={`/shop/${c.shopSlug}`}
                          className="font-semibold text-[#111111] hover:text-[#C83E2B]"
                        >
                          {c.shopName}
                        </Link>
                        <span className="text-[#787872]">
                          {c.district} · {formatShortDate(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#575752] leading-relaxed">{c.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================
            2. /profile/saved — SAVED SHOPS
           ============================================================ */}
        {section === 'saved' && (
          <section data-section="profile-saved" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111111]">
                  Saved Shops ({savedShops.length})
                </h2>
                <p className="mt-1 text-sm text-[#575752]">
                  {isGuest
                    ? 'Stored locally on this device so you can browse and plan your route without signing in.'
                    : 'Your bookmarked Ho Chi Minh City boutiques ready for weekend runs.'}
                </p>
              </div>
              <Link
                to="/map"
                className="min-h-[40px] px-4 py-2 rounded-md border border-[#D8D8D1] bg-white text-xs font-medium text-[#111111] hover:bg-[#EFEFEB] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Explore Saigon Map
              </Link>
            </div>

            {savedShops.length === 0 ? (
              <EmptyState
                title="No saved shops yet"
                description="Tap Save on any boutique card, map preview, or shop profile to add it here."
                actionLabel="Discover Saigon shops"
                onAction={() => navigate('/discover')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {savedShops.map((shop) => (
                  <ShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* ============================================================
            3. /profile/checkins — CHECK-IN HISTORY (UI-06)
           ============================================================ */}
        {section === 'checkins' && (
          <section data-section="profile-checkins" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111111]">Check-in History</h2>
                <p className="mt-1 text-sm text-[#575752]">
                  Manage your Saigon store check-ins, saved community notes, and private visit logs.
                </p>
              </div>
              <Link
                to="/checkin/create"
                className="min-h-[42px] px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-xs font-medium hover:bg-[#2A2A27] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Check-in
              </Link>
            </div>

            <div
              role="tablist"
              aria-label="Profile check-in tabs"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFEB] overflow-x-auto max-w-full"
            >
              <button
                type="button"
                role="tab"
                aria-selected={checkinFilter === 'all'}
                onClick={() => setCheckinFilter('all')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  checkinFilter === 'all'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#575752] hover:text-[#111111]'
                }`}
              >
                All Visible ({checkins.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={checkinFilter === 'mine'}
                onClick={() => setCheckinFilter('mine')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  checkinFilter === 'mine'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#575752] hover:text-[#111111]'
                }`}
              >
                My Visits ({myCheckins.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={checkinFilter === 'saved'}
                onClick={() => setCheckinFilter('saved')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  checkinFilter === 'saved'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#575752] hover:text-[#111111]'
                }`}
              >
                Saved Posts ({savedCheckinsList.length})
              </button>
            </div>

            {displayedCheckins.length === 0 ? (
              <EmptyState
                title={
                  checkinFilter === 'mine'
                    ? 'You have not published a check-in yet'
                    : checkinFilter === 'saved'
                      ? 'No saved check-in posts yet'
                      : 'No check-ins logged'
                }
                description={
                  checkinFilter === 'saved'
                    ? 'Tap Save on any community check-in to keep sizing and restock cues handy.'
                    : 'Create a Community Unverified or Simulated GPS check-in to share a fresh rack update.'
                }
                actionLabel={checkinFilter === 'saved' ? 'Browse Community Feed' : 'Create Check-in'}
                onAction={() => navigate(checkinFilter === 'saved' ? '/checkins' : '/checkin/create')}
              />
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
                {displayedCheckins.map((c) => (
                  <CheckinCard
                    key={c.id}
                    checkin={c}
                    shop={shopBySlugMap.get(c.shopSlug)}
                    isHighlighted={activePostId === c.id}
                    showVisibilityLabel
                    onUpdated={(updated) =>
                      setCheckins((prev) =>
                        prev.map((item) => (item.id === updated.id ? updated : item))
                      )
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* ============================================================
            4. /profile/collections — COLLECTIONS
           ============================================================ */}
        {section === 'collections' && (
          <section data-section="profile-collections" className="space-y-6">
            <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
              <h2 className="font-display text-xl font-bold text-[#111111]">
                Create Personal Collection
              </h2>
              <p className="mt-1 text-xs text-[#575752]">
                Group Ho Chi Minh City boutiques for weekend thrift runs, denim hunts, or district itineraries.
              </p>
              <form onSubmit={handleCreateCollection} noValidate className="mt-4 space-y-4">
                <FormField
                  id="profile-col-title"
                  label="Collection Title"
                  error={colError ?? undefined}
                  required
                >
                  <Input
                    id="profile-col-title"
                    value={newColTitle}
                    onChange={(e) => {
                      setNewColTitle(e.target.value);
                      if (colError) setColError(null);
                    }}
                    placeholder="e.g. Rainy Day District 3 Vintage"
                    hasError={Boolean(colError)}
                  />
                </FormField>
                <FormField id="profile-col-desc" label="Description (optional)">
                  <Textarea
                    id="profile-col-desc"
                    rows={2}
                    value={newColDesc}
                    onChange={(e) => setNewColDesc(e.target.value)}
                    placeholder="Short notes on styles, sizing, or VND budget…"
                  />
                </FormField>
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Collection
                </Button>
              </form>
            </div>

            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-[#111111]">
                My Collections ({userCollections.length})
              </h3>
              {userCollections.map((col) => {
                const items = shops.filter((s) => col.shopSlugs.includes(s.slug));
                return (
                  <article
                    key={col.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-lg font-bold text-[#111111]">{col.title}</h4>
                      <span className="font-mono text-xs text-[#575752] tabular-nums">
                        {items.length} {items.length === 1 ? 'store' : 'stores'}
                      </span>
                    </div>
                    <p className="text-sm text-[#575752]">{col.description}</p>
                    {items.length === 0 ? (
                      <p className="text-xs text-[#787872] pt-2 border-t border-[#EFEFEB]">
                        No stores added yet. Open any shop profile and tap “Add List”.
                      </p>
                    ) : (
                      <ul className="pt-3 border-t border-[#EFEFEB] divide-y divide-[#EFEFEB]">
                        {items.map((shop) => (
                          <li
                            key={shop.id}
                            className="py-2.5 flex items-center justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/shop/${shop.slug}`}
                                className="font-medium text-[#111111] hover:text-[#C83E2B] truncate block"
                              >
                                {shop.name}
                              </Link>
                              <span className="text-xs text-[#787872]">
                                {shop.categoryName} · {shop.district}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                toggleShopInCollection(col.id, shop.slug);
                                pushToast(`Removed ${shop.name} from ${col.title}`, 'neutral');
                              }}
                              aria-label={`Remove ${shop.name} from ${col.title}`}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded flex items-center justify-center text-[#787872] hover:text-[#111111] hover:bg-[#F7F7F5] cursor-pointer transition-colors"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* ============================================================
            5. /profile/badges — EXPLORER BADGES
           ============================================================ */}
        {section === 'badges' && (
          <section data-section="profile-badges" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111111]">
                  Saigon Explorer Badges
                </h2>
                <p className="mt-1 text-sm text-[#575752]">
                  Milestones tracked dynamically from your saved boutiques, curated lists, and check-ins.
                </p>
              </div>
              <p className="font-mono text-xs tabular-nums text-[#111111] font-medium">
                {unlockedBadgesCount} of {badges.length} unlocked
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {badges.map((badge) => (
                <article
                  key={badge.id}
                  className={`rounded-xl border p-5 space-y-3 ${
                    badge.unlocked
                      ? 'bg-white border-[#111111]'
                      : 'bg-[#FAF9F7] border-[#E3E3DD]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-[#787872]">{badge.category}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        {badge.unlocked ? (
                          <CheckCircle2 className="h-4 w-4 text-[#166534] shrink-0" aria-hidden="true" />
                        ) : (
                          <Award className="h-4 w-4 text-[#787872] shrink-0" aria-hidden="true" />
                        )}
                        <h3 className="font-display text-base font-bold text-[#111111]">
                          {badge.title}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums whitespace-nowrap ${
                        badge.unlocked ? 'text-[#166534] font-semibold' : 'text-[#575752]'
                      }`}
                    >
                      {badge.progressLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#575752] leading-relaxed">{badge.requirement}</p>
                  <div className="h-1.5 w-full rounded-full bg-[#EFEFEB] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        badge.unlocked ? 'bg-[#166534]' : 'bg-[#111111]'
                      }`}
                      style={{ width: `${badge.percent}%` }}
                    />
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ============================================================
            6. /profile/settings — 5 REQUIRED SECTIONS + DEV ROLE SWITCHER
           ============================================================ */}
        {section === 'settings' && (
          <div className="space-y-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111]">Account Settings</h2>
              <p className="mt-1 text-sm text-[#575752]">
                Manage your personal profile details, privacy controls, notifications, location
                permissions, and Saigon display preferences.
              </p>
            </div>

            {isGuest ? (
              /* Clear Account-Required Onboarding State for Guests on /profile/settings */
              <section
                data-section="settings-guest-gate"
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 sm:p-8 space-y-5"
              >
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl font-bold text-[#111111]">
                      Sign in to edit account settings
                    </h3>
                    <p className="text-sm text-[#575752] leading-relaxed max-w-2xl">
                      Public discovery, interactive map browsing, and device-saved shops never
                      require an account. Personal profile details, privacy controls, notification
                      preferences, and account settings require a signed-in profile.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/login"
                    state={{ from: '/profile/settings' }}
                    className="min-h-[44px] px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#2A2A27] transition-colors"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="min-h-[44px] px-5 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#EFEFEB] transition-colors"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Create account
                  </Link>
                  <Link
                    to="/discover"
                    className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#575752] hover:text-[#111111] inline-flex items-center gap-1.5"
                  >
                    Continue exploring as guest
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            ) : (
              <div className="space-y-6">
                {/* 1. PERSONAL INFORMATION */}
                <section
                  data-section="settings-personal"
                  className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-center gap-2 border-b border-[#EFEFEB] pb-3">
                    <UserCheck className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#111111]">
                      Personal Information
                    </h3>
                  </div>

                  <form onSubmit={handleSavePersonalInfo} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        id="settings-display-name"
                        label="Display name"
                        error={personalErrors.displayName}
                        required
                      >
                        <Input
                          id="settings-display-name"
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          hasError={Boolean(personalErrors.displayName)}
                        />
                      </FormField>

                      <FormField
                        id="settings-username"
                        label="Username"
                        error={personalErrors.handle}
                        required
                      >
                        <Input
                          id="settings-username"
                          value={editHandle}
                          onChange={(e) => setEditHandle(e.target.value)}
                          hasError={Boolean(personalErrors.handle)}
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        id="settings-email"
                        label="Email"
                        hint="Read-only in demo preview"
                      >
                        <Input id="settings-email" value={user.email} disabled />
                      </FormField>

                      <FormField
                        id="settings-city"
                        label="City"
                        error={personalErrors.city}
                        required
                      >
                        <Input
                          id="settings-city"
                          value={editCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          hasError={Boolean(personalErrors.city)}
                        />
                      </FormField>
                    </div>

                    <FormField
                      id="settings-bio"
                      label="Bio"
                      hint={`${editBio.length} / 240 characters`}
                      error={personalErrors.bio}
                    >
                      <Textarea
                        id="settings-bio"
                        rows={3}
                        maxLength={240}
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        placeholder="Tell other Saigon shoppers what styles or districts you hunt..."
                        hasError={Boolean(personalErrors.bio)}
                      />
                    </FormField>

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" data-control="SETTINGS-SAVE-PERSONAL">
                        Save Personal Information
                      </Button>
                    </div>
                  </form>
                </section>

                {/* 2. PRIVACY */}
                <section
                  data-section="settings-privacy"
                  className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center gap-2 border-b border-[#EFEFEB] pb-3">
                    <Shield className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#111111]">Privacy</h3>
                  </div>

                  <FormField
                    id="settings-profile-visibility"
                    label="Profile visibility"
                    hint="Choose who can view your display name, bio, and explorer badges."
                  >
                    <Select
                      id="settings-profile-visibility"
                      value={preferences.privacy.profileVisibility}
                      onChange={(e) => {
                        const val = e.target.value as 'public' | 'community' | 'private';
                        updatePreferences((prev) => ({
                          ...prev,
                          privacy: { ...prev.privacy, profileVisibility: val },
                        }));
                        pushToast(`Profile visibility updated to ${val}`, 'neutral');
                      }}
                    >
                      <option value="public">Public — anyone exploring LOCALFIT</option>
                      <option value="community">Community — signed-in Saigon members only</option>
                      <option value="private">Private — visible only to you</option>
                    </Select>
                  </FormField>

                  <div className="divide-y divide-[#EFEFEB]">
                    <SettingToggleRow
                      id="privacy-show-saved"
                      label="Show saved shops on public profile"
                      description="Allow other shoppers to browse the boutiques you bookmark."
                      checked={preferences.privacy.showSavedPublicly}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          privacy: { ...prev.privacy, showSavedPublicly: checked },
                        }));
                        pushToast('Privacy preference saved', 'neutral');
                      }}
                    />
                    <SettingToggleRow
                      id="privacy-show-checkins"
                      label="Display check-in history on profile"
                      description="List your store check-ins and field notes on your profile overview."
                      checked={preferences.privacy.showCheckinsOnProfile}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          privacy: { ...prev.privacy, showCheckinsOnProfile: checked },
                        }));
                        pushToast('Privacy preference saved', 'neutral');
                      }}
                    />
                    <SettingToggleRow
                      id="privacy-mentions"
                      label="Allow contributor credits & mentions"
                      description="Credit your @username when your shop edits or rack price notes are verified."
                      checked={preferences.privacy.allowContributorMentions}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          privacy: { ...prev.privacy, allowContributorMentions: checked },
                        }));
                        pushToast('Privacy preference saved', 'neutral');
                      }}
                    />
                  </div>
                </section>

                {/* 3. NOTIFICATIONS */}
                <section
                  data-section="settings-notifications"
                  className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-2"
                >
                  <div className="flex items-center gap-2 border-b border-[#EFEFEB] pb-3">
                    <Bell className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#111111]">Notifications</h3>
                  </div>

                  <div className="divide-y divide-[#EFEFEB]">
                    <SettingToggleRow
                      id="notif-weekly-digest"
                      label="Weekly Saigon discovery digest"
                      description="Curated new boutiques, bale restocks, and weekend walking routes."
                      checked={preferences.notifications.weeklySaigonDigest}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          notifications: { ...prev.notifications, weeklySaigonDigest: checked },
                        }));
                        pushToast('Notification setting updated', 'neutral');
                      }}
                    />
                    <SettingToggleRow
                      id="notif-saved-drops"
                      label="Drops & deals from saved shops"
                      description="Alerts when a bookmarked shop posts a sample sale or restock."
                      checked={preferences.notifications.savedShopDrops}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          notifications: { ...prev.notifications, savedShopDrops: checked },
                        }));
                        pushToast('Notification setting updated', 'neutral');
                      }}
                    />
                    <SettingToggleRow
                      id="notif-checkin-replies"
                      label="Check-in likes and community replies"
                      description="Know when fellow shoppers react to your store entrance or fit notes."
                      checked={preferences.notifications.checkinReplies}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          notifications: { ...prev.notifications, checkinReplies: checked },
                        }));
                        pushToast('Notification setting updated', 'neutral');
                      }}
                    />
                    <SettingToggleRow
                      id="notif-contributor-updates"
                      label="Field scout campaigns & verification updates"
                      description="Receive updates on Ho Chi Minh City mapping quests and edit reviews."
                      checked={preferences.notifications.contributorUpdates}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          notifications: { ...prev.notifications, contributorUpdates: checked },
                        }));
                        pushToast('Notification setting updated', 'neutral');
                      }}
                    />
                  </div>
                </section>

                {/* 4. LOCATION PERMISSIONS */}
                <section
                  data-section="settings-location"
                  className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#EFEFEB] pb-3">
                    <h3 className="font-display text-lg font-bold text-[#111111] flex items-center gap-2">
                      <Navigation className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                      Location Permissions
                    </h3>
                    <span className="font-mono text-xs text-[#575752]">
                      Status:{' '}
                      <strong className="text-[#111111]">
                        {preferences.location.permission === 'granted'
                          ? 'Granted'
                          : preferences.location.permission === 'denied'
                            ? 'Declined'
                            : 'Not requested'}
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-[#FAF9F7] border border-[#EFEFEB] p-4">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-[#111111]">Browser geolocation</p>
                      <p className="text-xs text-[#575752]">
                        Used only when you tap “Near me” on the interactive map or filter by distance.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={locating}
                      data-control="SETTINGS-CHECK-LOCATION"
                      onClick={handleRequestLocationPermission}
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Check location access
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField id="settings-default-district" label="Default Saigon district">
                      <Select
                        id="settings-default-district"
                        value={preferences.location.defaultDistrict}
                        onChange={(e) => {
                          updatePreferences((prev) => ({
                            ...prev,
                            location: { ...prev.location, defaultDistrict: e.target.value },
                          }));
                          pushToast('Default district updated', 'neutral');
                        }}
                      >
                        {areas.length > 0 ? (
                          areas.map((a) => (
                            <option key={a.slug} value={a.slug}>
                              {a.name} ({a.district})
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="district-1">District 1</option>
                            <option value="thao-dien">Thao Dien</option>
                            <option value="phu-nhuan">Phu Nhuan</option>
                          </>
                        )}
                      </Select>
                    </FormField>

                    <FormField id="settings-distance-unit" label="Distance units">
                      <Select
                        id="settings-distance-unit"
                        value={preferences.location.distanceUnit}
                        onChange={(e) => {
                          const unit = e.target.value as 'km' | 'mi';
                          updatePreferences((prev) => ({
                            ...prev,
                            location: { ...prev.location, distanceUnit: unit },
                          }));
                          pushToast(`Distance units set to ${unit}`, 'neutral');
                        }}
                      >
                        <option value="km">Kilometers (km)</option>
                        <option value="mi">Miles (mi)</option>
                      </Select>
                    </FormField>
                  </div>

                  <div className="border-t border-[#EFEFEB]">
                    <SettingToggleRow
                      id="location-auto-center"
                      label="Auto-center Saigon map on default district"
                      description="When GPS is off, start the interactive map focused on your preferred neighborhood."
                      checked={preferences.location.autoCenterMap}
                      onChange={(checked) => {
                        updatePreferences((prev) => ({
                          ...prev,
                          location: { ...prev.location, autoCenterMap: checked },
                        }));
                        pushToast('Map centering preference updated', 'neutral');
                      }}
                    />
                  </div>
                </section>

                {/* 5. ACCOUNT PREFERENCES */}
                <section
                  data-section="settings-account"
                  className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-center gap-2 border-b border-[#EFEFEB] pb-3">
                    <Sliders className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#111111]">
                      Account Preferences
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField id="settings-language" label="Interface language">
                      <Select
                        id="settings-language"
                        value={preferences.account.language}
                        onChange={(e) => {
                          const lang = e.target.value as 'en' | 'vi';
                          updatePreferences((prev) => ({
                            ...prev,
                            account: { ...prev.account, language: lang },
                          }));
                          pushToast('Language preference saved', 'neutral');
                        }}
                      >
                        <option value="en">English (HCMC Guide)</option>
                        <option value="vi">Tiếng Việt (Preview)</option>
                      </Select>
                    </FormField>

                    <FormField id="settings-price-display" label="VND price format">
                      <Select
                        id="settings-price-display"
                        value={preferences.account.priceDisplay}
                        onChange={(e) => {
                          const fmt = e.target.value as 'compact_vnd' | 'full_vnd';
                          updatePreferences((prev) => ({
                            ...prev,
                            account: { ...prev.account, priceDisplay: fmt },
                          }));
                          pushToast('Price display preference saved', 'neutral');
                        }}
                      >
                        <option value="compact_vnd">Compact (280k–1.4M VND)</option>
                        <option value="full_vnd">Full (280,000–1,400,000 VND)</option>
                      </Select>
                    </FormField>

                    <FormField id="settings-start-view" label="Default shopping view">
                      <Select
                        id="settings-start-view"
                        value={preferences.account.defaultStartView}
                        onChange={(e) => {
                          const view = e.target.value as 'discover' | 'map';
                          updatePreferences((prev) => ({
                            ...prev,
                            account: { ...prev.account, defaultStartView: view },
                          }));
                          pushToast('Default view updated', 'neutral');
                        }}
                      >
                        <option value="discover">Discover Directory</option>
                        <option value="map">Interactive Map</option>
                      </Select>
                    </FormField>
                  </div>

                  <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        resetPreferences();
                        pushToast('Preferences reset to LOCALFIT defaults', 'neutral');
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reset Preferences
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        signOutDemo();
                        pushToast('Signed out to Guest Explorer mode', 'neutral');
                      }}
                    >
                      <LogOut className="h-3.5 w-3.5 text-[#C83E2B]" aria-hidden="true" />
                      <span className="text-[#C83E2B]">Sign out of demo session</span>
                    </Button>
                  </div>
                </section>
              </div>
            )}

            {/* DEVELOPMENT-ONLY DEMO ROLE SWITCHER (strictly marked as dev functionality) */}
            <section
              data-section="settings-dev-demo"
              className="bg-[#FAF9F7] border border-dashed border-[#D8D8D1] rounded-xl p-5 space-y-4"
            >
              <div>
                <h3 className="font-display text-sm font-bold text-[#111111]">
                  Development Functionality — Demo Role Switcher
                </h3>
                <p className="mt-1 text-xs text-[#575752]">
                  {demoSimulationAllowed
                    ? 'Switch local preview roles to inspect shopper, contributor, shop owner, and admin portals. Demo sessions do not grant real server authentication.'
                    : 'Production security policy is active. Demo role simulation is strictly disabled.'}
                </p>
              </div>

              {demoSimulationAllowed ? (
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'guest',
                      'user',
                      'contributor',
                      'shop_owner',
                      'moderator',
                      'admin',
                    ] as UserRoleName[]
                  ).map((role) => (
                    <Button
                      key={role}
                      size="sm"
                      variant={user.role === role ? 'primary' : 'secondary'}
                      onClick={() => {
                        const ok = setDemoRole(role);
                        if (ok) {
                          pushToast(
                            `Development demo session set to ${role.replace('_', ' ')}`,
                            'neutral'
                          );
                        }
                      }}
                    >
                      {role.replace('_', ' ')}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-[#E3E3DD] bg-white p-4 flex items-start gap-3 text-xs text-[#575752]">
                  <ShieldAlert className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Demo role simulation is strictly disabled in production environments.
                  </span>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
