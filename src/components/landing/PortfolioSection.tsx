import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PORTFOLIO_PROJECTS } from '../../data/platformData';
import { PortfolioCategory, PortfolioProject } from '../../types/platform';
import { ImageWithFallback } from '../common/ImageWithFallback';

interface PortfolioSectionProps {
  onInspectProject: (project: PortfolioProject) => void;
}

const FILTER_OPTIONS: { id: PortfolioCategory; label: string }[] = [
  { id: 'all', label: 'All Concepts' },
  { id: 'mobile', label: 'Mobile Apps' },
  { id: 'saas', label: 'SaaS Platforms' },
  { id: 'web', label: 'Web Portals' },
  { id: 'automation', label: 'Automation' },
];

export function PortfolioSection({ onInspectProject }: PortfolioSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<PortfolioCategory>('all');

  const visibleProjects =
    selectedCategory === 'all'
      ? PORTFOLIO_PROJECTS
      : PORTFOLIO_PROJECTS.filter((project) => project.category === selectedCategory);

  return (
    <section
      id="portfolio"
      className="bg-[#080D1F] text-white py-20 lg:py-24 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 lg:mb-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-violet-300">
              Portfolio · Sample &amp; Demo Concepts
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Illustrative Product Architecture &amp; Sample Builds
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              The showcases below are Phase 1 sample and demo concepts illustrating S0 BUILD UI
              craft and system architecture across mobile, web, SaaS, and automation.
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div
            className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-white/[0.04] border border-white/10 self-start lg:self-auto"
            role="group"
            aria-label="Filter sample projects by category"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = selectedCategory === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedCategory(option.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    active
                      ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {visibleProjects.map((project) => (
            <article
              key={project.id}
              className="group rounded-2xl overflow-hidden bg-[#0D142E] border border-white/10 hover:border-violet-400/50 transition-colors duration-200 flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden border-b border-white/10">
                <ImageWithFallback
                  src={project.imagePath}
                  alt={project.imageAlt}
                  title={project.title}
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>

              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-blue-300">
                    {project.sampleLabel} · {project.categoryLabel}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">{project.title}</h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    {project.summary}
                  </p>
                </div>

                <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-400">{project.capabilities.join(' · ')}</p>

                  <button
                    type="button"
                    onClick={() => onInspectProject(project)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Inspect Concept</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
