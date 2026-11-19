import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { isValidEmail } from '../lib/validation';
import { AppRoute } from '../types/platform';

interface ForgotPasswordPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

export function ForgotPasswordPage({ onNavigateRoute }: ForgotPasswordPageProps) {
  const { sendPasswordReset, isConfigured, configError } = useAuth();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isValidEmail(email)) {
      setError('Enter the valid email address registered with your account.');
      return;
    }

    if (!isConfigured) {
      setError(configError || 'Supabase configuration is missing.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSentEmail(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset Your Account Access"
      subtitle="Request a secure password reset link via Supabase Authentication."
      onNavigateRoute={onNavigateRoute}
    >
      {sentEmail ? (
        <div className="space-y-5">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-slate-950">
              Password Reset Link Sent
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              If an account exists for{' '}
              <span className="font-semibold text-slate-900">{sentEmail}</span>, a password
              recovery email has been dispatched with a link back to S0 BUILD.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSentEmail(null);
                setEmail('');
              }}
              className="flex-1 py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors"
            >
              Use Another Email
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('login')}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
            >
              Back to Login
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onNavigateRoute('login')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Login</span>
          </button>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-slate-950">Forgot Password</h2>
            <p className="text-sm text-slate-600">
              Enter your registered email address to receive a password reset link.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                disabled={submitting}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="name@company.example"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending Reset Link...</span>
                </>
              ) : (
                <>
                  <span>Send Reset Link</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}
