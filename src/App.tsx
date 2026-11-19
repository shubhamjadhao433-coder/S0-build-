import { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert, X } from 'lucide-react';
import { Footer } from './components/common/Footer';
import { LegalModal } from './components/common/LegalModal';
import { Navbar } from './components/common/Navbar';
import { AdminDashboardWorkspace } from './components/dashboard/AdminDashboardWorkspace';
import { DeveloperDashboardWorkspace } from './components/dashboard/DeveloperDashboardWorkspace';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LEGAL_DOCUMENTS, SERVICES_LIST } from './data/platformData';
import { getDashboardRouteForRole, isValidDbUserRole } from './lib/validation';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { RoleArchitecturePage } from './pages/RoleArchitecturePage';
import { AppRoute, UserRole } from './types/platform';

const VALID_NON_HOME_ROUTES: AppRoute[] = [
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'role-architecture',
  'customer-dashboard',
  'admin-dashboard',
  'developer-dashboard',
];

function isDashboardRoute(route: AppRoute): boolean {
  return (
    route === 'customer-dashboard' ||
    route === 'admin-dashboard' ||
    route === 'developer-dashboard'
  );
}

function parseRouteFromLocation(): AppRoute {
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash.includes('type=recovery')) {
    return 'reset-password';
  }
  const hashSegment = rawHash.replace(/^\/+/, '').split('#')[0].split('&')[0];
  if (VALID_NON_HOME_ROUTES.includes(hashSegment as AppRoute)) {
    return hashSegment as AppRoute;
  }

  const pathSegment = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (VALID_NON_HOME_ROUTES.includes(pathSegment as AppRoute)) {
    return pathSegment as AppRoute;
  }

  return 'home';
}

