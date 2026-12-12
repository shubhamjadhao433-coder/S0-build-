import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import {
  getDashboardRouteForRole,
  isValidDbUserRole,
  isValidEmail,
  isValidMobile,
} from '../lib/validation';
import { AppRoute } from '../types/platform';

interface LoginPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

export function LoginPage({ onNavigateRoute }: LoginPageProps) {
  const {
    signInWithIdentifier,
    signOut,
    isConfigured,
    configError,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Conditional one-time setup helper: strictly hidden as soon as an ADMIN exists in profiles
  const [needsFirstTimeSetup, setNeedsFirstTimeSetup] = useState(false);
  const [showSetupPanel, setShowSetupPanel] = useState(false);
  const [setupName, setSetupName] = useState('S0 BUILD Administrator');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupMobile, setSetupMobile] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupSuccess, setSetupSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/admin-setup-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { needsFirstTimeSetup?: boolean } | null) => {
        if (active && data?.needsFirstTimeSetup) {
          setNeedsFirstTimeSetup(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleFirstTimeSetup = async (event: FormEvent) => {
    event.preventDefault();
    setSetupError(null);
    setSetupSuccess(null);

    if (!isValidEmail(setupEmail.trim())) {
      setSetupError('Enter a valid Admin email address.');
      return;
    }
    if (!isValidMobile(setupMobile.trim())) {
      setSetupError('Enter a valid 10+ digit Admin mobile number.');
      return;
    }
    if (setupPassword.length < 8) {
      setSetupError('Admin password must be at least 8 characters.');
      return;
    }

    setSetupSubmitting(true);
    try {
      const response = await fetch('/api/auth/first-time-admin-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: setupName.trim(),
          email: setupEmail.trim(),
          mobile: setupMobile.trim(),
          password: setupPassword,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        profile?: { email?: string };
      };
      if (!response.ok) {
        setSetupError(body.error || 'Unable to provision initial Admin account.');
        return;
      }

      setNeedsFirstTimeSetup(false);
      setShowSetupPanel(false);
      setIdentifier(body.profile?.email || setupEmail.trim());
      setSetupPassword('');
      setSetupSuccess('Initial Admin account provisioned cleanly. You may sign in below.');
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Unable to provision Admin account.');
    } finally {
      setSetupSubmitting(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearSessionNotice();
    setSubmitError(null);

    const trimmedIdentifier = identifier.trim();
    const nextErrors: { identifier?: string; password?: string } = {};
    if (!isValidEmail(trimmedIdentifier) && !isValidMobile(trimmedIdentifier)) {
      nextErrors.identifier = 'Enter a valid email address or mobile number.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!isConfigured) {
      setSubmitError(configError || 'Supabase configuration is missing.');
      return;
    }

    setSubmitting(true);
    try {
      const authenticatedProfile = await signInWithIdentifier({
        identifier: trimmedIdentifier,
        password,
      });

      if (!authenticatedProfile || !isValidDbUserRole(authenticatedProfile.role)) {
        await signOut().catch(() => {});
        setSubmitError(
          'Your account role is missing or invalid. Privileged access has been denied. Contact an administrator.'
        );
        return;
      }

      if (authenticatedProfile.is_active === false) {
        await signOut().catch(() => {});
        setSubmitError('Your account has been deactivated by an administrator.');
        return;
      }

      const targetRoute = getDashboardRouteForRole(authenticatedProfile.role);
      if (!targetRoute) {
        await signOut().catch(() => {});
        setSubmitError('Unable to determine an authorized workspace for your account role.');
        return;
      }

      onNavigateRoute(targetRoute);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign In to Your S0 BUILD Workspace"
      subtitle="Authenticate with Supabase to access your projects, quotations, files, and support tickets."
      onNavigateRoute={onNavigateRoute}
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-slate-950">Login</h2>
          <p className="text-sm text-slate-600">
            Your access permissions and dashboard are resolved from your verified Supabase profile.
          </p>
        </div>

        {sessionNotice && (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900"
          >
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{sessionNotice}</span>
          </div>
        )}

        {setupSuccess && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>{setupSuccess}</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
              Email Address or Mobile Number
            </label>
            <input
              id="login-email"
              type="text"
              autoComplete="username"
              disabled={submitting}
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: undefined }));
              }}
              placeholder="name@company.example or +91 98765 43210"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
            />
            {errors.identifier && <p className="text-xs text-red-600">{errors.identifier}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => onNavigateRoute('forgot-password')}
                className="text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                disabled={submitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Enter your password"
                className="w-full pl-3.5 pr-11 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-red-600">{errors.password}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {needsFirstTimeSetup && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-950">
                <Shield className="w-4 h-4 text-violet-700" />
                <span>No Admin account is configured yet</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupPanel((prev) => !prev)}
                className="text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors"
              >
                {showSetupPanel ? 'Hide Setup' : 'First-Time Setup'}
              </button>
            </div>

            {showSetupPanel && (
              <form onSubmit={handleFirstTimeSetup} className="space-y-2.5 pt-1">
                {setupError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
                    {setupError}
                  </p>
                )}
                <input
                  type="text"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Administrator Full Name"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
                <input
                  type="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="Admin Email"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
                <input
                  type="tel"
                  value={setupMobile}
                  onChange={(e) => setSetupMobile(e.target.value)}
                  placeholder="Admin Mobile Number"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
                <input
                  type="password"
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="Admin Password (min 8 chars)"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
                <button
                  type="submit"
                  disabled={setupSubmitting}
                  className="w-full py-2 px-3 text-xs font-semibold text-white rounded-lg bg-slate-950 hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  {setupSubmitting ? 'Provisioning Admin...' : 'Initialize First Admin Account'}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>New to S0 BUILD?</span>
          <button
            type="button"
            onClick={() => onNavigateRoute('register')}
            className="font-semibold text-violet-700 hover:text-blue-700 transition-colors"
          >
            Create Customer Account
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
