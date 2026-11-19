import { ReactNode } from 'react';
import { ArrowLeft, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AppRoute } from '../../types/platform';
import { BrandMark } from '../common/BrandMark';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  onNavigateRoute: (route: AppRoute) => void;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  onNavigateRoute,
}: AuthLayoutProps) {
  const { authLoading, isConfigured, configError } = useAuth();

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#050814] text-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Brand Column */}
      <div className="lg:col-span-5 bg-gradient-to-br from-[#0A1028] via-[#070B1C] to-[#050814] border-b lg:border-b-0 lg:border-r border-white/10 p-8 sm:p-12 flex flex-col justify-between gap-10">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => onNavigateRoute('home')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="space-y-4">
            <BrandMark onClick={() => onNavigateRoute('home')} tone="dark" />
            <p className="text-sm font-medium text-violet-300">Your Vision. We Build.</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {!authLoading && !isConfigured && configError ? (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Supabase Configuration Required</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {configError} Configure public environment variables in AI Studio Secrets or{' '}
                <code className="font-mono text-amber-200">.env</code> to enable live authentication
                and PostgreSQL persistence.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Row-Level Security &amp; Server-Verified Roles</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sessions are managed through Supabase Auth with PostgreSQL Row Level Security.
                Account roles (Customer, Admin, Developer) are resolved strictly from your database
                profile on the server.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigateRoute('role-architecture')}
            className="text-xs font-semibold text-violet-300 hover:text-white underline underline-offset-4 transition-colors"
          >
            View Role-Aware Architecture Blueprint (Customer · Admin · Developer)
          </button>
        </div>
      </div>

      {/* Right Crisp Form Surface */}
      <div className="lg:col-span-7 bg-slate-50 text-slate-900 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
