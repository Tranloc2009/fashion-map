import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_REGISTRY, getRoutesByPortal } from './routes';

const REQUIRED_PATHS = [
  // PUBLIC
  '/', '/discover', '/map', '/shops', '/shop/:slug', '/category/:slug',
  '/style/:slug', '/area/:slug', '/collections', '/deals', '/routes',
  '/checkins', '/contributors', '/submit-shop', '/about', '/privacy', '/terms',
  // USER
  '/login', '/register', '/profile', '/profile/saved', '/profile/checkins',
  '/profile/collections', '/profile/badges', '/profile/settings',
  // CONTRIBUTOR
  '/contributor/dashboard', '/contributor/tasks', '/contributor/submissions',
  '/contributor/rewards', '/contributor/campaigns',
  // ADMIN
  '/admin', '/admin/shops', '/admin/users', '/admin/contributors',
  '/admin/applications', '/admin/invitations', '/admin/campaigns',
  '/admin/tasks', '/admin/submissions', '/admin/checkins', '/admin/reviews',
  '/admin/reports', '/admin/rewards', '/admin/payouts', '/admin/data-quality',
  '/admin/settings',
  // BUSINESS
  '/business/claim', '/business/dashboard', '/business/profile',
  '/business/deals', '/business/analytics',
];

test('ROUTE_REGISTRY contains every required foundation route without duplicates', () => {
  const registeredPaths = ROUTE_REGISTRY.map((r) => r.path);
  const uniquePaths = new Set(registeredPaths);
  assert.equal(uniquePaths.size, registeredPaths.length, 'Duplicate routes detected');

  for (const requiredPath of REQUIRED_PATHS) {
    assert.ok(uniquePaths.has(requiredPath), `Missing required route: ${requiredPath}`);
  }
});

test('portal route counts match specification', () => {
  assert.equal(getRoutesByPortal('public').length, 17);
  assert.equal(getRoutesByPortal('user').length, 8);
  assert.equal(getRoutesByPortal('contributor').length, 5);
  assert.equal(getRoutesByPortal('admin').length, 16);
  assert.equal(getRoutesByPortal('business').length, 5);
});
