import { FormEvent, useState } from 'react';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { formatTimestampLabel } from '../../lib/validation';
import { ProjectMessageRecord, ProjectRecord } from '../../types/platform';

interface MessagesViewProps {
  projects: ProjectRecord[];
  messages: ProjectMessageRecord[];
  currentUserId: string;
  onSendMessage: (projectId: string, body: string) => Promise<void>;
}

export function MessagesView({
  projects,
  messages,
  currentUserId,
  onSendMessage,
}: MessagesViewProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    projects[0]?.id ?? ''
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const threadMessages = activeProject
    ? messages.filter((m) => m.project_id === activeProject.id)
    : [];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeProject) return;
    if (draft.trim().length < 1) {
      setError('Please enter a message before sending.');
      return;
    }
    setError(null);
    setSending(true);
    try {
      await onSendMessage(activeProject.id, draft.trim());
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  if (projects.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
        <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="font-display text-lg font-semibold text-slate-950">No Project Threads</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Project message threads become available once you submit a project request.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
        <p className="px-2 py-1 text-xs font-semibold text-slate-500">Project Channels</p>
        {projects.map((proj) => {
          const isSelected = activeProject?.id === proj.id;
          const count = messages.filter((m) => m.project_id === proj.id).length;
          return (
            <button
              key={proj.id}
              type="button"
              onClick={() => setSelectedProjectId(proj.id)}
              className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-violet-50 border-violet-300 text-slate-950'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold truncate">{proj.name}</p>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {count}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {proj.assigned_manager_name || 'Pending Assignment'}
              </p>
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between min-h-[420px] space-y-5">
        <div className="space-y-4">
          <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                {activeProject?.name}
              </h2>
              <p className="text-xs text-slate-500">
                Manager: {activeProject?.assigned_manager_name || 'Pending Assignment'}
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {activeProject?.project_code}
            </span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {threadMessages.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No messages in this project thread yet. Start the conversation below.
              </p>
            ) : (
              threadMessages.map((msg) => {
                const isOwn = msg.sender_id === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-4 border text-sm space-y-1 ${
                      isOwn ? 'bg-violet-50/70 border-violet-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {msg.sender_name || 'Member'}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {formatTimestampLabel(msg.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{msg.body}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 pt-4 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              disabled={sending}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Write a message to your project team..."
              aria-label="Message content"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{sending ? 'Sending...' : 'Send Message'}</span>
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>
      </div>
    </div>
  );
}
