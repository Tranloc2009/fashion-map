import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getClientEnv,
  isExternalIntegrationsEnabled,
  isSupabaseConfigured,
} from '../config/env';
import { mapSupabaseSessionToAppUser } from './session';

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

export async function loadSupabaseAppUser(
  client: SupabaseClient | null = getSupabaseClient()
): Promise<import('../types/domain').AppUser | null> {
  if (!client) return null;
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (sessionError || !user) return null;

  const [{ data: profile }, { data: roles }] = await Promise.all([
    client.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    client.from('user_roles').select('role').eq('user_id', user.id),
  ]);
  return mapSupabaseSessionToAppUser(user, profile ?? null, roles ?? []);
}

export async function signInWithSupabase(email: string, password: string) {
  const client = getSupabaseClient();
  if (!client) return { user: null, error: new Error('Supabase is not configured.') };
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { user: null, error };
  return { user: await loadSupabaseAppUser(client), error: null };
}

export async function registerWithSupabase(params: {
  displayName: string;
  username: string;
  email: string;
  password: string;
}) {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, needsEmailConfirmation: false, error: new Error('Supabase is not configured.') };
  }
  const { data, error } = await client.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: {
        display_name: params.displayName,
        username: params.username,
      },
    },
  });
  if (error) return { user: null, needsEmailConfirmation: false, error };

  if (data.session?.user) {
    // Best-effort profile bootstrap. The bootstrap RLS migration allows a
    // signed-in user to insert only their own profile and default user role.
    await client.from('profiles').upsert(
      {
        id: data.session.user.id,
        handle: params.username.trim().toLowerCase(),
        display_name: params.displayName.trim(),
        city: 'Ho Chi Minh City',
      },
      { onConflict: 'id' }
    );
    await client.from('user_roles').upsert(
      { user_id: data.session.user.id, role: 'user' },
      { onConflict: 'user_id,role' }
    );
    return {
      user: await loadSupabaseAppUser(client),
      needsEmailConfirmation: false,
      error: null,
    };
  }

  return { user: null, needsEmailConfirmation: true, error: null };
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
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
