import { useEffect } from 'react';
import { X } from 'lucide-react';
import { LegalDocumentContent } from '../../types/platform';

interface LegalModalProps {
  document: LegalDocumentContent | null;
  onClose: () => void;
}

export function LegalModal({ document, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#0A1024] border border-white/15 rounded-2xl p-6 sm:p-8 text-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <p className="text-xs text-violet-300 mb-1">{document.updatedLabel}</p>
            <h2 id="legal-modal-title" className="font-display text-xl font-semibold text-white">
              {document.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5 max-h-[60vh] overflow-y-auto pr-1">
          {document.sections.map((section) => (
            <div key={section.heading} className="space-y-1.5">
              <h3 className="text-sm font-semibold text-white">{section.heading}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{section.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-5 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
