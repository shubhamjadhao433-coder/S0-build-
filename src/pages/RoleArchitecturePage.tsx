import { ArrowLeft, CheckCircle2, FolderKanban, Info, Lock } from 'lucide-react';
import { RoleSelector } from '../components/auth/RoleSelector';
import { useAuth } from '../context/AuthContext';
import { ROLE_BLUEPRINTS } from '../data/platformData';
import { AppRoute, UserRole } from '../types/platform';

interface RoleArchitecturePageProps {
  selectedRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  onNavigateRoute: (route: AppRoute) => void;
}

export function RoleArchitecturePage({
  selectedRole,
  onChangeRole,
  onNavigateRoute,
}: RoleArchitecturePageProps) {
  const { session } = useAuth();
  const blueprint = ROLE_BLUEPRINTS[selectedRole];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#050814] text-white py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div className="space-y-3 max-w-2xl">
            <button
              type="button"
              onClick={() => onNavigateRoute('home')}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Landing Page</span>
            </button>
            <p className="text-sm font-semibold text-violet-300">
              Role-Aware Architecture &amp; PostgreSQL RLS Boundaries
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Customer, Admin &amp; Developer Workspace Structure
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              S0 BUILD separates navigation, Row Level Security policies, and server-side
              authorization across CUSTOMER, ADMIN, and DEVELOPER roles stored in PostgreSQL.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateRoute('login')}
              className="px-4 py-2 text-sm font-medium text-slate-200 rounded-lg border border-white/15 hover:border-white/30 hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('register')}
              className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap"
            >
              Register Account
            </button>
          </div>
        </div>

        {/* Role Switcher */}
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-slate-400 mb-2">
            Inspect Role Permissions
          </p>
          <RoleSelector
            selectedRole={selectedRole}
            onChangeRole={onChangeRole}
            variant="dark"
          />
        </div>

        {/* Role Workspace Shell */}
        <div className="rounded-2xl border border-white/15 bg-[#0A1026] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <aside className="lg:col-span-4 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#070C1E] space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-blue-300 capitalize">
                {blueprint.role} Role Shell
              </p>
              <h2 className="font-display text-xl font-bold text-white">{blueprint.title}</h2>
              <p className="text-xs text-slate-400">{blueprint.subtitle}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">Workspace Modules</p>
              <ul className="space-y-2">
                {blueprint.plannedNavigation.map((navItem) => (
                  <li
                    key={navItem.label}
                    className="rounded-xl p-3.5 bg-white/[0.03] border border-white/10 space-y-1"
                  >
                    <p className="text-sm font-semibold text-white">{navItem.label}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{navItem.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="lg:col-span-8 p-6 sm:p-10 space-y-8">
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-5 flex items-start gap-3">
              <Info className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">Server-Enforced Role Assignment</p>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Public signups always receive the CUSTOMER role via database trigger. ADMIN and
                  DEVELOPER permissions are assigned only by authorized administrators in PostgreSQL
                  and enforced via RLS and Express middleware.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-400" />
                <span>Access Boundaries ({blueprint.title})</span>
              </h3>
              <ul className="space-y-2.5">
                {blueprint.permissions.map((perm) => (
                  <li
                    key={perm}
                    className="flex items-start gap-2.5 text-sm text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-dashed border-white/20 p-8 text-center space-y-4 bg-[#050814]/60">
              <FolderKanban className="w-8 h-8 text-slate-500 mx-auto" strokeWidth={1.5} />
              <p className="font-display text-base font-semibold text-white">
                {session
                  ? 'Authenticated Workspace Ready'
                  : 'Protected Workspace (Sign In Required)'}
              </p>
              <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                {session
                  ? 'Your authenticated session is active. Open the workspace to access projects scoped to your PostgreSQL role.'
                  : 'Dashboard routes require an active Supabase authentication session. Sign in with your account to view your records.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  onNavigateRoute(session ? 'customer-dashboard' : 'login')
                }
                className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
              >
                {session ? 'Open Protected Dashboard' : 'Sign In to Continue'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