function AppContent() {
  const {
    session,
    profile,
    profileLoading,
    profileError,
    authLoading,
    isPasswordRecovery,
    refreshProfile,
    signOut,
  } = useAuth();
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [selectedRole, setSelectedRole] = useState<UserRole>('customer');
  const [preselectedService, setPreselectedService] = useState<string>(SERVICES_LIST[0].title);
  const [activeLegalDoc, setActiveLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentRoute(parseRouteFromLocation());
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  const navigateRoute = useCallback((route: AppRoute) => {
    setCurrentRoute(route);
    window.location.hash = route === 'home' ? '' : route;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Automatically direct password recovery callback sessions to ResetPasswordPage
  useEffect(() => {
    if (isPasswordRecovery && currentRoute !== 'reset-password') {
      navigateRoute('reset-password');
    }
  }, [isPasswordRecovery, currentRoute, navigateRoute]);

  // Protected route guard: redirect unauthenticated access away from any dashboard route
  useEffect(() => {
    if (isDashboardRoute(currentRoute) && !authLoading && !session) {
      navigateRoute('login');
    }
  }, [currentRoute, authLoading, session, navigateRoute]);

  // Auto-redirect authenticated users hitting generic #customer-dashboard to their authoritative role dashboard
  useEffect(() => {
    if (
      currentRoute === 'customer-dashboard' &&
      !authLoading &&
      !profileLoading &&
      session &&
      profile &&
      isValidDbUserRole(profile.role)
    ) {
      const target = getDashboardRouteForRole(profile.role);
      if (target && target !== 'customer-dashboard') {
        navigateRoute(target);
      }
    }
  }, [currentRoute, authLoading, profileLoading, session, profile, navigateRoute]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (currentRoute !== 'home') {
        setCurrentRoute('home');
        window.location.hash = '';
        window.setTimeout(() => {
          if (sectionId === 'home') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          const target = document.getElementById(sectionId);
          target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
        return;
      }

      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const target = document.getElementById(sectionId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [currentRoute]
  );

  const handleSelectServiceAndScroll = useCallback(
    (serviceTitle: string) => {
      const matched = SERVICES_LIST.find((s) =>
        s.title.toLowerCase().includes(serviceTitle.toLowerCase().split(' ')[0])
      );
      setPreselectedService(matched ? matched.title : SERVICES_LIST[0].title);
      scrollToSection('contact');
    },
    [scrollToSection]
  );

  useEffect(() => {
    if (!socialNotice) return;
    const timer = window.setTimeout(() => setSocialNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [socialNotice]);

  if (isDashboardRoute(currentRoute)) {
    if (authLoading || !session || profileLoading || (!profile && !profileError)) {
      return (
        <div className="min-h-screen bg-[#050814] text-slate-200 flex flex-col items-center justify-center gap-3 p-6">
          <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
          <p className="text-sm text-slate-300">
            {authLoading
              ? 'Restoring authenticated session...'
              : !session
                ? 'Redirecting to sign in...'
                : 'Verifying your account role from Supabase...'}
          </p>
        </div>
      );
    }

    if (profileError || !profile || !isValidDbUserRole(profile.role)) {
      return (
        <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0A1026] border border-red-500/35 p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
            <h1 className="font-display text-xl font-bold text-white">
              Access Denied: Missing or Invalid Role
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {profileError ||
                'Your account does not have a valid verified role assigned in Supabase profiles. Privileged access has been denied.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/15 text-white"
              >
                Retry Verification
              </button>
              <button
                type="button"
                onClick={() => navigateRoute('home')}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-white/20 text-slate-200 hover:text-white"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => void signOut().then(() => navigateRoute('login'))}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-500 text-white"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (profile.is_active === false) {
      return (
        <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0A1026] border border-red-500/35 p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
            <h1 className="font-display text-xl font-bold text-white">Account Deactivated</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your S0 BUILD account has been temporarily deactivated by an administrator.
            </p>
            <button
              type="button"
              onClick={() => void signOut().then(() => navigateRoute('login'))}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-white text-slate-950 hover:bg-slate-200"
            >
              Sign Out
            </button>
          </div>
        </div>
      );
    }

    const expectedRoute = getDashboardRouteForRole(profile.role);
    if (expectedRoute && currentRoute !== expectedRoute) {
      return (
        <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0A1026] border border-amber-500/35 p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
            <h1 className="font-display text-xl font-bold text-white">
              403 Forbidden: Unauthorized Route
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your verified account role (<span className="font-mono text-white">{profile.role}</span>)
              is not permitted to access <span className="font-mono text-white">#{currentRoute}</span>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateRoute(expectedRoute)}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white"
              >
                Go to My Authorized Dashboard
              </button>
              <button
                type="button"
                onClick={() => void signOut().then(() => navigateRoute('login'))}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl border border-white/20 text-slate-200 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (currentRoute === 'admin-dashboard' && profile.role === 'ADMIN') {
      return <AdminDashboardWorkspace onNavigateRoute={navigateRoute} />;
    }

    if (currentRoute === 'developer-dashboard' && profile.role === 'DEVELOPER') {
      return <DeveloperDashboardWorkspace onNavigateRoute={navigateRoute} />;
    }

    return <CustomerDashboardPage onNavigateRoute={navigateRoute} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050814] text-slate-100">
      <Navbar
        currentRoute={currentRoute}
        onNavigateRoute={navigateRoute}
        onNavigateSection={scrollToSection}
      />

      <main className="flex-1">
        {currentRoute === 'home' && (
          <LandingPage
            preselectedService={preselectedService}
            onSelectServiceAndScroll={handleSelectServiceAndScroll}
            onNavigateRoute={navigateRoute}
            onScrollToSection={scrollToSection}
          />
        )}

        {currentRoute === 'login' && (
          <LoginPage onNavigateRoute={navigateRoute} />
        )}

        {currentRoute === 'register' && (
          <RegisterPage onNavigateRoute={navigateRoute} />
        )}

        {currentRoute === 'forgot-password' && (
          <ForgotPasswordPage onNavigateRoute={navigateRoute} />
        )}

        {currentRoute === 'reset-password' && (
          <ResetPasswordPage onNavigateRoute={navigateRoute} />
        )}

        {currentRoute === 'role-architecture' && (
          <RoleArchitecturePage
            selectedRole={selectedRole}
            onChangeRole={setSelectedRole}
            onNavigateRoute={navigateRoute}
          />
        )}
      </main>

      <Footer
        onNavigateRoute={navigateRoute}
        onNavigateSection={scrollToSection}
        onOpenLegal={(doc) => setActiveLegalDoc(doc)}
        onSocialNotice={(channel) =>
          setSocialNotice(
            `${channel} link placeholder — external social URLs will be configured at launch.`
          )
        }
      />

      <LegalModal
        document={activeLegalDoc ? LEGAL_DOCUMENTS[activeLegalDoc] : null}
        onClose={() => setActiveLegalDoc(null)}
      />

      {socialNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#0A1026] border border-violet-500/40 px-4 py-3 text-xs text-slate-200 shadow-xl flex items-center justify-between gap-3"
        >
          <span>{socialNotice}</span>
          <button
            type="button"
            onClick={() => setSocialNotice(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
