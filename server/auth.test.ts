import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateRequest,
  canManageClaimedShop,
  extractBearerToken,
  hasAnyRole,
  type AuthPrincipal,
} from './auth';
import { getServerEnv } from './env';

const prodEnv = getServerEnv({
  NODE_ENV: 'production',
  ENABLE_EXTERNAL_INTEGRATIONS: 'true',
  VITE_SUPABASE_URL: 'https://demo.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'anon-key',
});

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('extractBearerToken only accepts bearer authorization values', () => {
  assert.equal(extractBearerToken('Bearer abc123'), 'abc123');
  assert.equal(extractBearerToken('bearer abc123'), 'abc123');
  assert.equal(extractBearerToken('Basic abc123'), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('production ignores client-sent admin role without a verified token', async () => {
  const result = await authenticateRequest(
    { headers: {}, body: { actorRole: 'admin', reviewerId: 'user-admin-01' } },
    prodEnv
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 401);
});

test('production rejects an invalid bearer token', async () => {
  const fetchFn = async () => jsonResponse({ message: 'invalid' }, 401);
  const result = await authenticateRequest(
    { headers: { authorization: 'Bearer bad-token' }, body: { actorRole: 'admin' } },
    prodEnv,
    { fetchFn: fetchFn as typeof fetch }
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 401);
});

test('verified Supabase roles override client-sent role fields', async () => {
  const fetchFn = async (url: string | URL | Request) => {
    const href = String(url);
    if (href.includes('/auth/v1/user')) {
      return jsonResponse({
        id: 'verified-admin-id',
        email: 'admin@example.com',
        user_metadata: { display_name: 'Verified Admin' },
      });
    }
    return jsonResponse([{ role: 'admin' }]);
  };

  const result = await authenticateRequest(
    { headers: { authorization: 'Bearer good-token' }, body: { actorRole: 'user' } },
    prodEnv,
    { fetchFn: fetchFn as typeof fetch }
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.principal.id, 'verified-admin-id');
    assert.equal(result.principal.displayName, 'Verified Admin');
    assert.equal(hasAnyRole(result.principal, ['admin']), true);
    assert.equal(result.principal.source, 'supabase');
  }
});

test('verified non-admin user does not gain admin role from request body', async () => {
  const fetchFn = async (url: string | URL | Request) => {
    const href = String(url);
    if (href.includes('/auth/v1/user')) {
      return jsonResponse({ id: 'verified-user-id', email: 'user@example.com' });
    }
    return jsonResponse([{ role: 'user' }]);
  };

  const result = await authenticateRequest(
    { headers: { authorization: 'Bearer good-token' }, body: { actorRole: 'admin' } },
    prodEnv,
    { fetchFn: fetchFn as typeof fetch }
  );

  assert.equal(result.ok, true);
  if (result.ok) assert.equal(hasAnyRole(result.principal, ['admin', 'moderator']), false);
});

test('local demo principal still honors simulated role for preview checks', async () => {
  const devEnv = getServerEnv({ NODE_ENV: 'development' });
  const result = await authenticateRequest(
    { headers: {}, body: { actorRole: 'user' } },
    devEnv,
    { demoFallbackRole: 'admin' }
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.principal.source, 'demo');
    assert.equal(hasAnyRole(result.principal, ['admin']), false);
  }
});

test('shop ownership requires an approved claim matching the verified email', () => {
  const owner: AuthPrincipal = {
    id: 'owner-id',
    email: 'studio@tinhtram.vn',
    displayName: 'Owner',
    roles: ['shop_owner'],
    source: 'supabase',
  };
  const otherOwner: AuthPrincipal = { ...owner, id: 'other-id', email: 'other@example.com' };
  const shop = { slug: 'tinh-tram-studio', isClaimed: true };
  const claims = [
    {
      id: 'claim-01',
      shopSlug: 'tinh-tram-studio',
      shopName: 'Tinh Tram Studio',
      district: 'District 1',
      ownerName: 'Owner',
      workEmail: 'studio@tinhtram.vn',
      phone: '',
      proofOfOwnership: 'proof',
      status: 'approved' as const,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  assert.equal(canManageClaimedShop(owner, shop, claims), true);
  assert.equal(canManageClaimedShop(otherOwner, shop, claims), false);
});
