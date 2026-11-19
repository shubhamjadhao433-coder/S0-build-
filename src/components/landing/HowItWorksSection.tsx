import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PROCESS_STEPS } from '../../data/platformData';

interface HowItWorksSectionProps {
  onStartProject: () => void;
}

export function HowItWorksSection({ onStartProject }: HowItWorksSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStep = PROCESS_STEPS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="bg-[#050814] text-white py-20 lg:py-24 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3 mb-12 lg:mb-14">
          <p className="text-sm font-semibold text-blue-400">How It Works</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            Six Structured Milestones From First Idea to Production Launch
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Every engagement follows a clear, documented sequence so you always know what is being
            analysed, quoted, built, and verified.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Interactive 6-Step Selector */}
          <div className="lg:col-span-5 space-y-2.5" role="tablist" aria-label="Development Process Steps">
            {PROCESS_STEPS.map((step, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={step.stepNumber}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveIndex(index)}
                  className={`w-full text-left px-5 py-4 rounded-xl border transition-all duration-150 flex items-center justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSelected
                      ? 'bg-gradient-to-r from-violet-600/20 to-blue-600/20 border-violet-500/60 text-white'
                      : 'bg-white/[0.02] border-white/10 text-slate-300 hover:bg-white/[0.05] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className={`font-mono text-xs font-medium tabular-nums shrink-0 ${
                        isSelected ? 'text-violet-300' : 'text-slate-500'
                      }`}
                    >
                      {step.stepNumber}
                    </span>
                    <span className="font-display text-base font-semibold truncate">
                      {step.title}
                    </span>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                      isSelected ? 'text-blue-300 translate-x-0.5' : 'text-slate-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Active Step Detail Panel */}
          <div
            role="tabpanel"
            className="lg:col-span-7 rounded-2xl bg-[#0A1026] border border-white/15 p-6 sm:p-10 space-y-8"
          >
            <div className="space-y-3">
              <p className="font-mono text-xs font-medium text-violet-300 tabular-nums">
                Stage {activeStep.stepNumber} of 06 · Output: {activeStep.outputArtifact}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {activeStep.stepNumber}. {activeStep.title}
              </h3>
              <p className="text-base text-slate-300 leading-relaxed">{activeStep.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-white/10">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-blue-300">Your Involvement</p>
                <p className="text-sm text-slate-300 leading-relaxed">{activeStep.customerRole}</p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-violet-300">S0 BUILD Engineering Team</p>
                <p className="text-sm text-slate-300 leading-relaxed">{activeStep.teamRole}</p>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Deliverable: {activeStep.outputArtifact}</span>
              </div>

              <button
                type="button"
                onClick={onStartProject}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0"
              >
                <span>Begin at Stage 01</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
