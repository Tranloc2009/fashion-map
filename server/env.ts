import { z } from 'zod';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().optional().default('http://localhost:3000'),
  ENABLE_EXTERNAL_INTEGRATIONS: z.enum(['true', 'false', '']).optional().default('false'),
  VITE_ENABLE_EXTERNAL_INTEGRATIONS: z.enum(['true', 'false', '']).optional().default('false'),
  VITE_SUPABASE_URL: z.string().optional().default(''),
  VITE_SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  VITE_MAP_PROVIDER: z.enum(['geoapify', 'carto-fallback']).default('carto-fallback'),
  VITE_GEOAPIFY_API_KEY: z.string().optional().default(''),
  GEOAPIFY_API_KEY: z.string().optional().default(''),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(raw: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }
  return {
    NODE_ENV: 'development',
    PORT: 3000,
    APP_URL: 'http://localhost:3000',
    ENABLE_EXTERNAL_INTEGRATIONS: 'false',
    VITE_ENABLE_EXTERNAL_INTEGRATIONS: 'false',
    VITE_SUPABASE_URL: '',
    VITE_SUPABASE_ANON_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    VITE_MAP_PROVIDER: 'carto-fallback',
    VITE_GEOAPIFY_API_KEY: '',
    GEOAPIFY_API_KEY: '',
  };
}

export function isServerExternalIntegrationsEnabled(env: ServerEnv): boolean {
  return (
    env.ENABLE_EXTERNAL_INTEGRATIONS === 'true' ||
    env.VITE_ENABLE_EXTERNAL_INTEGRATIONS === 'true'
  );
}

/**
 * Server-side guard preventing demo admin simulation from operating in production.
 */
export function isServerDemoAdminAllowed(env: ServerEnv): boolean {
  return env.NODE_ENV !== 'production';
}

/**
 * Returns ONLY non-secret runtime diagnostics safe to expose on /api/health.
 */
export function getSafePublicConfig(env: ServerEnv) {
  const externalEnabled = isServerExternalIntegrationsEnabled(env);
  const geoapifyKey = env.GEOAPIFY_API_KEY || env.VITE_GEOAPIFY_API_KEY;
  const geoapifyActive = Boolean(externalEnabled && geoapifyKey && geoapifyKey.trim().length > 0);
  const supabaseActive = Boolean(externalEnabled && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY);

  return {
    environment: env.NODE_ENV,
    externalIntegrationsPaused: !externalEnabled,
    demoRoleSimulationAllowed: isServerDemoAdminAllowed(env),
    supabaseConfigured: supabaseActive,
    geoapifyConfigured: geoapifyActive,
    mapProvider: geoapifyActive ? 'geoapify' : 'carto-fallback',
  };
}
