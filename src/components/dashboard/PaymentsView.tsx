import { CreditCard, Info, Receipt } from 'lucide-react';
import { formatInrCurrency, formatIsoDate } from '../../lib/validation';
import { PaymentRecord, QuotationRecord } from '../../types/platform';

interface PaymentsViewProps {
  quotations: QuotationRecord[];
  payments?: PaymentRecord[];
}

export function PaymentsView({ quotations, payments = [] }: PaymentsViewProps) {
  const approvedQuotes = quotations.filter((q) => q.status === 'APPROVED');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-blue-50 border border-blue-200 p-5 flex items-start gap-3 text-sm text-slate-800">
        <Info className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-950">
            Manual Payment Tracking (Online Gateway Not Connected)
          </p>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Online card checkout is not enabled in this version. Approved quotation totals,
            payment terms, and any offline/bank-transfer payments recorded by an authorized S0
            BUILD administrator appear below.
          </p>
        </div>
      </div>

      {/* Recorded Payment History */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-base font-bold text-slate-950">
              Recorded Payment History
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {payments.length} Record{payments.length === 1 ? '' : 's'}
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No offline payment entries have been recorded for your account yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-6">Payment ID</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Method / Reference</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-4 px-6 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {pay.payment_code}
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-slate-900">{pay.project_name || 'Project'}</p>
                      {pay.quotation_code && (
                        <p className="font-mono text-xs text-slate-500">{pay.quotation_code}</p>
                      )}
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{pay.payment_method}</p>
                      {pay.payment_reference && (
                        <p className="font-mono text-[11px] text-slate-500">
                          Ref: {pay.payment_reference}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatIsoDate(pay.paid_at)}
                    </td>
                    <td className="py-4 px-4 font-mono text-sm font-bold text-slate-950 tabular-nums whitespace-nowrap">
                      {formatInrCurrency(pay.amount_inr)}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                          pay.payment_status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : pay.payment_status === 'PARTIAL'
                              ? 'bg-amber-100 text-amber-800'
                              : pay.payment_status === 'REFUNDED'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {pay.payment_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Approved Quotation Commitments */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-violet-700" />
            <h2 className="font-display text-base font-bold text-slate-950">
              Approved Quotation Commitments
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {approvedQuotes.length} Approved
          </span>
        </div>

        {approvedQuotes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No approved quotations yet. Once you approve a project quotation, its milestone value
            and payment terms will appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-6">Quotation</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Payment Terms</th>
                  <th className="py-3 px-4">Approved On</th>
                  <th className="py-3 px-6 text-right">Total Scope Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {approvedQuotes.map((quote) => (
                  <tr key={quote.id}>
                    <td className="py-4 px-6 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {quote.quotation_code}
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-slate-900">{quote.project_name}</p>
                      <p className="text-xs text-slate-500">{quote.estimated_delivery}</p>
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-600">
                      {quote.payment_terms || 'Standard milestone schedule'}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatIsoDate(quote.responded_at || quote.issued_at)}
                    </td>
                    <td className="py-4 px-6 text-right font-mono text-sm font-bold text-slate-950 tabular-nums whitespace-nowrap">
                      {formatInrCurrency(quote.proposed_price_inr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
