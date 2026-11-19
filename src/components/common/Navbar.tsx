import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDashboardRouteForRole } from '../../lib/validation';
import { AppRoute } from '../../types/platform';
import { BrandMark } from './BrandMark';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigateRoute: (route: AppRoute) => void;
  onNavigateSection: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { label: 'Home', sectionId: 'home' },
  { label: 'Services', sectionId: 'services' },
  { label: 'How It Works', sectionId: 'how-it-works' },
  { label: 'Portfolio', sectionId: 'portfolio' },
  { label: 'About', sectionId: 'about' },
  { label: 'Contact', sectionId: 'contact' },
];

export function Navbar({ currentRoute, onNavigateRoute, onNavigateSection }: NavbarProps) {
  const { session, profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const authorizedDashboardRoute: AppRoute =
    getDashboardRouteForRole(profile?.role) ?? 'customer-dashboard';

  const handleSectionClick = (sectionId: string) => {
    setMobileOpen(false);
    onNavigateSection(sectionId);
  };

  const handleRouteClick = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigateRoute(route);
  };

  const handleSignOut = async () => {
    setMobileOpen(false);
    await signOut().catch(() => {});
    onNavigateRoute('home');
  };

  return (
    <header className="sticky top-0 z-50 bg-[#050814]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <BrandMark onClick={() => handleSectionClick('home')} tone="dark" />

        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleSectionClick(item.sectionId)}
              className="relative py-1 text-sm font-medium text-slate-300 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[1.5px] after:bg-gradient-to-r after:from-violet-500 after:to-blue-500 after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200 after:origin-left focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-sm"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-5 shrink-0">
          {session ? (
            <>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-sm font-medium text-slate-300 hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md px-2 py-1.5"
              >
                Logout
              </button>
              <button
                type="button"
                onClick={() => handleRouteClick(authorizedDashboardRoute)}
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all duration-150 whitespace-nowrap shrink-0 shadow-sm shadow-violet-950/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                Dashboard
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleRouteClick('login')}
                className={`text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md px-2 py-1.5 ${
                  currentRoute === 'login'
                    ? 'text-white underline decoration-violet-400 underline-offset-4'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleRouteClick('register')}
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all duration-150 whitespace-nowrap shrink-0 shadow-sm shadow-violet-950/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-200 hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#050814] px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.sectionId}
              type="button"
              onClick={() => handleSectionClick(item.sectionId)}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 mt-3 border-t border-white/10 flex flex-col gap-2.5">
            {session ? (
              <>
                <button
                  type="button"
                  onClick={() => handleRouteClick(authorizedDashboardRoute)}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all text-center"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-200 border border-white/15 hover:border-white/30 rounded-lg transition-colors text-center"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleRouteClick('login')}
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-200 border border-white/15 hover:border-white/30 rounded-lg transition-colors text-center"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleRouteClick('register')}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all text-center"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
