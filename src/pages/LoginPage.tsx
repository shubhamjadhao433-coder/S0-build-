import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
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
