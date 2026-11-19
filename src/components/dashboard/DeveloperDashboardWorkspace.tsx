import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Code2,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { useAuth } from '../../context/AuthContext';
import {
  DEVELOPER_PERMITTED_STATUSES,
  formatDbProjectStatus,
  formatIsoDate,
} from '../../lib/validation';
import {
  AuthExpiredError,
  fetchDeveloperWorkspace,
  markAllNotificationsRead,
  markNotificationRead,
  sendProjectMessage,
  submitDeveloperProgress,
  updateProfileSettings,
} from '../../services/supabaseDataService';
import {
  AppRoute,
  DbProjectStatus,
  DeveloperDashboardSection,
  NotificationRecord,
  ProjectMessageRecord,
  ProjectRecord,
} from '../../types/platform';
import { MessagesView } from './MessagesView';
import { NotificationsView } from './NotificationsView';
import { ProfileView } from './ProfileView';
import { ProjectDetailsView } from './ProjectDetailsView';
import { ProjectStatusLabel } from './StatusIndicator';

interface DeveloperDashboardWorkspaceProps {
  onNavigateRoute: (route: AppRoute) => void;
}

const DEV_NAV: {
  id: Exclude<DeveloperDashboardSection, 'project-details'>;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Assigned Projects', icon: FolderKanban },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

export function DeveloperDashboardWorkspace({
  onNavigateRoute,
}: DeveloperDashboardWorkspaceProps) {
  const { user, profile, signOut, refreshProfile, handleSessionExpiry } = useAuth();

  const [section, setSection] = useState<DeveloperDashboardSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [messages, setMessages] = useState<ProjectMessageRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [migration004Applied, setMigration004Applied] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Progress Update Form
  const [nextStatus, setNextStatus] = useState<DbProjectStatus>('DEVELOPMENT');
  const [progressNote, setProgressNote] = useState('');
  const [postToMessages, setPostToMessages] = useState(true);
  const [updatingProgress, setUpdatingProgress] = useState(false);
  const [progressError, setProgressError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const handleAuthErr = useCallback(
    async (err: unknown): Promise<boolean> => {
      if (err instanceof AuthExpiredError) {
        await handleSessionExpiry(err.message);
        onNavigateRoute('login');
        return true;
      }
      return false;
    },
    [handleSessionExpiry, onNavigateRoute]
  );

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchDeveloperWorkspace();
      setProjects(data.projects);
      setMessages(data.messages);
      setNotifications(data.notifications);
      setMigration004Applied(data.migration004Applied);
      setSelectedProjectId((prev) =>
        prev && data.projects.some((p) => p.id === prev)
          ? prev
          : (data.projects[0]?.id ?? '')
      );
    } catch (err) {
      const expired = await handleAuthErr(err);
      if (!expired) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load assigned projects.');
      }
    } finally {
      setLoading(false);
    }
  }, [user, handleAuthErr]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  useEffect(() => {
    if (selectedProject) {
      setNextStatus(
        DEVELOPER_PERMITTED_STATUSES.includes(selectedProject.status)
          ? selectedProject.status
          : 'DEVELOPMENT'
      );
      setProgressError(null);
    }
  }, [selectedProject]);

  const unreadNotifications = notifications.filter((n) => !n.is_read).length;

  const handleSubmitProgress = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedProject) return;
    setProgressError(null);
    setUpdatingProgress(true);
    try {
      await submitDeveloperProgress(selectedProject.id, {
        status: nextStatus,
        progressNote: progressNote.trim() || undefined,
        postToMessages,
      });
      setProgressNote('');
      await loadWorkspace();
      showToast(`Progress saved for ${selectedProject.project_code}.`);
    } catch (err) {
      const expired = await handleAuthErr(err);
      if (!expired) {
        setProgressError(
          err instanceof Error ? err.message : 'Unable to submit developer progress update.'
        );
      }
    } finally {
      setUpdatingProgress(false);
    }
  };

  const handleSendMessage = async (projectId: string, body: string) => {
    if (!user) return;
    const created = await sendProjectMessage(projectId, user.id, body);
    setMessages((prev) => [...prev, created]);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      onNavigateRoute('login');
    } finally {
      setLoggingOut(false);
    }
  };

  const assignedCount = projects.length;
  const activeCount = projects.filter((p) => p.status === 'DEVELOPMENT').length;
  const testingCount = projects.filter((p) => p.status === 'TESTING').length;
  const completedCount = projects.filter((p) => p.status === 'COMPLETED').length;
  const pendingStartCount = projects.filter(
    (p) => p.status !== 'COMPLETED' && p.status !== 'REJECTED' && p.status !== 'DEVELOPMENT' && p.status !== 'TESTING'
  ).length;

  const summaryCards = [
    { label: 'Assigned Projects', value: assignedCount },
    { label: 'Active Builds', value: activeCount },
    { label: 'In Testing', value: testingCount },
    { label: 'Completed', value: completedCount },
    { label: 'Pending Kickoff', value: pendingStartCount },
  ];

  const renderSidebar = () => (
    <div className="h-full flex flex-col justify-between bg-[#050814] text-slate-200 border-r border-white/10">
      <div className="p-5 space-y-6">
        <div className="space-y-1.5 pb-4 border-b border-white/10">
          <BrandMark onClick={() => onNavigateRoute('home')} tone="dark" />
          <p className="text-[11px] font-medium text-blue-300 flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5" />
            <span>Developer Workspace</span>
          </p>
        </div>

        <nav className="space-y-1" aria-label="Developer Navigation">
          {DEV_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              section === item.id ||
              (item.id === 'projects' && section === 'project-details');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/25 to-blue-600/20 text-white border border-violet-500/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifications > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-violet-600 text-white">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-5 border-t border-white/10 space-y-3">
        <div className="text-xs space-y-0.5">
          <p className="font-semibold text-white truncate">{profile?.full_name || 'Developer'}</p>
          <p className="text-slate-400 truncate">{profile?.email || user?.email}</p>
          <p className="font-mono text-[10px] text-blue-300 pt-0.5">DEVELOPER</p>
        </div>
        <button
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] border border-white/10 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{loggingOut ? 'Signing Out...' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebar()}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open developer navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-slate-500 truncate">
              S0 BUILD / Developer Workspace /{' '}
              <span className="font-semibold text-slate-900 capitalize">{section.replace('-', ' ')}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSection('notifications')}
              className="relative w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-violet-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadWorkspace()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white border border-slate-200" />
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-white border border-red-200 p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
              <p className="text-sm text-slate-700">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {summaryCards.map((c) => (
                      <div
                        key={c.label}
                        className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5"
                      >
                        <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                        <p className="font-display text-2xl font-bold text-slate-950 tabular-nums">
                          {c.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-base font-bold text-slate-950">
                          Your Assigned Projects
                        </h2>
                        <p className="text-xs text-slate-500">
                          Strictly scoped to builds assigned to your account by S0 BUILD Admins.
                        </p>
                      </div>
                    </div>
                    {projects.length === 0 ? (
                      <div className="p-10 text-center text-sm text-slate-500">
                        No projects are currently assigned to you. New assignments from Admins will
                        appear here automatically.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {projects.map((p) => (
                          <div
                            key={p.id}
                            className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50"
                          >
                            <div className="space-y-1">
                              <p className="font-mono text-xs text-slate-500">
                                {p.project_code} · Deadline: {p.timeline}
                              </p>
                              <h3 className="font-display text-base font-bold text-slate-950">
                                {p.name}
                              </h3>
                              <p className="text-xs text-slate-600">{p.project_type}</p>
                            </div>
                            <div className="flex items-center gap-4">
                              <ProjectStatusLabel status={p.status} />
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProjectId(p.id);
                                  setSection('project-details');
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-violet-700 rounded-lg"
                              >
                                <span>Open Build</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {section === 'projects' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {projects.length === 0 ? (
                    <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
                      No projects assigned yet.
                    </div>
                  ) : (
                    projects.map((p) => (
                      <article
                        key={p.id}
                        className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs text-slate-500 font-mono">
                            <span>{p.project_code}</span>
                            <span>Updated {formatIsoDate(p.updated_at)}</span>
                          </div>
                          <h3 className="font-display text-xl font-bold text-slate-950">
                            {p.name}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {p.project_type} · Target: {p.timeline}
                          </p>
                          <p className="text-sm text-slate-600 line-clamp-2">
                            {p.requirements?.detailed_requirements || 'No requirement brief.'}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                          <ProjectStatusLabel status={p.status} />
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProjectId(p.id);
                              setSection('project-details');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-violet-700 rounded-lg"
                          >
                            <span>Update Progress</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {section === 'project-details' && selectedProject && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSubmitProgress}
                    className="rounded-2xl bg-[#050814] text-white border border-blue-500/30 p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div>
                        <h3 className="font-display text-base font-bold">
                          Developer Build Progress &amp; Permitted Status Update
                        </h3>
                        <p className="text-xs text-slate-400">
                          Developers may update approved active builds across Development, Testing,
                          and Completed.
                        </p>
                      </div>
                      <span className="font-mono text-xs text-blue-300">
                        Current: {formatDbProjectStatus(selectedProject.status)}
                      </span>
                    </div>

                    {progressError && (
                      <div className="rounded-lg bg-red-500/20 border border-red-400/40 p-3 text-xs text-red-100">
                        {progressError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Permitted Build Stage
                        </label>
                        <select
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value as DbProjectStatus)}
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white"
                        >
                          {DEVELOPER_PERMITTED_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {formatDbProjectStatus(st)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Progress Note / Milestone Summary
                        </label>
                        <input
                          type="text"
                          value={progressNote}
                          onChange={(e) => setProgressNote(e.target.value)}
                          placeholder="e.g., Completed authentication flow and staging build..."
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={postToMessages}
                          onChange={(e) => setPostToMessages(e.target.checked)}
                          className="rounded border-white/30"
                        />
                        <span>Also post progress note to project message thread</span>
                      </label>

                      <button
                        type="submit"
                        disabled={updatingProgress}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 disabled:opacity-60"
                      >
                        {updatingProgress && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Submit Progress Update</span>
                      </button>
                    </div>
                  </form>

                  <ProjectDetailsView
                    project={selectedProject}
                    messages={messages}
                    currentUserId={user?.id ?? ''}
                    onBack={() => setSection('projects')}
                    onSendMessage={handleSendMessage}
                    onFileUploaded={loadWorkspace}
                  />
                </div>
              )}

              {section === 'messages' && (
                <MessagesView
                  projects={projects}
                  messages={messages}
                  currentUserId={user?.id ?? ''}
                  onSendMessage={handleSendMessage}
                />
              )}

              {section === 'notifications' && (
                <NotificationsView
                  notifications={notifications}
                  migration004Applied={migration004Applied}
                  onMarkRead={async (id) => {
                    await markNotificationRead(id);
                    setNotifications((prev) =>
                      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
                    );
                  }}
                  onMarkAllRead={async () => {
                    await markAllNotificationsRead();
                    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                  }}
                />
              )}

              {section === 'profile' && profile && (
                <ProfileView
                  profile={profile}
                  onSaveProfile={async (updates) => {
                    if (!user) return;
                    await updateProfileSettings(user.id, updates);
                    await refreshProfile();
                    showToast('Developer profile updated.');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#050814] border border-blue-500/40 px-4 py-3 text-xs text-white shadow-xl flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
