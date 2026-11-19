import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function isValidPublicConfig(url: string, anonKey: string): boolean {
  return (
    Boolean(url) &&
    Boolean(anonKey) &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-supabase-anon')
  );
}

const supabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_URL
    ? String(import.meta.env.VITE_SUPABASE_URL).trim()
    : '';
const supabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_ANON_KEY
    ? String(import.meta.env.VITE_SUPABASE_ANON_KEY).trim()
    : '';

export const SUPABASE_CONFIG_ERROR =
  'Supabase public credentials (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured in the environment.';

function buildClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured = isValidPublicConfig(supabaseUrl, supabaseAnonKey);
export let supabase: SupabaseClient | null = isSupabaseConfigured
  ? buildClient(supabaseUrl, supabaseAnonKey)
  : null;

export function getSupabaseClient(): SupabaseClient | null {
  return supabase;
}

export function getIsSupabaseConfigured(): boolean {
  return isSupabaseConfigured;
}

let runtimeInitPromise: Promise<boolean> | null = null;

/**
 * Resolves Supabase public client configuration from VITE_SUPABASE_URL /
 * VITE_SUPABASE_ANON_KEY or runtime server secrets via /api/public-config.
 */
export async function initSupabaseRuntimeConfig(): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  if (runtimeInitPromise) {
    return runtimeInitPromise;
  }

  runtimeInitPromise = (async () => {
    try {
      const response = await fetch('/api/public-config');
      if (!response.ok) return false;
      const payload = (await response.json()) as {
        configured?: boolean;
        supabaseUrl?: string;
        supabaseAnonKey?: string;
      };
      const url = (payload.supabaseUrl || '').trim();
      const anonKey = (payload.supabaseAnonKey || '').trim();
      if (payload.configured && isValidPublicConfig(url, anonKey)) {
        supabase = buildClient(url, anonKey);
        isSupabaseConfigured = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })();

  return runtimeInitPromise;
}

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }
  return supabase;
}
