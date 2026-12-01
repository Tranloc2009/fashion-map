import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getClientEnv,
  isDemoRoleSimulationAllowed,
  isExternalIntegrationsEnabled,
  isGeoapifyClientConfigured,
  isSupabaseConfigured,
} from './env';
import {
  getSafePublicConfig,
  getServerEnv,
  isServerDemoAdminAllowed,
  isServerExternalIntegrationsEnabled,
} from '../../server/env';

test('client starts cleanly with zero API keys and external integrations paused by default', () => {
  const env = getClientEnv({});
  assert.equal(isExternalIntegrationsEnabled(env), false);
  assert.equal(isSupabaseConfigured(env), false);
  assert.equal(isGeoapifyClientConfigured(env), false);
  assert.equal(env.VITE_MAP_PROVIDER, 'carto-fallback');
});

test('client keeps Supabase and Geoapify paused even if keys exist while external integrations flag is false', () => {
  const env = getClientEnv({
    VITE_ENABLE_EXTERNAL_INTEGRATIONS: 'false',
    VITE_SUPABASE_URL: 'https://demo.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'sample_anon_value',
    VITE_GEOAPIFY_API_KEY: 'sample_geo_value',
  });
  assert.equal(isExternalIntegrationsEnabled(env), false);
  assert.equal(isSupabaseConfigured(env), false);
  assert.equal(isGeoapifyClientConfigured(env), false);
});

test('client strictly blocks demo admin/role simulation in production env or Vite PROD builds', () => {
  const devEnv = getClientEnv({ VITE_APP_ENV: 'development' });
  const prodEnv = getClientEnv({ VITE_APP_ENV: 'production' });

  assert.equal(isDemoRoleSimulationAllowed(devEnv, false), true);
  assert.equal(isDemoRoleSimulationAllowed(devEnv, true), false);
  assert.equal(isDemoRoleSimulationAllowed(prodEnv, false), false);
  assert.equal(isDemoRoleSimulationAllowed(prodEnv, true), false);
});

test('server env runs with zero API keys and strictly disables demo admin in production', () => {
  const devServer = getServerEnv({});
  assert.equal(isServerExternalIntegrationsEnabled(devServer), false);
  assert.equal(isServerDemoAdminAllowed(devServer), true);

  const safeDev = getSafePublicConfig(devServer);
  assert.equal(safeDev.externalIntegrationsPaused, true);
  assert.equal(safeDev.mapProvider, 'carto-fallback');
  assert.equal(safeDev.demoRoleSimulationAllowed, true);

  const prodServer = getServerEnv({ NODE_ENV: 'production' });
  assert.equal(isServerDemoAdminAllowed(prodServer), false);
  assert.equal(getSafePublicConfig(prodServer).demoRoleSimulationAllowed, false);
});

test('server env fails closed on invalid production-relevant configuration', () => {
  assert.throws(() => getServerEnv({ NODE_ENV: 'staging' }), /Invalid server environment/);
  assert.throws(
    () => getServerEnv({ NODE_ENV: 'production', VITE_SUPABASE_URL: 'not-a-url' }),
    /Invalid server environment/
  );
});
