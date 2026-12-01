import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppStateProvider, useAppState } from './hooks/useAppState';
import { getRouteAccessDecision } from './lib/routeGuard';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './features/discovery/HomePage';
import {
  MAGIC_UI_SHOWCASE_PATH,
  isDevShowcaseEnabled,
} from './lib/magicUiShowcase';

const DEV_SHOWCASE_ENABLED = isDevShowcaseEnabled(
  import.meta.env.DEV,
  import.meta.env.MODE
);
const MagicUiShowcasePage = DEV_SHOWCASE_ENABLED
  ? lazy(() =>
      import('./features/dev/MagicUiShowcasePage').then((m) => ({
        default: m.MagicUiShowcasePage,
      }))
    )
  : null;

// Lazy-load secondary route bundles (especially MapLibre GL JS on /map) for fast initial paint
const DiscoverPage = lazy(() =>
  import('./features/discovery/DiscoverAndDirectoryPages').then((m) => ({
    default: m.DiscoverPage,
  }))
);
const ShopsDirectoryPage = lazy(() =>
  import('./features/discovery/DiscoverAndDirectoryPages').then((m) => ({
    default: m.ShopsDirectoryPage,
  }))
);
const TaxonomyPage = lazy(() =>
  import('./features/discovery/DiscoverAndDirectoryPages').then((m) => ({
    default: m.TaxonomyPage,
  }))
);
const MapPage = lazy(() =>
  import('./features/map/MapPage').then((m) => ({ default: m.MapPage }))
);
const ShopProfilePage = lazy(() =>
  import('./features/shops/ShopProfilePage').then((m) => ({ default: m.ShopProfilePage }))
);
const CheckinsPage = lazy(() =>
  import('./features/community/CheckinsFeedPage').then((m) => ({ default: m.CheckinsFeedPage }))
);
const CreateCheckinPage = lazy(() =>
  import('./features/community/CreateCheckinPage').then((m) => ({ default: m.CreateCheckinPage }))
);
const CollectionsPage = lazy(() =>
  import('./features/community/CommunityPages').then((m) => ({ default: m.CollectionsPage }))
);
const ContributorsPublicPage = lazy(() =>
  import('./features/contributors/ContributorRecruitmentPage').then((m) => ({
    default: m.ContributorRecruitmentPage,
  }))
);
const ContributorInvitationPage = lazy(() =>
  import('./features/contributors/ContributorInvitationPage').then((m) => ({
    default: m.ContributorInvitationPage,
  }))
);
const DealsPage = lazy(() =>
  import('./features/community/CommunityPages').then((m) => ({ default: m.DealsPage }))
);
const RoutesPage = lazy(() =>
  import('./features/community/CommunityPages').then((m) => ({ default: m.RoutesPage }))
);
const StaticEditorialPage = lazy(() =>
  import('./features/community/CommunityPages').then((m) => ({
    default: m.StaticEditorialPage,
  }))
);
const SubmitShopPage = lazy(() =>
  import('./features/community/CommunityPages').then((m) => ({ default: m.SubmitShopPage }))
);
const AuthPage = lazy(() =>
  import('./features/authentication/AuthAndProfilePages').then((m) => ({ default: m.AuthPage }))
);
const ProfileSectionPage = lazy(() =>
  import('./features/authentication/AuthAndProfilePages').then((m) => ({
    default: m.ProfileSectionPage,
  }))
);
const ContributorPortalPage = lazy(() =>
  import('./features/contributors/ContributorPages').then((m) => ({
    default: m.ContributorPortalPage,
  }))
);
const AdminPortalPage = lazy(() =>
  import('./features/admin/AdminPages').then((m) => ({ default: m.AdminPortalPage }))
);
const BusinessPortalPage = lazy(() =>
  import('./features/business/BusinessPages').then((m) => ({ default: m.BusinessPortalPage }))
);

