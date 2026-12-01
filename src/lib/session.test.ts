import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSupabaseSessionToAppUser, pickPrimaryRole } from './session';

test('pickPrimaryRole uses the highest-privilege known role', () => {
  assert.equal(pickPrimaryRole(['user', 'contributor', 'admin']), 'admin');
  assert.equal(pickPrimaryRole(['user', 'shop_owner']), 'shop_owner');
  assert.equal(pickPrimaryRole(['unknown']), 'user');
});

test('mapSupabaseSessionToAppUser prefers profile fields and marks a real session', () => {
  const user = mapSupabaseSessionToAppUser(
    {
      id: '00000000-0000-4000-8000-000000000001',
      email: 'linh@example.com',
      created_at: '2026-11-01T00:00:00Z',
      user_metadata: { username: 'fallback', display_name: 'Fallback Name' },
    },
    {
      id: '00000000-0000-4000-8000-000000000001',
      handle: 'linh.pham',
      display_name: 'Linh Pham',
      bio: 'Vintage hunter',
      city: 'Ho Chi Minh City',
      created_at: '2026-11-02T00:00:00Z',
    },
    [{ role: 'user' }, { role: 'contributor' }]
  );

  assert.equal(user.handle, 'linh.pham');
  assert.equal(user.displayName, 'Linh Pham');
  assert.equal(user.role, 'contributor');
  assert.equal(user.isDemoSession, false);
  assert.equal(user.joinedAt, '2026-11-02');
});

test('mapSupabaseSessionToAppUser falls back to metadata and email handle', () => {
  const user = mapSupabaseSessionToAppUser(
    {
      id: '00000000-0000-4000-8000-000000000002',
      email: 'Minh.Khanh+scout@example.com',
      user_metadata: { display_name: 'Minh Khanh' },
    },
    null,
    []
  );

  assert.equal(user.displayName, 'Minh Khanh');
  assert.equal(user.handle, 'minh.khanhscout');
  assert.equal(user.role, 'user');
  assert.equal(user.isDemoSession, false);
});
