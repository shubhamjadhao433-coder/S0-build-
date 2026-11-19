import { ChangeEvent, FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  DB_PROJECT_STATUS_ORDER,
  formatByteSize,
  formatDbProjectStatus,
  formatIsoDate,
  formatTimestampLabel,
  getStageIndexForStatus,
} from '../../lib/validation';
import {
  getSignedProjectFileUrl,
  uploadFileToProject,
} from '../../services/supabaseDataService';
import { ProjectMessageRecord, ProjectRecord } from '../../types/platform';
import { ProjectStatusLabel, QuotationStatusLabel } from './StatusIndicator';

interface ProjectDetailsViewProps {
  project: ProjectRecord;
  messages: ProjectMessageRecord[];
  currentUserId: string;
  onBack: () => void;
  onSendMessage: (projectId: string, body: string) => Promise<void>;
  onFileUploaded?: () => Promise<void> | void;
  allowFileUpload?: boolean;
}

export function ProjectDetailsView({
  project,
  messages,
  currentUserId,
  onBack,
  onSendMessage,
  onFileUploaded,
  allowFileUpload = true,
}: ProjectDetailsViewProps) {
  const [draftMessage, setDraftMessage] = useState('');
  const [msgError, setMsgError] = useState<string | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const projectMessages = messages.filter((m) => m.project_id === project.id);
  const stageIndex = getStageIndexForStatus(project.status);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    if (draftMessage.trim().length < 1) {
      setMsgError('Enter a message before sending.');
      return;
    }
    setMsgError(null);
    setSendingMsg(true);
    try {
      await onSendMessage(project.id, draftMessage.trim());
      setDraftMessage('');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDownloadFile = async (fileId: string, storagePath: string) => {
    setFileError(null);
    setDownloadingFileId(fileId);
    try {
      const signedUrl = await getSignedProjectFileUrl(storagePath);
      const anchor = document.createElement('a');
      anchor.href = signedUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to download file.');
    } finally {
      setDownloadingFileId(null);
    }
  };

  const handleUploadNewFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !currentUserId) return;

    setFileError(null);
    setUploadingFile(true);
    try {
      await uploadFileToProject({
        projectId: project.id,
        folderOwnerId: project.customer_id,
        uploadedBy: currentUserId,
        file,
      });
      await onFileUploaded?.();
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingFile(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </button>

        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {project.project_code}
        </span>
      </div>

      {/* Header Summary Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-violet-700">
              {project.project_type}
              {project.preferred_platform ? ` · ${project.preferred_platform}` : ''}
              {project.usage_type ? ` · ${project.usage_type}` : ''}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
              {project.name}
            </h2>
            {project.business_name && (
              <p className="text-sm text-slate-600">{project.business_name}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs text-slate-500 mb-1">Current Stage</p>
              <ProjectStatusLabel status={project.status} />
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Quotation</p>
              <QuotationStatusLabel status={project.quotation_status} />
            </div>
          </div>
        </div>

        {/* Assigned Team & Important Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-violet-700" />
              <span>Assigned Team</span>
            </p>
            <p className="font-semibold text-slate-900">
              {project.assigned_developer_name
                ? `Dev: ${project.assigned_developer_name}`
                : project.assigned_manager_name || 'Pending Assignment'}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-700" />
              <span>Submission Date</span>
            </p>
            <p className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatIsoDate(project.created_at)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Last Updated</p>
            <p className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatIsoDate(project.updated_at)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Target Timeline</p>
            <p className="font-semibold text-slate-900">
              {project.timeline}
              {project.target_window && project.target_window !== project.timeline
                ? ` · ${project.target_window}`
                : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Progress Timeline */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-slate-950">Progress Timeline</h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {project.status === 'REJECTED'
              ? 'Status: Rejected'
              : `Stage ${stageIndex + 1} of ${DB_PROJECT_STATUS_ORDER.length}`}
          </span>
        </div>

        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {DB_PROJECT_STATUS_ORDER.map((stageCode, idx) => {
            const isRejected = project.status === 'REJECTED';
            const isComplete = !isRejected && idx < stageIndex;
            const isCurrent = !isRejected && idx === stageIndex;
            return (
              <li
                key={stageCode}
                className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                  isCurrent
                    ? 'border-violet-600 bg-violet-50 text-slate-950'
                    : isComplete
                      ? 'border-emerald-200 bg-emerald-50/50 text-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    0{idx + 1}
                  </span>
                  {(isComplete || isCurrent) && (
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        isCurrent ? 'text-violet-700' : 'text-emerald-600'
                      }`}
                    />
                  )}
                </div>
                <p className="font-semibold leading-tight">{formatDbProjectStatus(stageCode)}</p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Requirements & Uploaded Files */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
            <h3 className="font-display text-lg font-bold text-slate-950">Project Requirements</h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {project.requirements?.detailed_requirements || 'No requirement details stored.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
              <div>
                <p className="font-semibold text-slate-500 mb-1">Target Users</p>
                <p className="text-slate-900">{project.requirements?.target_users || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-500 mb-1">Budget Tier</p>
                <p className="font-mono text-slate-900 tabular-nums">{project.budget_range}</p>
              </div>
            </div>

            {project.requirements && project.requirements.main_features.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-500">Main Features Requested</p>
                <ul className="space-y-1.5 text-sm text-slate-800">
                  {project.requirements.main_features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.requirements?.reference_url && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-1">Reference Link</p>
                <a
                  href={project.requirements.reference_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                >
                  <span>{project.requirements.reference_url}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-slate-950">Uploaded Files</h3>
              {allowFileUpload && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg cursor-pointer transition-colors">
                  {uploadingFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingFile ? 'Uploading...' : 'Upload File'}</span>
                  <input
                    type="file"
                    disabled={uploadingFile}
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,.xlsx,.zip"
                    onChange={handleUploadNewFile}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {fileError && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{fileError}</span>
              </div>
            )}
            {project.files.length === 0 ? (
              <p className="text-sm text-slate-500">No reference files attached to this request.</p>
            ) : (
              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {project.files.map((file) => (
                  <li
                    key={file.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="font-semibold text-slate-900 truncate">
                        {file.file_name}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {formatByteSize(file.size_bytes)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingFileId === file.id}
                      onClick={() => handleDownloadFile(file.id, file.storage_path)}
                      className="inline-flex items-center gap-1.5 font-semibold text-violet-700 hover:text-blue-700 transition-colors shrink-0 disabled:opacity-50"
                    >
                      {downloadingFileId === file.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Download</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {project.activity.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-slate-950">Project Activity</h3>
              <ul className="space-y-3 divide-y divide-slate-100">
                {project.activity.map((act) => (
                  <li key={act.id} className="pt-3 first:pt-0 flex items-start justify-between gap-3 text-xs">
                    <span className="text-slate-700">{act.description}</span>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">
                      {formatIsoDate(act.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Project Messages Section */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-950">Project Messages</h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {projectMessages.length}
              </span>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {projectMessages.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No messages yet for this project. Send a message to your assigned team below.
                </p>
              ) : (
                projectMessages.map((msg) => {
                  const isOwn = msg.sender_id === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                        isOwn
                          ? 'bg-violet-50/70 border-violet-200 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          {msg.sender_name || 'Member'}
                          {msg.sender_role && msg.sender_role !== 'CUSTOMER'
                            ? ` (${msg.sender_role})`
                            : ''}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatTimestampLabel(msg.created_at)}
                        </span>
                      </div>
                      <p className="leading-relaxed">{msg.body}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <form onSubmit={handleSend} className="space-y-3 pt-4 border-t border-slate-200">
            <textarea
              rows={2}
              disabled={sendingMsg}
              value={draftMessage}
              onChange={(e) => {
                setDraftMessage(e.target.value);
                if (msgError) setMsgError(null);
              }}
              placeholder="Write a requirement note or question..."
              aria-label="Project message input"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none disabled:opacity-60"
            />
            {msgError && <p className="text-xs text-red-600">{msgError}</p>}
            <button
              type="submit"
              disabled={sendingMsg}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
            >
              {sendingMsg ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{sendingMsg ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
