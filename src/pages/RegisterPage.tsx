import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { isValidEmail, isValidMobile } from '../lib/validation';
import { AppRoute } from '../types/platform';

interface RegisterPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

interface RegisterFormState {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  confirmPassword: string;
}

export function RegisterPage({ onNavigateRoute }: RegisterPageProps) {
  const { signUpCustomer, isConfigured, configError } = useAuth();

  const [formState, setFormState] = useState<RegisterFormState>({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterFormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors: Partial<Record<keyof RegisterFormState, string>> = {};
    if (formState.fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name.';
    }
    if (!isValidEmail(formState.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!isValidMobile(formState.mobile)) {
      nextErrors.mobile = 'Please enter a valid mobile number.';
    }
    if (formState.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    if (formState.confirmPassword !== formState.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!isConfigured) {
      setSubmitError(configError || 'Supabase configuration is missing.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpCustomer({
        fullName: formState.fullName,
        email: formState.email,
        mobile: formState.mobile,
        password: formState.password,
      });

      if (result.requiresEmailConfirmation) {
        setPendingConfirmationEmail(formState.email.trim());
      } else {
        onNavigateRoute('customer-dashboard');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingConfirmationEmail) {
    return (
      <AuthLayout
        title="Verify Your Email Address"
        subtitle="Your S0 BUILD customer registration has been submitted to Supabase Authentication."
        onNavigateRoute={onNavigateRoute}
      >
        <div className="space-y-5">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-slate-950">Check Your Inbox</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-semibold text-slate-900">{pendingConfirmationEmail}</span>.
              Confirm your email address and then sign in to access your Customer Dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="w-full py-3 px-5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
          >
            Continue to Login
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create Your S0 BUILD Account"
      subtitle="Register as a customer to submit software project briefs, review quotations, and track delivery milestones."
      onNavigateRoute={onNavigateRoute}
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-slate-950">Customer Registration</h2>
          <p className="text-sm text-slate-600">
            New accounts are provisioned with the Customer role by the server.
          </p>
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              disabled={submitting}
              value={formState.fullName}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, fullName: e.target.value }));
                if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
              }}
              placeholder="Jordan Rivera"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
            />
            {errors.fullName && <p className="text-xs text-red-600">{errors.fullName}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              disabled={submitting}
              value={formState.email}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, email: e.target.value }));
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="jordan@company.example"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
            />
            {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-mobile" className="block text-xs font-semibold text-slate-700">
              Mobile Number
            </label>
            <input
              id="reg-mobile"
              type="tel"
              autoComplete="tel"
              disabled={submitting}
              value={formState.mobile}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, mobile: e.target.value }));
                if (errors.mobile) setErrors((prev) => ({ ...prev, mobile: undefined }));
              }}
              placeholder="+91 98000 12345"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
            />
            {errors.mobile && <p className="text-xs text-red-600">{errors.mobile}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  disabled={submitting}
                  value={formState.password}
                  onChange={(e) => {
                    setFormState((prev) => ({ ...prev, password: e.target.value }));
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  placeholder="Min. 8 chars"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-500 hover:text-slate-800"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-red-600">{errors.password}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  disabled={submitting}
                  value={formState.confirmPassword}
                  onChange={(e) => {
                    setFormState((prev) => ({ ...prev, confirmPassword: e.target.value }));
                    if (errors.confirmPassword) {
                      setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  placeholder="Repeat password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-500 hover:text-slate-800"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-xs text-red-600">{errors.confirmPassword}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Customer Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>Already have an account?</span>
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="font-semibold text-violet-700 hover:text-blue-700 transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
