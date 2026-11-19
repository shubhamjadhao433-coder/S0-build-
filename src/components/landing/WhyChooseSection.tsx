import { ArrowRight, Layers, MessageSquareText, ShieldCheck, Wrench } from 'lucide-react';
import { WHY_CHOOSE_ITEMS } from '../../data/platformData';
import { AppRoute } from '../../types/platform';

interface WhyChooseSectionProps {
  onNavigateRoute: (route: AppRoute) => void;
}

const PILLAR_ICONS = [MessageSquareText, Layers, ShieldCheck, Wrench];

export function WhyChooseSection({ onNavigateRoute }: WhyChooseSectionProps) {
  return (
    <section id="about" className="bg-white text-slate-900 py-20 lg:py-24 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* About S0 BUILD Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-sm font-semibold text-blue-700">Why Choose S0 BUILD</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
              Built for Clarity, Accountability, and Long-Term Software Ownership
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              S0 BUILD brings product discovery, custom software engineering, and structured project
              management under one platform. Whether launching a new SaaS product or replacing
              manual spreadsheets with tailored internal software, our process keeps scope,
              quotations, and code quality transparent.
            </p>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Role-Aware Platform Architecture
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Designed from day one around distinct workflows for Customers, Admins, and
                Developers—ensuring clean accountability at every stage.
              </p>
              <button
                type="button"
                onClick={() => onNavigateRoute('role-architecture')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:text-blue-700 transition-colors pt-1"
              >
                <span>Inspect Customer, Admin &amp; Developer UI Blueprint</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4 Pillars Right Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {WHY_CHOOSE_ITEMS.map((item, idx) => {
              const Icon = PILLAR_ICONS[idx] ?? ShieldCheck;
              return (
                <div
                  key={item.index}
                  className="rounded-2xl p-6 sm:p-7 bg-slate-50 border border-slate-200 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                      {item.index}
                    </span>
                    <Icon className="w-5 h-5 text-violet-700" strokeWidth={1.75} />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-slate-950">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  <p className="pt-3 border-t border-slate-200/80 text-xs font-medium text-slate-500">
                    {item.practiceNote}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
