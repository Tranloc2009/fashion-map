import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getClientEnv,
  isExternalIntegrationsEnabled,
  isSupabaseConfigured,
} from '../config/env';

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

export async function getSupabaseAccessToken(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) return null;
  return data.session?.access_token ?? null;
}

export interface SupabaseConnectionStatus {
  configured: boolean;
  paused: boolean;
  urlHost: string | null;
  mode: 'live-supabase' | 'local-demo-preview';
}

export function getSupabaseConnectionStatus(): SupabaseConnectionStatus {
  const env = getClientEnv();
  const paused = !isExternalIntegrationsEnabled(env);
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
    paused,
    urlHost,
    mode: configured ? 'live-supabase' : 'local-demo-preview',
  };
}
