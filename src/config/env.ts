import { z } from 'zod';

const clientEnvSchema = z.object({
  VITE_APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  VITE_ENABLE_EXTERNAL_INTEGRATIONS: z
    .enum(['true', 'false', ''])
    .optional()
    .default('false'),
  VITE_SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
  VITE_MAP_PROVIDER: z.enum(['geoapify', 'carto-fallback']).default('carto-fallback'),
  VITE_GEOAPIFY_API_KEY: z.string().optional().or(z.literal('')),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

let cachedEnv: ClientEnv | null = null;

export function getClientEnv(rawSource?: Record<string, string | undefined>): ClientEnv {
  if (!rawSource && cachedEnv) {
    return cachedEnv;
  }

  const metaEnv =
    rawSource ??
    ((typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string> }).env) || {});

  const parsed = clientEnvSchema.safeParse({
    VITE_APP_ENV: metaEnv.VITE_APP_ENV || 'development',
    VITE_ENABLE_EXTERNAL_INTEGRATIONS: metaEnv.VITE_ENABLE_EXTERNAL_INTEGRATIONS || 'false',
    VITE_SUPABASE_URL: metaEnv.VITE_SUPABASE_URL || '',
    VITE_SUPABASE_ANON_KEY: metaEnv.VITE_SUPABASE_ANON_KEY || '',
    VITE_MAP_PROVIDER: metaEnv.VITE_MAP_PROVIDER || 'carto-fallback',
    VITE_GEOAPIFY_API_KEY: metaEnv.VITE_GEOAPIFY_API_KEY || '',
  });

  const value: ClientEnv = parsed.success
    ? parsed.data
    : {
        VITE_APP_ENV: 'development',
        VITE_ENABLE_EXTERNAL_INTEGRATIONS: 'false',
        VITE_SUPABASE_URL: '',
        VITE_SUPABASE_ANON_KEY: '',
        VITE_MAP_PROVIDER: 'carto-fallback',
        VITE_GEOAPIFY_API_KEY: '',
      };

  if (!rawSource) {
    cachedEnv = value;
  }
  return value;
}

/**
 * External Supabase & Geoapify connections stay paused during UI/UX preview
 * unless explicitly enabled via VITE_ENABLE_EXTERNAL_INTEGRATIONS="true".
 */
export function isExternalIntegrationsEnabled(env: ClientEnv = getClientEnv()): boolean {
  return env.VITE_ENABLE_EXTERNAL_INTEGRATIONS === 'true';
}

export function isSupabaseConfigured(env: ClientEnv = getClientEnv()): boolean {
  if (!isExternalIntegrationsEnabled(env)) {
    return false;
  }
  return Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY);
}

export function isGeoapifyClientConfigured(env: ClientEnv = getClientEnv()): boolean {
  if (!isExternalIntegrationsEnabled(env)) {
    return false;
  }
  return Boolean(env.VITE_GEOAPIFY_API_KEY && env.VITE_GEOAPIFY_API_KEY.trim().length > 0);
}

/**
 * Strict production safeguard: demo admin/role simulation MUST NEVER run in production.
 */
export function isDemoRoleSimulationAllowed(
  env: ClientEnv = getClientEnv(),
  viteProdFlag?: boolean
): boolean {
  const isProdBuild =
    viteProdFlag !== undefined
      ? viteProdFlag
      : typeof import.meta !== 'undefined' &&
        Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);

  if (isProdBuild || env.VITE_APP_ENV === 'production') {
    return false;
  }
  return true;
}
