import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessRoute, getRouteAccessDecision } from './routeGuard';

test('route guard keeps public routes open to guests', () => {
  assert.equal(canAccessRoute('/', 'guest'), true);
  assert.equal(canAccessRoute('/map', 'guest'), true);
  assert.equal(canAccessRoute('/business/claim', 'guest'), true);
  assert.equal(canAccessRoute('/contributors/invite/token-1', 'guest'), true);
});

test('route guard redirects guests from protected routes to login', () => {
  assert.deepEqual(getRouteAccessDecision('/profile', 'guest'), {
    allowed: false,
    redirectTo: '/login',
  });
  assert.deepEqual(getRouteAccessDecision('/admin/shops', 'guest'), {
    allowed: false,
    redirectTo: '/login',
  });
});

test('route guard enforces portal roles from the route registry', () => {
  assert.equal(canAccessRoute('/profile/settings', 'user'), true);
  assert.equal(canAccessRoute('/contributor/tasks', 'user'), false);
  assert.equal(canAccessRoute('/contributor/tasks', 'contributor'), true);
  assert.equal(canAccessRoute('/admin/users', 'moderator'), false);
  assert.equal(canAccessRoute('/admin/users', 'admin'), true);
  assert.equal(canAccessRoute('/business/deals', 'shop_owner'), true);
  assert.equal(canAccessRoute('/business/deals', 'contributor'), false);
});