function ProtectedRoute({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const { user, authReady } = useAppState();
  if (!authReady) {
    return <RouteFallback />;
  }
  const decision = getRouteAccessDecision(path, user.role);
  if (!decision.allowed) {
    return <Navigate to={decision.redirectTo} replace state={{ from: path }} />;
  }
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <AppShell>
      <div className="py-12 space-y-6" role="status" aria-label="Loading page">
        <div className="h-8 w-56 rounded-md bg-[#EAEAE4] animate-pulse" />
        <div className="h-4 w-96 max-w-full rounded-md bg-[#EFEFEB] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div className="h-64 rounded-lg bg-[#EAEAE4] animate-pulse" />
          <div className="h-64 rounded-lg bg-[#EAEAE4] animate-pulse" />
          <div className="h-64 rounded-lg bg-[#EAEAE4] animate-pulse" />
        </div>
      </div>
    </AppShell>
  );
}

function NotFoundPage() {
  return (
    <AppShell>
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <p className="font-mono text-xs text-[#787872]">404</p>
        <h1 className="font-display text-3xl font-bold text-[#111111]">Page not found</h1>
        <p className="text-sm text-[#575752]">
          The route you requested does not exist in LOCALFIT’s Ho Chi Minh City directory.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium"
          >
            Back Home
          </Link>
          <Link
            to="/map"
            className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium"
          >
            Open Map
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTop />
        <AppStateProvider>
          <ToastProvider>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* PUBLIC ROUTES (17) */}
                <Route path="/" element={<HomePage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/shops" element={<ShopsDirectoryPage />} />
                <Route path="/shop/:slug" element={<ShopProfilePage />} />
                <Route path="/category/:slug" element={<TaxonomyPage mode="category" />} />
                <Route path="/style/:slug" element={<TaxonomyPage mode="style" />} />
                <Route path="/area/:slug" element={<TaxonomyPage mode="area" />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/deals" element={<DealsPage />} />
                <Route path="/routes" element={<RoutesPage />} />
                <Route path="/checkins" element={<CheckinsPage />} />
                <Route path="/checkin/create" element={<CreateCheckinPage />} />
                <Route path="/contributors" element={<ContributorsPublicPage />} />
                <Route path="/contributors/invite" element={<ContributorInvitationPage />} />
                <Route path="/contributors/invite/:token" element={<ContributorInvitationPage />} />
                <Route path="/submit-shop" element={<SubmitShopPage />} />
                <Route path="/about" element={<StaticEditorialPage type="about" />} />
                <Route path="/privacy" element={<StaticEditorialPage type="privacy" />} />
                <Route path="/terms" element={<StaticEditorialPage type="terms" />} />

                {/* USER ROUTES (8) */}
                <Route path="/login" element={<AuthPage mode="login" />} />
                <Route path="/register" element={<AuthPage mode="register" />} />
                <Route path="/profile" element={<ProtectedRoute path="/profile"><ProfileSectionPage section="overview" /></ProtectedRoute>} />
                <Route path="/profile/saved" element={<ProtectedRoute path="/profile/saved"><ProfileSectionPage section="saved" /></ProtectedRoute>} />
                <Route path="/profile/checkins" element={<ProtectedRoute path="/profile/checkins"><ProfileSectionPage section="checkins" /></ProtectedRoute>} />
                <Route
                  path="/profile/collections"
                  element={<ProtectedRoute path="/profile/collections"><ProfileSectionPage section="collections" /></ProtectedRoute>}
                />
                <Route path="/profile/badges" element={<ProtectedRoute path="/profile/badges"><ProfileSectionPage section="badges" /></ProtectedRoute>} />
                <Route path="/profile/settings" element={<ProtectedRoute path="/profile/settings"><ProfileSectionPage section="settings" /></ProtectedRoute>} />

                {/* CONTRIBUTOR ROUTES (5) */}
                <Route
                  path="/contributor/dashboard"
                  element={<ProtectedRoute path="/contributor/dashboard"><ContributorPortalPage section="dashboard" /></ProtectedRoute>}
                />
                <Route
                  path="/contributor/tasks"
                  element={<ProtectedRoute path="/contributor/tasks"><ContributorPortalPage section="tasks" /></ProtectedRoute>}
                />
                <Route
                  path="/contributor/submissions"
                  element={<ProtectedRoute path="/contributor/submissions"><ContributorPortalPage section="submissions" /></ProtectedRoute>}
                />
                <Route
                  path="/contributor/rewards"
                  element={<ProtectedRoute path="/contributor/rewards"><ContributorPortalPage section="rewards" /></ProtectedRoute>}
                />
                <Route
                  path="/contributor/campaigns"
                  element={<ProtectedRoute path="/contributor/campaigns"><ContributorPortalPage section="campaigns" /></ProtectedRoute>}
                />

                {/* ADMIN ROUTES (16) */}
                <Route path="/admin" element={<ProtectedRoute path="/admin"><AdminPortalPage section="overview" /></ProtectedRoute>} />
                <Route path="/admin/shops" element={<ProtectedRoute path="/admin/shops"><AdminPortalPage section="shops" /></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute path="/admin/users"><AdminPortalPage section="users" /></ProtectedRoute>} />
                <Route
                  path="/admin/contributors"
                  element={<ProtectedRoute path="/admin/contributors"><AdminPortalPage section="contributors" /></ProtectedRoute>}
                />
                <Route
                  path="/admin/applications"
                  element={<ProtectedRoute path="/admin/applications"><AdminPortalPage section="applications" /></ProtectedRoute>}
                />
                <Route
                  path="/admin/invitations"
                  element={<ProtectedRoute path="/admin/invitations"><AdminPortalPage section="invitations" /></ProtectedRoute>}
                />
                <Route path="/admin/campaigns" element={<ProtectedRoute path="/admin/campaigns"><AdminPortalPage section="campaigns" /></ProtectedRoute>} />
                <Route path="/admin/tasks" element={<ProtectedRoute path="/admin/tasks"><AdminPortalPage section="tasks" /></ProtectedRoute>} />
                <Route
                  path="/admin/submissions"
                  element={<ProtectedRoute path="/admin/submissions"><AdminPortalPage section="submissions" /></ProtectedRoute>}
                />
                <Route path="/admin/checkins" element={<ProtectedRoute path="/admin/checkins"><AdminPortalPage section="checkins" /></ProtectedRoute>} />
                <Route path="/admin/reviews" element={<ProtectedRoute path="/admin/reviews"><AdminPortalPage section="reviews" /></ProtectedRoute>} />
                <Route path="/admin/reports" element={<ProtectedRoute path="/admin/reports"><AdminPortalPage section="reports" /></ProtectedRoute>} />
                <Route path="/admin/rewards" element={<ProtectedRoute path="/admin/rewards"><AdminPortalPage section="rewards" /></ProtectedRoute>} />
                <Route path="/admin/payouts" element={<ProtectedRoute path="/admin/payouts"><AdminPortalPage section="payouts" /></ProtectedRoute>} />
                <Route
                  path="/admin/data-quality"
                  element={<ProtectedRoute path="/admin/data-quality"><AdminPortalPage section="data-quality" /></ProtectedRoute>}
                />
                <Route path="/admin/settings" element={<ProtectedRoute path="/admin/settings"><AdminPortalPage section="settings" /></ProtectedRoute>} />

                {/* BUSINESS ROUTES (5) */}
                <Route path="/business/claim" element={<BusinessPortalPage section="claim" />} />
                <Route
                  path="/business/dashboard"
                  element={<ProtectedRoute path="/business/dashboard"><BusinessPortalPage section="dashboard" /></ProtectedRoute>}
                />
                <Route
                  path="/business/profile"
                  element={<ProtectedRoute path="/business/profile"><BusinessPortalPage section="profile" /></ProtectedRoute>}
                />
                <Route path="/business/deals" element={<ProtectedRoute path="/business/deals"><BusinessPortalPage section="deals" /></ProtectedRoute>} />
                <Route
                  path="/business/analytics"
                  element={<ProtectedRoute path="/business/analytics"><BusinessPortalPage section="analytics" /></ProtectedRoute>}
                />

                {DEV_SHOWCASE_ENABLED && MagicUiShowcasePage ? (
                  <Route path={MAGIC_UI_SHOWCASE_PATH} element={<MagicUiShowcasePage />} />
                ) : null}

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </ToastProvider>
        </AppStateProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
