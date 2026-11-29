import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, CheckCircle2, Plus, ShieldAlert, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { ShopCard } from '../../components/shops/ShopCard';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Textarea } from '../../components/ui/Input';
import { EmptyState, ErrorState } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import { getSupabaseClient, getSupabaseConnectionStatus } from '../../lib/supabase';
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

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { user, demoSimulationAllowed, signInDemo, setDemoRole } = useAppState();
  const { pushToast } = useToast();
  const supaStatus = getSupabaseConnectionStatus();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      document.getElementById('auth-email')?.focus();
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      document.getElementById('auth-password')?.focus();
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        if (mode === 'register') {
          const { error: signUpErr } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { display_name: displayName.trim() || email.split('@')[0] } },
          });
          if (signUpErr) throw signUpErr;
          pushToast('Registration submitted. Check your inbox to confirm your email.', 'success');
        } else {
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (signInErr) throw signInErr;
          pushToast('Signed in via Supabase Auth', 'success');
        }
      } else {
        pushToast('Signed in with local preview session', 'success');
      }

      signInDemo(email.trim(), 'user');
      navigate('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickSwitch = (role: UserRoleName, dest: string) => {
    const allowed = setDemoRole(role);
    if (!allowed) {
      pushToast('Demo role switching is disabled in production.', 'error');
      return;
    }
    pushToast(`Preview session switched to ${role.replace('_', ' ')}`, 'neutral');
    navigate(dest);
  };

  return (
    <AppShell>
      <div className="max-w-md mx-auto space-y-6 py-4">
        <div className="border-b border-[#E3E3DD] pb-4">
          <p className="text-xs font-medium text-[#575752]">LOCALFIT Account</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#111111]">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </h1>
          <p className="mt-1.5 text-sm text-[#575752]">
            {supaStatus.configured
              ? `Connected to Supabase Auth (${supaStatus.urlHost}).`
              : 'Running in UI/UX demo preview mode. Public discovery works without an account.'}
          </p>
        </div>

        {error && <ErrorState title="Authentication error" message={error} />}

        <form onSubmit={handleSubmit} noValidate className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
          {mode === 'register' && (
            <FormField id="auth-name" label="Display Name" required>
              <Input
                id="auth-name"
                name="name"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Linh Pham"
              />
            </FormField>
          )}
          <FormField id="auth-email" label="Email" required>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </FormField>
          <FormField id="auth-password" label="Password" hint="Minimum 8 characters" required>
            <Input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </FormField>
          <Button type="submit" loading={loading} className="w-full">
            {mode === 'login' ? 'Sign in' : 'Create Account'}
          </Button>
          <p className="text-xs text-center text-[#575752]">
            {mode === 'login' ? (
              <>
                New to LOCALFIT?{' '}
                <Link to="/register" className="text-[#111111] font-medium underline underline-offset-4">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="text-[#111111] font-medium underline underline-offset-4">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </form>

        {/* Development / Preview Role Switcher — strictly disabled in production */}
        {demoSimulationAllowed && (
          <div className="bg-white border border-[#E3E3DD] rounded-xl p-5 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#111111]">
                UI/UX Demo Portal Switcher (Dev Preview Only)
              </p>
              <p className="mt-0.5 text-xs text-[#575752]">
                Active session: <strong className="text-[#111111]">{user.displayName}</strong> ({user.role})
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" onClick={() => quickSwitch('user', '/profile')}>
                Shopper View
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => quickSwitch('contributor', '/contributor/dashboard')}
              >
                Contributor View
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => quickSwitch('shop_owner', '/business/dashboard')}
              >
                Shop Owner View
              </Button>
              <Button variant="secondary" size="sm" onClick={() => quickSwitch('admin', '/admin')}>
                Admin View
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function ProfileSectionPage({
  section,
}: {
  section: 'overview' | 'saved' | 'checkins' | 'collections' | 'badges' | 'settings';
}) {
  const {
    user,
    demoSimulationAllowed,
    shops,
    savedShopSet,
    userCollections,
    createUserCollection,
    toggleShopInCollection,
    signOutDemo,
    setDemoRole,
  } = useAppState();
  const { pushToast } = useToast();

  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [colError, setColError] = useState<string | null>(null);

  useEffect(() => {
    if (section === 'checkins' || section === 'overview' || section === 'badges') {
      api.getCheckins().then((res) => setCheckins(res.checkins)).catch(() => {});
    }
  }, [section]);

  const savedShops = shops.filter((s) => savedShopSet.has(s.slug));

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

  const badges = [
    {
      id: 'badge-d1-scout',
      title: 'Saigon Rack Collector',
      requirement: 'Save 2 or more Ho Chi Minh City boutiques',
      unlocked: savedShops.length >= 2,
      progress: `${Math.min(savedShops.length, 2)} / 2 shops`,
    },
    {
      id: 'badge-curator',
      title: 'Personal List Curator',
      requirement: 'Create at least 1 custom shopping collection',
      unlocked: userCollections.length >= 1,
      progress: `${userCollections.length} / 1 list`,
    },
    {
      id: 'badge-field-log',
      title: 'Alleyway Field Logger',
      requirement: 'Have 3 or more community check-ins in feed',
      unlocked: checkins.length >= 3,
      progress: `${Math.min(checkins.length, 3)} / 3 logs`,
    },
    {
      id: 'badge-five-saves',
      title: 'Five-District Explorer',
      requirement: 'Bookmark 5 stores across Ho Chi Minh City',
      unlocked: savedShops.length >= 5,
      progress: `${Math.min(savedShops.length, 5)} / 5 shops`,
    },
  ];

  return (
    <PortalLayout
      portalTitle={user.displayName}
      portalSubtitle={`@${user.handle} · ${user.city} · Role: ${user.role}`}
      navItems={PROFILE_NAV}
    >
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
              <p className="text-xs text-[#575752]">Saved Shops</p>
              <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                {savedShops.length}
              </p>
            </div>
            <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
              <p className="text-xs text-[#575752]">Personal Collections</p>
              <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                {userCollections.length}
              </p>
            </div>
            <div className="bg-white border border-[#E3E3DD] rounded-xl p-5">
              <p className="text-xs text-[#575752]">Active Portal Access</p>
              <p className="mt-1 font-display text-lg font-semibold capitalize text-[#111111]">
                {user.role.replace('_', ' ')}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111111]">Portal Shortcuts</h2>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contributor/dashboard"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md border border-[#D8D8D1] text-sm font-medium hover:bg-[#EFEFEB] transition-colors"
              >
                Contributor Dashboard
              </Link>
              <Link
                to="/business/dashboard"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md border border-[#D8D8D1] text-sm font-medium hover:bg-[#EFEFEB] transition-colors"
              >
                Shop Owner Portal
              </Link>
              <Link
                to="/admin"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md border border-[#D8D8D1] text-sm font-medium hover:bg-[#EFEFEB] transition-colors"
              >
                Admin Control Center
              </Link>
              {user.role !== 'guest' && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    signOutDemo();
                    pushToast('Signed out to Guest mode');
                  }}
                >
                  Sign out
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'saved' && (
        <div className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            Saved Shops ({savedShops.length})
          </h2>
          {savedShops.length === 0 ? (
            <EmptyState
              title="No saved shops yet"
              description="Tap the bookmark icon on any Saigon store card or map preview to save it for your next route."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {savedShops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'checkins' && (
        <div className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#111111]">Check-in History</h2>
          {checkins.length === 0 ? (
            <EmptyState
              title="No check-ins logged"
              description="Open any shop profile to post a community or GPS visit note."
            />
          ) : (
            <div className="space-y-3">
              {checkins.map((c) => (
                <article key={c.id} className="bg-white border border-[#E3E3DD] rounded-xl p-5">
                  <div className="flex items-center justify-between text-xs text-[#575752]">
                    <Link
                      to={`/shop/${c.shopSlug}`}
                      className="font-display text-base font-semibold text-[#111111] hover:text-[#C83E2B]"
                    >
                      {c.shopName}
                    </Link>
                    <span>
                      {c.district} · {formatShortDate(c.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#575752]">{c.note}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'collections' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E3E3DD] rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-[#111111]">
              Create Personal Collection
            </h2>
            <p className="mt-1 text-xs text-[#575752]">
              Group Ho Chi Minh City boutiques for your weekend thrift runs or style boards.
            </p>
            <form onSubmit={handleCreateCollection} className="mt-4 space-y-4">
              <FormField
                id="profile-col-title"
                label="Collection Title"
                error={colError ?? undefined}
                required
              >
                <Input
                  id="profile-col-title"
                  value={newColTitle}
                  onChange={(e) => setNewColTitle(e.target.value)}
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
                  placeholder="Short notes on styles or budget…"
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
              My Lists ({userCollections.length})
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
                      No stores added yet. Open any shop profile and tap “Add to List”.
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
                              pushToast(`Removed ${shop.name} from ${col.title}`);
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
        </div>
      )}

      {section === 'badges' && (
        <div className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111111]">
              Saigon Explorer Badges
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              Milestones tracked dynamically from your bookmarks, lists, and check-ins.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {badges.map((badge) => (
              <article
                key={badge.id}
                className={`rounded-xl border p-5 flex items-start justify-between gap-4 ${
                  badge.unlocked
                    ? 'bg-white border-[#111111]'
                    : 'bg-[#FAF9F7] border-[#E3E3DD]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {badge.unlocked ? (
                      <CheckCircle2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    ) : (
                      <Award className="h-4 w-4 text-[#787872]" aria-hidden="true" />
                    )}
                    <h3 className="font-display text-base font-bold text-[#111111]">
                      {badge.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs text-[#575752]">{badge.requirement}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#111111] whitespace-nowrap">
                  {badge.unlocked ? 'Unlocked' : badge.progress}
                </span>
              </article>
            ))}
          </div>
        </div>
      )}

      {section === 'settings' && (
        <div className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111111]">
              Account &amp; Role Settings
            </h2>
            <p className="mt-1 text-sm text-[#575752]">
              {demoSimulationAllowed
                ? 'Switch development preview roles to test shopper, contributor, owner, and admin portals.'
                : 'Production security policy is active. Role changes require verified server-side authentication.'}
            </p>
          </div>

          {demoSimulationAllowed ? (
            <div className="flex flex-wrap gap-2">
              {(
                ['guest', 'user', 'contributor', 'shop_owner', 'moderator', 'admin'] as UserRoleName[]
              ).map((role) => (
                <Button
                  key={role}
                  size="sm"
                  variant={user.role === role ? 'primary' : 'secondary'}
                  onClick={() => {
                    const ok = setDemoRole(role);
                    if (ok) pushToast(`Role set to ${role}`);
                  }}
                >
                  {role.replace('_', ' ')}
                </Button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] p-4 flex items-start gap-3 text-xs text-[#575752]">
              <ShieldAlert className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Demo role simulation is strictly disabled in production environments.
              </span>
            </div>
          )}
        </div>
      )}
    </PortalLayout>
  );
}
