import { z } from 'zod';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().optional().default('http://localhost:3000'),
  ENABLE_EXTERNAL_INTEGRATIONS: z.enum(['true', 'false', '']).optional().default('false'),
  VITE_ENABLE_EXTERNAL_INTEGRATIONS: z.enum(['true', 'false', '']).optional().default('false'),
  VITE_SUPABASE_URL: z.string().url().optional().or(z.literal('')).default(''),
  VITE_SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  RATE_LIMIT_ENABLED: z.enum(['true', 'false', '']).optional().default('true'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3600000).default(60000),
  RATE_LIMIT_WRITE_MAX: z.coerce.number().int().min(1).max(10000).default(30),
  RATE_LIMIT_STRICT_MAX: z.coerce.number().int().min(1).max(10000).default(10),
  VITE_MAP_PROVIDER: z.enum(['geoapify', 'carto-fallback']).default('carto-fallback'),
  VITE_GEOAPIFY_API_KEY: z.string().optional().default(''),
  GEOAPIFY_API_KEY: z.string().optional().default(''),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(raw: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => issue.path.join('.') || 'environment')
      .join(', ');
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }
  return parsed.data;
}

export function isServerSupabaseConfigured(env: ServerEnv): boolean {
  return Boolean(
    isServerExternalIntegrationsEnabled(env) &&
      env.VITE_SUPABASE_URL &&
      env.VITE_SUPABASE_ANON_KEY
  );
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
  const supabaseActive = isServerSupabaseConfigured(env);

  return {
    environment: env.NODE_ENV,
    externalIntegrationsPaused: !externalEnabled,
    demoRoleSimulationAllowed: isServerDemoAdminAllowed(env),
    supabaseConfigured: supabaseActive,
    geoapifyConfigured: geoapifyActive,
    mapProvider: geoapifyActive ? 'geoapify' : 'carto-fallback',
  };
}
