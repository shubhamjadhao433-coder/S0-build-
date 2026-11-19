import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { PortfolioProject } from '../../types/platform';
import { ImageWithFallback } from '../common/ImageWithFallback';

interface PortfolioModalProps {
  project: PortfolioProject | null;
  onClose: () => void;
  onRequestSimilar: (serviceCategory: string) => void;
}

export function PortfolioModal({
  project,
  onClose,
  onRequestSimilar,
}: PortfolioModalProps) {
  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0A1024] border border-white/15 rounded-2xl overflow-hidden text-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="aspect-[16/9] w-full overflow-hidden border-b border-white/10 relative">
          <ImageWithFallback
            src={project.imagePath}
            alt={project.imageAlt}
            title={project.title}
            containerClassName="w-full h-full"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#050814]/80 border border-white/15 text-slate-200 hover:text-white hover:bg-[#050814] transition-colors"
            aria-label="Close concept preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-300">
              {project.sampleLabel} · {project.categoryLabel}
            </p>
            <h2 id="portfolio-modal-title" className="font-display text-2xl font-bold text-white">
              {project.title}
            </h2>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{project.summary}</p>

          <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-violet-300">Architecture Focus (Sample)</p>
            <p className="text-sm text-slate-300 leading-relaxed">{project.architectureNote}</p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10">
            <p className="text-xs text-slate-400">{project.capabilities.join(' · ')}</p>
            <button
              type="button"
              onClick={() => onRequestSimilar(project.categoryLabel)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0"
            >
              <span>Discuss Similar Scope</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
