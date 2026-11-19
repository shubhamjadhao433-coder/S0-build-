import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Plus,
  Send,
} from 'lucide-react';
import { formatIsoDate, formatTimestampLabel } from '../../lib/validation';
import {
  fetchTicketMessages,
  sendTicketMessage,
} from '../../services/supabaseDataService';
import {
  DbTicketPriority,
  DbTicketStatus,
  ProjectRecord,
  SupportTicketMessageRecord,
  SupportTicketRecord,
} from '../../types/platform';

interface SupportViewProps {
  projects: ProjectRecord[];
  tickets: SupportTicketRecord[];
  onCreateTicket: (input: {
    subject: string;
    projectId: string | null;
    priority: DbTicketPriority;
    description: string;
  }) => Promise<void>;
}

const PRIORITY_LABELS: Record<DbTicketPriority, string> = {
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
};

const TICKET_STATUS_LABELS: Record<DbTicketStatus, string> = {
  OPEN: 'Open',
  IN_REVIEW: 'In Review',
  RESOLVED: 'Resolved',
};

export function SupportView({ projects, tickets, onCreateTicket }: SupportViewProps) {
  const [subject, setSubject] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [priority, setPriority] = useState<DbTicketPriority>('NORMAL');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<{ subject?: string; description?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdBanner, setCreatedBanner] = useState(false);

  // Ticket conversation drawer state
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [threadByTicket, setThreadByTicket] = useState<
    Record<string, SupportTicketMessageRecord[]>
  >({});
  const [loadingThreadId, setLoadingThreadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [migrationRequiredForReplies, setMigrationRequiredForReplies] = useState(false);

  const handleToggleThread = async (ticketId: string) => {
    if (expandedTicketId === ticketId) {
      setExpandedTicketId(null);
      return;
    }
    setExpandedTicketId(ticketId);
    setThreadError(null);
    setLoadingThreadId(ticketId);
    try {
      const res = await fetchTicketMessages(ticketId);
      setThreadByTicket((prev) => ({ ...prev, [ticketId]: res.messages }));
      setMigrationRequiredForReplies(!res.migration004Applied);
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Unable to load ticket replies.');
    } finally {
      setLoadingThreadId(null);
    }
  };

  const handleSendReply = async (event: FormEvent, ticketId: string) => {
    event.preventDefault();
    if (!replyDraft.trim()) return;
    setThreadError(null);
    setSendingReply(true);
    try {
      const created = await sendTicketMessage(ticketId, replyDraft.trim());
      setThreadByTicket((prev) => ({
        ...prev,
        [ticketId]: [...(prev[ticketId] ?? []), created],
      }));
      setReplyDraft('');
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors: { subject?: string; description?: string } = {};
    if (subject.trim().length < 5) {
      nextErrors.subject = 'Please provide a clear ticket subject (at least 5 characters).';
    }
    if (description.trim().length < 15) {
      nextErrors.description = 'Please describe your issue (at least 15 characters).';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onCreateTicket({
        subject: subject.trim(),
        projectId: projectId || null,
        priority,
        description: description.trim(),
      });
      setSubject('');
      setDescription('');
      setCreatedBanner(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to create support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* New Support Ticket Form */}
      <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-5 self-start">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-950">Open Support Ticket</h2>
          <p className="text-xs text-slate-500">
            Submit scope questions, timeline requests, or technical support inquiries.
          </p>
        </div>

        {createdBanner && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>Support ticket saved to your account.</p>
          </div>
        )}

        {submitError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>{submitError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="sup-subject" className="block text-xs font-semibold text-slate-700">
              Subject
            </label>
            <input
              id="sup-subject"
              type="text"
              disabled={submitting}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setCreatedBanner(false);
                if (errors.subject) setErrors((p) => ({ ...p, subject: undefined }));
              }}
              placeholder="e.g., Clarification on milestone schedule"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 disabled:opacity-60"
            />
            {errors.subject && <p className="text-xs text-red-600">{errors.subject}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="sup-project" className="block text-xs font-semibold text-slate-700">
                Related Project
              </label>
              <select
                id="sup-project"
                disabled={submitting}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                <option value="">General Account Inquiry</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sup-priority" className="block text-xs font-semibold text-slate-700">
                Priority
              </label>
              <select
                id="sup-priority"
                disabled={submitting}
                value={priority}
                onChange={(e) => setPriority(e.target.value as DbTicketPriority)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sup-desc" className="block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              id="sup-desc"
              rows={4}
              disabled={submitting}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
              }}
              placeholder="Explain what assistance you need..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none disabled:opacity-60"
            />
            {errors.description && <p className="text-xs text-red-600">{errors.description}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{submitting ? 'Submitting...' : 'Submit Ticket'}</span>
          </button>
        </form>
      </div>

      {/* Tickets List */}
      <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-violet-700" />
            <h2 className="font-display text-lg font-bold text-slate-950">Support Tickets</h2>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {tickets.length} Total
          </span>
        </div>

        {tickets.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            You have not submitted any support tickets yet.
          </p>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => {
              const isExpanded = expandedTicketId === ticket.id;
              const thread = threadByTicket[ticket.id] ?? [];
              return (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-600 tabular-nums">
                      {ticket.ticket_code} · {formatIsoDate(ticket.created_at)}
                    </span>
                    <span
                      className={`font-semibold ${
                        ticket.status === 'RESOLVED'
                          ? 'text-emerald-700'
                          : ticket.status === 'IN_REVIEW'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {TICKET_STATUS_LABELS[ticket.status]} · {PRIORITY_LABELS[ticket.priority]}{' '}
                      Priority
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-950">{ticket.subject}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ticket.description}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <p className="text-[11px] font-medium text-slate-500">
                      Project Reference: {ticket.project_name || 'General Account Inquiry'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleToggleThread(ticket.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{isExpanded ? 'Hide Replies' : 'View / Reply'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 mt-2 border-t border-slate-200 space-y-3">
                      {loadingThreadId === ticket.id ? (
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Loading conversation...</span>
                        </div>
                      ) : migrationRequiredForReplies ? (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                          Apply <code className="font-mono">004_admin_developer_workflow.sql</code>{' '}
                          in Supabase SQL Editor to enable support ticket reply threads.
                        </p>
                      ) : (
                        <>
                          {thread.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No replies yet. Add a follow-up message below if you have extra
                              context.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                              {thread.map((msg) => (
                                <div
                                  key={msg.id}
                                  className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-900">
                                      {msg.sender_name}{' '}
                                      {msg.sender_role === 'ADMIN' ? '(S0 BUILD Support)' : ''}
                                    </span>
                                    <span className="font-mono text-[10px] text-slate-400">
                                      {formatTimestampLabel(msg.created_at)}
                                    </span>
                                  </div>
                                  <p className="text-slate-700">{msg.body}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          {threadError && <p className="text-xs text-red-600">{threadError}</p>}

                          <form
                            onSubmit={(e) => void handleSendReply(e, ticket.id)}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={replyDraft}
                              disabled={sendingReply}
                              onChange={(e) => setReplyDraft(e.target.value)}
                              placeholder="Send an additional support message..."
                              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                            />
                            <button
                              type="submit"
                              disabled={sendingReply || !replyDraft.trim()}
                              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white rounded-lg bg-slate-900 hover:bg-violet-700 disabled:opacity-50"
                            >
                              {sendingReply ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>Send</span>
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
