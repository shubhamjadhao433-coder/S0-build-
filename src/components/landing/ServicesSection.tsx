import { ArrowUpRight, Code2, Cpu, Globe, Layers, PenTool, Smartphone } from 'lucide-react';
import { SERVICES_LIST } from '../../data/platformData';

interface ServicesSectionProps {
  onSelectService: (serviceTitle: string) => void;
}

const SERVICE_ICONS: Record<string, typeof Smartphone> = {
  'mobile-app-development': Smartphone,
  'website-development': Globe,
  'custom-software-development': Code2,
  'saas-product-development': Layers,
  'business-automation': Cpu,
  'ui-ux-design': PenTool,
};

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  return (
    <section id="services" className="bg-slate-50 text-slate-900 py-20 lg:py-24 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 lg:mb-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-violet-700">Engineering Capabilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
              Custom Software Built Around Your Business Goals
            </h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 max-w-md leading-relaxed">
            From early product discovery to full deployment, S0 BUILD delivers focused software
            solutions across six core engineering disciplines.
          </p>
        </div>

        {/* Asymmetric 12-column bento grid avoiding repetitive 3-col symmetry */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {SERVICES_LIST.map((service, idx) => {
            const Icon = SERVICE_ICONS[service.id] ?? Code2;
            const colSpanClass =
              idx === 0 || idx === 3
                ? 'lg:col-span-7'
                : idx === 1 || idx === 2
                  ? 'lg:col-span-5'
                  : 'lg:col-span-6';

            return (
              <article
                key={service.id}
                className={`${colSpanClass} group flex flex-col justify-between rounded-2xl p-6 sm:p-8 bg-white border border-slate-200/90 hover:border-violet-300 transition-colors duration-200`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                      {service.index} · {service.engagementScope}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-gradient-to-br group-hover:from-violet-600 group-hover:to-blue-600 flex items-center justify-center text-slate-700 group-hover:text-white transition-colors duration-200 shrink-0">
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-950">
                    {service.index}. {service.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {service.summary}
                  </p>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs font-medium text-slate-500">
                    {service.deliverables.join(' · ')}
                  </p>

                  <button
                    type="button"
                    onClick={() => onSelectService(service.title)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md"
                  >
                    <span>Request Scope</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
