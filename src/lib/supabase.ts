import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getClientEnv, isSupabaseConfigured } from '../config/env';

let browserClient: SupabaseClient | null = null;

export const STORAGE_BUCKETS = {
  shopPhotos: 'shop-photos',
  submissionEvidence: 'submission-evidence',
  checkinMedia: 'checkin-media',
} as const;

export function getSupabaseClient(): SupabaseClient | null {
  if (browserClient) {
    return browserClient;
  }

  const env = getClientEnv();
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  browserClient = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return browserClient;
}

export interface SupabaseConnectionStatus {
  configured: boolean;
  urlHost: string | null;
  mode: 'live-supabase' | 'local-foundation-api';
}

export function getSupabaseConnectionStatus(): SupabaseConnectionStatus {
  const env = getClientEnv();
  const configured = isSupabaseConfigured(env);
  let urlHost: string | null = null;
  if (configured && env.VITE_SUPABASE_URL) {
    try {
      urlHost = new URL(env.VITE_SUPABASE_URL).host;
    } catch {
      urlHost = null;
    }
  }
  return {
    configured,
    urlHost,
    mode: configured ? 'live-supabase' : 'local-foundation-api',
  };
}
