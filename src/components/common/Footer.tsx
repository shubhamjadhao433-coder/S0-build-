import { Mail, MapPin, Phone } from 'lucide-react';
import { AppRoute } from '../../types/platform';
import { BrandMark } from './BrandMark';

interface FooterProps {
  onNavigateRoute: (route: AppRoute) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
  onSocialNotice: (channel: string) => void;
}

export function Footer({
  onNavigateRoute,
  onNavigateSection,
  onOpenLegal,
  onSocialNotice,
}: FooterProps) {
  return (
    <footer className="bg-[#03050C] text-slate-300 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <div className="lg:col-span-4 space-y-4">
            <BrandMark onClick={() => onNavigateSection('home')} tone="dark" />
            <p className="text-sm font-medium text-violet-300">Your Vision. We Build.</p>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              S0 BUILD is a custom software development platform focused on turning business ideas
              into reliable mobile applications, websites, internal systems, and SaaS products.
            </p>
            <p className="text-xs text-slate-500">
              Phase 1 Release · Frontend Foundation &amp; Role-Aware UI Architecture
            </p>
          </div>

          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-display text-sm font-semibold text-white">Services</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              {[
                'Mobile App Development',
                'Website Development',
                'Custom Software Development',
                'SaaS Product Development',
                'Business Automation',
                'UI/UX Design',
              ].map((service) => (
                <li key={service}>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('services')}
                    className="hover:text-white transition-colors text-left"
                  >
                    {service}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3.5">
            <h3 className="font-display text-sm font-semibold text-white">Platform</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('how-it-works')}
                  className="hover:text-white transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('portfolio')}
                  className="hover:text-white transition-colors"
                >
                  Sample Portfolio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('about')}
                  className="hover:text-white transition-colors"
                >
                  Why S0 BUILD
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('login')}
                  className="hover:text-white transition-colors"
                >
                  Login UI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('register')}
                  className="hover:text-white transition-colors"
                >
                  Registration UI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('role-architecture')}
                  className="hover:text-white transition-colors"
                >
                  Role Blueprint
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-display text-sm font-semibold text-white">Contact Placeholders</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                <span>hello@s0build.example</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <span>+1 (555) 014-8920 (Placeholder)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <span>Remote Engineering Studio · Global Delivery</span>
              </li>
            </ul>

            <div className="pt-2">
              <p className="text-xs font-medium text-slate-400 mb-2">Social Channels (Preview)</p>
              <div className="flex items-center gap-4 text-sm">
                {['GitHub', 'LinkedIn', 'X'].map((channel) => (
                  <button
                    key={channel}
                    type="button"
                    onClick={() => onSocialNotice(channel)}
                    className="text-slate-400 hover:text-white underline-offset-4 hover:underline transition-colors"
                  >
                    {channel}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} S0 BUILD. All rights reserved. Phase 1 UI Preview.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-slate-300 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-slate-300 transition-colors"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
