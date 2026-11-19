import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  formatDbQuotationStatus,
  formatInrCurrency,
  formatIsoDate,
} from '../../lib/validation';
import { DbQuotationStatus, QuotationRecord } from '../../types/platform';
import { QuotationStatusLabel } from './StatusIndicator';

interface QuotationsViewProps {
  quotations: QuotationRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRespondQuotation: (
    quotationId: string,
    decision: Extract<DbQuotationStatus, 'APPROVED' | 'REJECTED'>,
    rejectionReason?: string
  ) => Promise<void>;
  onOpenProject: (projectId: string) => void;
}

export function QuotationsView({
  quotations,
  loading,
  error,
  onRetry,
  onRespondQuotation,
  onOpenProject,
}: QuotationsViewProps) {
  const [filterStatus, setFilterStatus] = useState<'All' | DbQuotationStatus>('All');
  const [pendingAction, setPendingAction] = useState<{
    quotation: QuotationRecord;
    decision: Extract<DbQuotationStatus, 'APPROVED' | 'REJECTED'>;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredQuotations =
    filterStatus === 'All'
      ? quotations
      : quotations.filter((q) => q.status === filterStatus);

  const handleConfirmDecision = async () => {
    if (!pendingAction) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await onRespondQuotation(
        pendingAction.quotation.id,
        pendingAction.decision,
        pendingAction.decision === 'REJECTED' ? rejectionReason.trim() : undefined
      );
      setPendingAction(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update quotation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading quotations">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3 animate-pulse"
          >
            <div className="h-4 w-36 bg-slate-200 rounded" />
            <div className="h-6 w-64 bg-slate-200 rounded" />
            <div className="h-10 w-full bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-white border border-red-200 p-10 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-slate-950">
            Unable to Load Quotations
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg bg-slate-900 hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">Project Quotations</h2>
          <p className="text-xs text-slate-500">
            Review itemized proposals, deliverables, and payment terms issued by S0 BUILD.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
          {(['All', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterStatus(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                filterStatus === tab
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'All' ? 'All' : formatDbQuotationStatus(tab)}
            </button>
          ))}
        </div>
      </div>

      {filteredQuotations.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
          <FileSpreadsheet className="w-9 h-9 text-slate-400 mx-auto" strokeWidth={1.5} />
          <h3 className="font-display text-lg font-semibold text-slate-950">
            No Quotations Found
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Quotations issued by the S0 BUILD team after requirement analysis will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuotations.map((quote) => (
            <article
              key={quote.id}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <p className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                    {quote.quotation_code}
                    {quote.version && quote.version > 1 ? ` · Revision v${quote.version}` : ''} ·
                    Issued {formatIsoDate(quote.issued_at)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenProject(quote.project_id)}
                    className="font-display text-xl font-bold text-slate-950 hover:text-violet-700 transition-colors text-left"
                  >
                    {quote.project_name || 'Project'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">Total Estimated Cost</p>
                    <p className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                      {formatInrCurrency(quote.proposed_price_inr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">Estimated Timeline</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {quote.estimated_delivery}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 mb-0.5">Status</p>
                    <QuotationStatusLabel status={quote.status} />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">Project Scope</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{quote.scope_summary}</p>
                </div>

                {quote.deliverables && quote.deliverables.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold text-slate-500 mb-1.5">Deliverables</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                      {quote.deliverables.map((del) => (
                        <li key={del} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
                          <span>{del}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <p className="font-semibold text-slate-500">Payment Terms</p>
                    <p className="text-slate-800 mt-0.5">
                      {quote.payment_terms || 'To be confirmed upon approval'}
                    </p>
                  </div>
                  {quote.notes && (
                    <div>
                      <p className="font-semibold text-slate-500">Quotation Notes</p>
                      <p className="text-slate-700 mt-0.5">{quote.notes}</p>
                    </div>
                  )}
                </div>
              </div>

              {quote.rejection_reason && quote.status === 'REJECTED' && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
                  Rejection Note: {quote.rejection_reason}
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <span className="text-xs text-slate-500">
                  Online card payments are not enabled; offline milestone payments are tracked under
                  Payments.
                </span>

                {quote.status === 'PENDING' ? (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectionReason('');
                        setActionError(null);
                        setPendingAction({ quotation: quote, decision: 'REJECTED' });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setPendingAction({ quotation: quote, decision: 'APPROVED' });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Quotation</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenProject(quote.project_id)}
                    className="text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors self-start sm:self-auto"
                  >
                    View Linked Project
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quotation-confirm-title"
          onClick={() => {
            if (!submitting) setPendingAction(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {pendingAction.quotation.quotation_code}
              </p>
              <h3 id="quotation-confirm-title" className="font-display text-xl font-bold text-slate-950">
                {pendingAction.decision === 'APPROVED'
                  ? 'Confirm Quotation Approval'
                  : 'Confirm Quotation Rejection'}
              </h3>
              <p className="text-sm text-slate-600">
                {pendingAction.quotation.project_name} ·{' '}
                {formatInrCurrency(pendingAction.quotation.proposed_price_inr)}
              </p>
            </div>

            {pendingAction.decision === 'REJECTED' && (
              <div className="space-y-1.5">
                <label htmlFor="reject-reason" className="block text-xs font-semibold text-slate-700">
                  Revision or Rejection Note (Optional)
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  disabled={submitting}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Share budget or scope adjustments needed..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none"
                />
              </div>
            )}

            {actionError && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 flex items-start gap-2 text-xs text-slate-700">
              <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <p>
                This records your decision in PostgreSQL and updates the project stage
                automatically.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDecision}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors disabled:opacity-60 ${
                  pendingAction.decision === 'APPROVED'
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  Confirm {formatDbQuotationStatus(pendingAction.decision)}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
