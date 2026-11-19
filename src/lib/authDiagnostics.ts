import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabase';

export interface AuthDiagnosticSnapshot {
  timestamp: string;
  context: string;
  event: string;
  hasSession: boolean;
  userId: string | null;
  email: string | null;
  expiresAt: string | null;
  expiresInSeconds: number | null;
  isExpired: boolean | null;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  appMetadata: Record<string, unknown> | null;
  userMetadata: Record<string, unknown> | null;
}

export function isDevelopmentMode(envOverride?: { dev?: boolean; nodeEnv?: string }): boolean {
  if (envOverride) {
    if (typeof envOverride.dev === 'boolean') return envOverride.dev;
    if (typeof envOverride.nodeEnv === 'string') return envOverride.nodeEnv === 'development';
  }

  try {
    const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean; MODE?: string } }).env;
    if (metaEnv && typeof metaEnv.DEV === 'boolean') {
      return metaEnv.DEV;
    }
  } catch {
    // Non-Vite runtime
  }

  if (typeof process !== 'undefined' && process.env?.NODE_ENV) {
    return process.env.NODE_ENV === 'development';
  }

  return false;
}

export function buildSessionDiagnosticSnapshot(
  context: string,
  session: Session | null,
  event = 'SESSION_CHECK',
  nowMs = Date.now()
): AuthDiagnosticSnapshot {
  const user = session?.user ?? null;
  const expiresAtEpochSec = typeof session?.expires_at === 'number' ? session.expires_at : null;
  const expiresAtIso =
    expiresAtEpochSec !== null ? new Date(expiresAtEpochSec * 1000).toISOString() : null;
  const expiresInSeconds =
    expiresAtEpochSec !== null ? Math.round(expiresAtEpochSec - nowMs / 1000) : null;

  return {
    timestamp: new Date(nowMs).toISOString(),
    context,
    event,
    hasSession: Boolean(session && user),
    userId: user?.id ?? null,
    email: user?.email ?? null,
    expiresAt: expiresAtIso,
    expiresInSeconds,
    isExpired: expiresInSeconds !== null ? expiresInSeconds <= 0 : null,
    emailConfirmedAt: user?.email_confirmed_at ?? null,
    lastSignInAt: user?.last_sign_in_at ?? null,
    appMetadata: user?.app_metadata ? { ...user.app_metadata } : null,
    userMetadata: user?.user_metadata ? { ...user.user_metadata } : null,
  };
}

/**
 * Logs redacted Supabase session diagnostics (never access_token or refresh_token)
 * strictly when running in development mode.
 */
export function logSupabaseSessionDiagnostics(
  context: string,
  session: Session | null,
  event = 'SESSION_CHECK',
  options?: { dev?: boolean; nodeEnv?: string; logger?: (label: string, data: AuthDiagnosticSnapshot) => void }
): AuthDiagnosticSnapshot | null {
  const devActive = isDevelopmentMode(
    options && (typeof options.dev === 'boolean' || typeof options.nodeEnv === 'string')
      ? { dev: options.dev, nodeEnv: options.nodeEnv }
      : undefined
  );
  if (!devActive) {
    return null;
  }

  const snapshot = buildSessionDiagnosticSnapshot(context, session, event);
  const logFn = options?.logger ?? ((label: string, data: AuthDiagnosticSnapshot) => console.info(label, data));
  logFn(`[S0 BUILD Auth Diagnostic] ${context} (${event})`, snapshot);
  return snapshot;
}

/**
 * Fetches the current session from Supabase Auth and logs its diagnostic snapshot
 * in development mode. Safe to invoke on mount, after login, or from browser DevTools.
 */
export async function inspectCurrentSupabaseSession(
  context = 'manual.inspect'
): Promise<AuthDiagnosticSnapshot | null> {
  if (!isDevelopmentMode()) {
    return null;
  }

  const client = getSupabaseClient();
  if (!client) {
    return logSupabaseSessionDiagnostics(context, null, 'CLIENT_UNCONFIGURED');
  }

  const { data, error } = await client.auth.getSession();
  if (error) {
    console.warn(`[S0 BUILD Auth Diagnostic] ${context} error:`, error.message);
    return logSupabaseSessionDiagnostics(context, null, 'SESSION_ERROR');
  }

  return logSupabaseSessionDiagnostics(
    context,
    data.session,
    data.session ? 'PERSISTED_SESSION' : 'NO_ACTIVE_SESSION'
  );
}
