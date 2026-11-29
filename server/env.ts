import { z } from 'zod';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().optional().default('http://localhost:3000'),
  VITE_SUPABASE_URL: z.string().optional().default(''),
  VITE_SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  VITE_MAP_PROVIDER: z.enum(['geoapify', 'carto-fallback']).default('geoapify'),
  VITE_GEOAPIFY_API_KEY: z.string().optional().default(''),
  GEOAPIFY_API_KEY: z.string().optional().default(''),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (parsed.success) {
    return parsed.data;
  }
  return {
    NODE_ENV: 'development',
    PORT: 3000,
    APP_URL: 'http://localhost:3000',
    VITE_SUPABASE_URL: '',
    VITE_SUPABASE_ANON_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    VITE_MAP_PROVIDER: 'geoapify',
    VITE_GEOAPIFY_API_KEY: '',
    GEOAPIFY_API_KEY: '',
  };
}

/**
 * Returns ONLY non-secret runtime diagnostics safe to expose on /api/health.
 */
export function getSafePublicConfig(env: ServerEnv) {
  const geoapifyKey = env.GEOAPIFY_API_KEY || env.VITE_GEOAPIFY_API_KEY;
  return {
    environment: env.NODE_ENV,
    supabaseConfigured: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
    geoapifyConfigured: Boolean(geoapifyKey && geoapifyKey.trim().length > 0),
    mapProvider: geoapifyKey ? 'geoapify' : 'carto-fallback',
  };
}
