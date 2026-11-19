import { ArrowRight, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { ImageWithFallback } from '../common/ImageWithFallback';

interface HeroSectionProps {
  onStartProject: () => void;
  onExploreServices: () => void;
}

export function HeroSection({ onStartProject, onExploreServices }: HeroSectionProps) {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[#050814] text-white border-b border-white/10"
    >
      {/* Subtle architectural ambient gradient */}
      <div
        className="pointer-events-none absolute -top-32 right-0 w-[640px] h-[520px] opacity-30 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 60% 40%, rgba(124, 58, 237, 0.45), rgba(37, 99, 235, 0.25) 55%, transparent 75%)',
        }}
        aria-hidden="true"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12 lg:pt-20 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Primary Value Proposition */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center space-y-6"
          >
            <p className="text-sm font-medium tracking-wide text-violet-300">
              S0 BUILD · Your Vision. We Build.
            </p>

            <h1
              className="font-display font-bold tracking-tight text-white text-balance leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}
            >
              Turn Your Ideas Into Powerful Digital Products.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              We design and develop custom apps, websites and software solutions to help businesses
              grow.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onStartProject}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all duration-150 shadow-lg shadow-violet-950/50 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                <span>Start Your Project</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExploreServices}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-slate-200 rounded-xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/30 transition-all duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <span>Explore Services</span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </motion.div>

          {/* Architectural Showcase Visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex"
          >
            <div className="relative w-full rounded-2xl overflow-hidden border border-white/15 bg-[#090F24] min-h-[280px] sm:min-h-[360px] lg:min-h-[420px]">
              <ImageWithFallback
                src="/src/assets/images/hero_s0build_studio_1795085079599.jpg"
                alt="Architectural dark glass modules representing custom software engineering at S0 BUILD"
                title="S0 BUILD Engineering Architecture"
                containerClassName="w-full h-full"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-[#050814]/95 via-[#050814]/65 to-transparent">
                <p className="text-xs font-medium text-blue-300 mb-1">
                  Custom Software Studio Platform
                </p>
                <p className="text-sm text-slate-200 leading-snug max-w-md">
                  Structured intake, requirement analysis, transparent quotations, and full-cycle
                  software delivery.
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-width Scope Strip below Hero Split */}
        <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: 'Mobile Applications', detail: 'iOS & Android Custom Builds' },
            { label: 'Web Platforms', detail: 'Corporate Sites & Web Portals' },
            { label: 'Business Software', detail: 'Tailored Internal Systems' },
            { label: 'SaaS Products', detail: 'Multi-Tenant Cloud Foundations' },
          ].map((item) => (
            <div key={item.label} className="space-y-1">
              <p className="font-display text-sm font-semibold text-white">{item.label}</p>
              <p className="text-xs text-slate-400">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
