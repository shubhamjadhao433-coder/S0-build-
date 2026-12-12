import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  getIsSupabaseConfigured,
  getSupabaseClient,
  initSupabaseRuntimeConfig,
  requireSupabaseClient,
  SUPABASE_CONFIG_ERROR,
} from '../lib/supabase';
import {
  inspectCurrentSupabaseSession,
  isDevelopmentMode,
  logSupabaseSessionDiagnostics,
} from '../lib/authDiagnostics';
import { isValidDbUserRole, isValidEmail, isValidMobile } from '../lib/validation';
import {
  AuthExpiredError,
  fetchProfileById,
} from '../services/supabaseDataService';
import { ProfileRecord } from '../types/platform';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRecord | null;
  profileLoading: boolean;
  profileError: string | null;
  authLoading: boolean;
  isConfigured: boolean;
  configError: string | null;
  sessionNotice: string | null;
  isPasswordRecovery: boolean;
  clearSessionNotice: () => void;
  clearPasswordRecovery: () => void;
  signUpCustomer: (input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
  }) => Promise<{ requiresEmailConfirmation: boolean }>;
  signInWithEmail: (input: { email: string; password: string }) => Promise<ProfileRecord | null>;
  signInWithIdentifier: (input: {
    identifier: string;
    password: string;
  }) => Promise<ProfileRecord | null>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  handleSessionExpiry: (message?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean>(() => getIsSupabaseConfigured());
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const loadProfileForUser = useCallback(async (userId: string): Promise<ProfileRecord | null> => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const loaded = await fetchProfileById(userId);
      if (!loaded) {
        setProfile(null);
        setProfileError(
          'Your account profile record is missing. Privileged workspace access has been denied.'
        );
        return null;
      }
      if (!isValidDbUserRole(loaded.role)) {
        setProfile(loaded);
        setProfileError(
          'Your account role is missing or invalid. Privileged workspace access has been denied.'
        );
        return loaded;
      }
      setProfile(loaded);
      return loaded;
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setSessionNotice(err.message);
      } else {
        console.error('Failed to load authoritative profile:', err);
        setProfile(null);
        setProfileError(
          err instanceof Error
            ? err.message
            : 'Unable to verify your account profile from PostgreSQL.'
        );
      }
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    const initializeAuth = async () => {
      const ready = await initSupabaseRuntimeConfig();
      if (!active) return;

      setIsConfigured(ready);
      const client = getSupabaseClient();
      if (!ready || !client) {
        setAuthLoading(false);
        return;
      }

      const recoveryFromUrl =
        typeof window !== 'undefined' &&
        (window.location.hash.includes('type=recovery') ||
          window.location.search.includes('type=recovery'));
      if (recoveryFromUrl) {
        setIsPasswordRecovery(true);
      }

      if (typeof window !== 'undefined' && isDevelopmentMode()) {
        (window as unknown as Record<string, unknown>).__s0BuildInspectAuth =
          inspectCurrentSupabaseSession;
      }

      const { data: listener } = client.auth.onAuthStateChange(async (event, nextSession) => {
        if (!active) return;

        logSupabaseSessionDiagnostics('AuthProvider.onAuthStateChange', nextSession, event);

        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }

        setSession(nextSession);
        setUser(nextSession?.user ?? null);

        if (event === 'SIGNED_OUT') {
          setProfile(null);
          return;
        }

        if (nextSession?.user) {
          await loadProfileForUser(nextSession.user.id);
        } else {
          setProfile(null);
        }
      });

      unsubscribe = () => listener.subscription.unsubscribe();

      try {
        const { data, error } = await client.auth.getSession();
        if (!active) return;

        if (error) {
          logSupabaseSessionDiagnostics('AuthProvider.initSession', null, 'GET_SESSION_ERROR');
          setSessionNotice(error.message);
          setSession(null);
          setUser(null);
          setProfile(null);
        } else {
          logSupabaseSessionDiagnostics(
            'AuthProvider.initSession',
            data.session,
            data.session ? 'PERSISTED_SESSION_RESTORED' : 'NO_PERSISTED_SESSION'
          );
          setSession(data.session);
          setUser(data.session?.user ?? null);

          if (data.session?.user) {
            await loadProfileForUser(data.session.user.id);
          }
        }
      } catch (err) {
        if (!active) return;
        console.error('Auth initialization error:', err);
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    void initializeAuth();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
      if (typeof window !== 'undefined' && isDevelopmentMode()) {
        delete (window as unknown as Record<string, unknown>).__s0BuildInspectAuth;
      }
    };
  }, [loadProfileForUser]);

  const signUpCustomer = async (input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
  }): Promise<{ requiresEmailConfirmation: boolean }> => {
    const client = requireSupabaseClient();

    const mobileCheckRes = await fetch('/api/auth/validate-signup-mobile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: input.mobile.trim() }),
    }).catch(() => null);

    if (mobileCheckRes && !mobileCheckRes.ok) {
      const checkBody = (await mobileCheckRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        checkBody.error || 'This mobile number is already registered. Please sign in instead.'
      );
    }

    // Never accept or transmit a role from client signup; DB trigger assigns 'CUSTOMER'
    const { data, error } = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          mobile_number: input.mobile.trim(),
        },
        emailRedirectTo: `${window.location.origin}/#login`,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (data.session?.user) {
      logSupabaseSessionDiagnostics(
        'AuthProvider.signUpCustomer',
        data.session,
        'SIGNUP_SESSION_CREATED'
      );
      setSession(data.session);
      setUser(data.session.user);
      await loadProfileForUser(data.session.user.id);
      return { requiresEmailConfirmation: false };
    }

    logSupabaseSessionDiagnostics(
      'AuthProvider.signUpCustomer',
      null,
      'SIGNUP_AWAITING_CONFIRMATION'
    );
    return { requiresEmailConfirmation: true };
  };

  const signInWithEmail = async (input: {
    email: string;
    password: string;
  }): Promise<ProfileRecord | null> => {
    const client = requireSupabaseClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: input.email.trim(),
      password: input.password,
    });

    if (error) {
      logSupabaseSessionDiagnostics('AuthProvider.signInWithEmail', null, 'LOGIN_FAILED');
      throw new Error(error.message);
    }

    logSupabaseSessionDiagnostics('AuthProvider.signInWithEmail', data.session, 'LOGIN_SUCCESS');
    setSessionNotice(null);
    setSession(data.session);
    setUser(data.user);

    if (data.user) {
      return await loadProfileForUser(data.user.id);
    }
    return null;
  };

  const signInWithIdentifier = async (input: {
    identifier: string;
    password: string;
  }): Promise<ProfileRecord | null> => {
    const trimmed = input.identifier.trim();

    if (isValidEmail(trimmed)) {
      return await signInWithEmail({ email: trimmed, password: input.password });
    }

    if (!isValidMobile(trimmed)) {
      throw new Error('Enter a valid email address or mobile number.');
    }

    const client = requireSupabaseClient();
    const response = await fetch('/api/auth/login-with-mobile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: trimmed, password: input.password }),
    });

    const text = await response.text();
    const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};

    if (!response.ok) {
      logSupabaseSessionDiagnostics('AuthProvider.signInWithMobile', null, 'LOGIN_FAILED');
      throw new Error(
        typeof body.error === 'string' ? body.error : 'Invalid login credentials.'
      );
    }

    const sessionPayload = body.session as
      | { access_token?: string; refresh_token?: string }
      | undefined;

    if (!sessionPayload?.access_token || !sessionPayload?.refresh_token) {
      throw new Error('Authentication server did not return a valid session.');
    }

    const { data: setSessionData, error: setSessionErr } = await client.auth.setSession({
      access_token: sessionPayload.access_token,
      refresh_token: sessionPayload.refresh_token,
    });

    if (setSessionErr || !setSessionData.session) {
      throw new Error(setSessionErr?.message || 'Failed to persist authenticated session.');
    }

    logSupabaseSessionDiagnostics(
      'AuthProvider.signInWithMobile',
      setSessionData.session,
      'LOGIN_SUCCESS'
    );
    setSessionNotice(null);
    setSession(setSessionData.session);
    setUser(setSessionData.session.user);

    return await loadProfileForUser(setSessionData.session.user.id);
  };

  const signOut = async () => {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    logSupabaseSessionDiagnostics('AuthProvider.signOut', null, 'SIGNED_OUT');
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
  };

  const sendPasswordReset = async (email: string) => {
    const client = requireSupabaseClient();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/#reset-password`,
    });
    if (error) {
      throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword: string) => {
    const client = requireSupabaseClient();
    const { error } = await client.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(error.message);
    }
    setIsPasswordRecovery(false);
  };

  const refreshProfile = async () => {
    if (!user) return;
    await loadProfileForUser(user.id);
  };

  const handleSessionExpiry = async (message?: string) => {
    setSessionNotice(
      message || 'Your session has expired. Please sign in again to continue.'
    );
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        profileLoading,
        profileError,
        authLoading,
        isConfigured,
        configError: isConfigured ? null : SUPABASE_CONFIG_ERROR,
        sessionNotice,
        isPasswordRecovery,
        clearSessionNotice: () => setSessionNotice(null),
        clearPasswordRecovery: () => setIsPasswordRecovery(false),
        signUpCustomer,
        signInWithEmail,
        signInWithIdentifier,
        signOut,
        sendPasswordReset,
        updatePassword,
        refreshProfile,
        handleSessionExpiry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
