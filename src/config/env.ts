import { z } from 'zod';

const clientEnvSchema = z.object({
  VITE_APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  VITE_SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
  VITE_MAP_PROVIDER: z.enum(['geoapify', 'carto-fallback']).default('geoapify'),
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
    VITE_SUPABASE_URL: metaEnv.VITE_SUPABASE_URL || '',
    VITE_SUPABASE_ANON_KEY: metaEnv.VITE_SUPABASE_ANON_KEY || '',
    VITE_MAP_PROVIDER: metaEnv.VITE_MAP_PROVIDER || 'geoapify',
    VITE_GEOAPIFY_API_KEY: metaEnv.VITE_GEOAPIFY_API_KEY || '',
  });

  const value: ClientEnv = parsed.success
    ? parsed.data
    : {
        VITE_APP_ENV: 'development',
        VITE_SUPABASE_URL: '',
        VITE_SUPABASE_ANON_KEY: '',
        VITE_MAP_PROVIDER: 'geoapify',
        VITE_GEOAPIFY_API_KEY: '',
      };

  if (!rawSource) {
    cachedEnv = value;
  }
  return value;
}

export function isSupabaseConfigured(env: ClientEnv = getClientEnv()): boolean {
  return Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY);
}

export function isGeoapifyClientConfigured(env: ClientEnv = getClientEnv()): boolean {
  return Boolean(env.VITE_GEOAPIFY_API_KEY && env.VITE_GEOAPIFY_API_KEY.trim().length > 0);
}
