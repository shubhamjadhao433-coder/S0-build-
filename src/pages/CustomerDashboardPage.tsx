import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CreditCard,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/common/BrandMark';
import { AdminDashboardWorkspace } from '../components/dashboard/AdminDashboardWorkspace';
import { DeveloperDashboardWorkspace } from '../components/dashboard/DeveloperDashboardWorkspace';
import { MessagesView } from '../components/dashboard/MessagesView';
import { MyProjectsView } from '../components/dashboard/MyProjectsView';
import { NewProjectWizard } from '../components/dashboard/NewProjectWizard';
import { NotificationsView } from '../components/dashboard/NotificationsView';
import { OverviewSection } from '../components/dashboard/OverviewSection';
import { PaymentsView } from '../components/dashboard/PaymentsView';
import { ProfileView } from '../components/dashboard/ProfileView';
import { ProjectDetailsView } from '../components/dashboard/ProjectDetailsView';
import { QuotationsView } from '../components/dashboard/QuotationsView';
import { SupportView } from '../components/dashboard/SupportView';
import { useAuth } from '../context/AuthContext';
import {
  AuthExpiredError,
  createSupportTicket,
  fetchCustomerDashboardData,
  markAllNotificationsRead,
  markNotificationRead,
  respondToQuotation,
  sendProjectMessage,
  submitProjectRequest,
  updateProfileSettings,
} from '../services/supabaseDataService';
import {
  AppRoute,
  CustomerDashboardSection,
  DbQuotationStatus,
  DbTicketPriority,
  NewProjectInput,
  NotificationRecord,
  PaymentRecord,
  ProjectMessageRecord,
  ProjectRecord,
  QuotationRecord,
  SupportTicketRecord,
} from '../types/platform';

interface CustomerDashboardPageProps {
  onNavigateRoute: (route: AppRoute) => void;
}

const SIDEBAR_ITEMS: {
  id: Exclude<CustomerDashboardSection, 'project-details'>;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'new-project', label: 'New Project', icon: PlusCircle },
  { id: 'quotations', label: 'Quotations', icon: FileSpreadsheet },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'support', label: 'Support', icon: LifeBuoy },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

const SECTION_TITLES: Record<CustomerDashboardSection, string> = {
  overview: 'Overview',
  projects: 'My Projects',
  'new-project': 'New Project Request',
  'project-details': 'Project Details',
  quotations: 'Quotations',
  payments: 'Payments',
  messages: 'Messages',
  support: 'Support',
  notifications: 'Notifications',
  profile: 'Profile',
};

export function CustomerDashboardPage({ onNavigateRoute }: CustomerDashboardPageProps) {
  const { user, profile, authLoading, signOut, refreshProfile, handleSessionExpiry } = useAuth();

  if (authLoading || (user && !profile)) {
    return (
      <div className="min-h-screen bg-[#050814] text-slate-200 flex flex-col items-center justify-center gap-4 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
        <p className="text-sm text-slate-300">Verifying your account role from PostgreSQL...</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/15 text-white"
          >
            Reload Profile
          </button>
          <button
            type="button"
            onClick={() => void signOut().then(() => onNavigateRoute('login'))}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 text-slate-300 hover:text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (profile?.is_active === false) {
    return (
      <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#0A1026] border border-red-500/30 p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="font-display text-xl font-bold text-white">Account Deactivated</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Your S0 BUILD account has been temporarily deactivated by an administrator. Contact
            support if you believe this is an error.
          </p>
          <button
            type="button"
            onClick={() => void signOut().then(() => onNavigateRoute('login'))}
            className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-white text-slate-950 hover:bg-slate-200"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (profile?.role === 'ADMIN') {
    return <AdminDashboardWorkspace onNavigateRoute={onNavigateRoute} />;
  }

  if (profile?.role === 'DEVELOPER') {
    return <DeveloperDashboardWorkspace onNavigateRoute={onNavigateRoute} />;
  }

  return <CustomerPortalWorkspace onNavigateRoute={onNavigateRoute} />;
}

function CustomerPortalWorkspace({ onNavigateRoute }: CustomerDashboardPageProps) {
  const { user, profile, signOut, refreshProfile, handleSessionExpiry } = useAuth();

  const [activeSection, setActiveSection] = useState<CustomerDashboardSection>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [messages, setMessages] = useState<ProjectMessageRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [migration004Applied, setMigration004Applied] = useState(true);

  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  const unreadNotificationsCount = notifications.filter((n) => !n.is_read).length;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const handleAuthOrThrow = useCallback(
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

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setLoadError(null);
    try {
      const payload = await fetchCustomerDashboardData();
      setProjects(payload.projects);
      setQuotations(payload.quotations);
      setMessages(payload.messages);
      setTickets(payload.tickets);
      setPayments(payload.payments);
      setNotifications(payload.notifications);
      setMigration004Applied(payload.migration004Applied);
      setSelectedProjectId((prev) =>
        prev && payload.projects.some((p) => p.id === prev)
          ? prev
          : (payload.projects[0]?.id ?? '')
      );
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (!expired) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch records from PostgreSQL. Please try again.'
        );
      }
    } finally {
      setLoadingData(false);
    }
  }, [user, handleAuthOrThrow]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleOpenProjectDetails = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveSection('project-details');
    setMobileSidebarOpen(false);
  };

  const handleSubmitProject = async (input: NewProjectInput) => {
    if (!user) {
      throw new Error('Authentication required to submit a project.');
    }
    try {
      const { project, fileUploadWarnings } = await submitProjectRequest(user.id, input);
      await loadDashboard();
      setSelectedProjectId(project.id);
      setActiveSection('projects');
      if (fileUploadWarnings.length > 0) {
        showToast(
          `Project "${project.name}" saved, with ${fileUploadWarnings.length} file upload warning(s).`
        );
      } else {
        showToast(`Project "${project.name}" (${project.project_code}) saved to PostgreSQL.`);
      }
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (expired) return;
      throw err;
    }
  };

  const handleRespondQuotation = async (
    quotationId: string,
    decision: Extract<DbQuotationStatus, 'APPROVED' | 'REJECTED'>,
    rejectionReason?: string
  ) => {
    try {
      const updated = await respondToQuotation(quotationId, decision, rejectionReason);
      await loadDashboard();
      showToast(
        `Quotation ${updated.quotation_code} ${decision === 'APPROVED' ? 'approved' : 'rejected'}.`
      );
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (expired) return;
      throw err;
    }
  };

  const handleSendMessage = async (projectId: string, body: string) => {
    if (!user) throw new Error('Authentication required.');
    try {
      const created = await sendProjectMessage(projectId, user.id, body);
      setMessages((prev) => [...prev, created]);
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (expired) return;
      throw err;
    }
  };

  const handleCreateTicket = async (input: {
    subject: string;
    projectId: string | null;
    priority: DbTicketPriority;
    description: string;
  }) => {
    if (!user) throw new Error('Authentication required.');
    try {
      const created = await createSupportTicket(user.id, input);
      const linkedName = input.projectId
        ? projects.find((p) => p.id === input.projectId)?.name || 'Linked Project'
        : 'General Account Inquiry';
      setTickets((prev) => [{ ...created, project_name: linkedName }, ...prev]);
      showToast(`Support ticket ${created.ticket_code} created.`);
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (expired) return;
      throw err;
    }
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    try {
      await markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (!expired) {
        showToast(err instanceof Error ? err.message : 'Unable to mark notification read.');
      }
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (!expired) {
        showToast(err instanceof Error ? err.message : 'Unable to mark notifications read.');
      }
    }
  };

  const handleSaveProfile = async (updates: {
    full_name: string;
    mobile_number: string;
    business_name: string | null;
    city: string | null;
    email_notifications: boolean;
    milestone_updates: boolean;
  }) => {
    if (!user) throw new Error('Authentication required.');
    try {
      await updateProfileSettings(user.id, updates);
      await refreshProfile();
      showToast('Account profile saved to PostgreSQL.');
    } catch (err) {
      const expired = await handleAuthOrThrow(err);
      if (expired) return;
      throw err;
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      onNavigateRoute('login');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sign out right now.');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSelectNav = (id: CustomerDashboardSection) => {
    setActiveSection(id);
    setMobileSidebarOpen(false);
  };

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '') ||
    'S0 BUILD Customer';
  const displayEmail = profile?.email || user?.email || '';

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#050814] text-slate-200 border-r border-white/10">
      <div className="p-5 space-y-6">
        <div className="space-y-1.5 pb-4 border-b border-white/10">
          <BrandMark onClick={() => onNavigateRoute('home')} tone="dark" />
          <p className="text-[11px] font-medium text-violet-300">Customer Portal</p>
        </div>

        <nav className="space-y-1" aria-label="Dashboard Navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeSection === item.id ||
              (item.id === 'projects' && activeSection === 'project-details');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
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
                {item.id === 'notifications' && unreadNotificationsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-600 text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-5 border-t border-white/10 space-y-3">
        <div className="text-xs space-y-0.5">
          <p className="font-semibold text-white truncate">{displayName}</p>
          <p className="text-slate-400 truncate">{displayEmail}</p>
          <p className="font-mono text-[10px] text-violet-300 pt-0.5">CUSTOMER</p>
        </div>

        <button
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] border border-white/10 transition-colors disabled:opacity-60"
        >
          {loggingOut ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <LogOut className="w-4 h-4 shrink-0" />
          )}
          <span>{loggingOut ? 'Signing Out...' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open dashboard navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                S0 BUILD / Customer Portal /{' '}
                <span className="font-semibold text-slate-900">
                  {SECTION_TITLES[activeSection]}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={loadingData}
              onClick={() => void loadDashboard()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-50"
              title="Refresh database records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('home')}
              className="hidden md:inline-flex px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Public Website
            </button>
            {activeSection !== 'new-project' && (
              <button
                type="button"
                onClick={() => setActiveSection('new-project')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Project</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {activeSection === 'overview' && (
            <OverviewSection
              projects={projects}
              quotations={quotations}
              loading={loadingData}
              error={loadError}
              onRetry={() => void loadDashboard()}
              onNavigateSection={(sec) => setActiveSection(sec)}
              onSelectProject={handleOpenProjectDetails}
            />
          )}

          {activeSection === 'projects' && (
            <MyProjectsView
              projects={projects}
              loading={loadingData}
              error={loadError}
              onRetry={() => void loadDashboard()}
              onViewDetails={handleOpenProjectDetails}
              onNewProject={() => setActiveSection('new-project')}
            />
          )}

          {activeSection === 'new-project' && (
            <NewProjectWizard
              onSubmitProject={handleSubmitProject}
              onCancel={() => setActiveSection('projects')}
            />
          )}

          {activeSection === 'project-details' &&
            (selectedProject ? (
              <ProjectDetailsView
                project={selectedProject}
                messages={messages}
                currentUserId={user?.id ?? ''}
                onBack={() => setActiveSection('projects')}
                onSendMessage={handleSendMessage}
                onFileUploaded={loadDashboard}
              />
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
                <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-600">
                  Select a project from My Projects to inspect its requirements and timeline.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('projects')}
                  className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-slate-900"
                >
                  Back to My Projects
                </button>
              </div>
            ))}

          {activeSection === 'quotations' && (
            <QuotationsView
              quotations={quotations}
              loading={loadingData}
              error={loadError}
              onRetry={() => void loadDashboard()}
              onRespondQuotation={handleRespondQuotation}
              onOpenProject={handleOpenProjectDetails}
            />
          )}

          {activeSection === 'payments' && (
            <PaymentsView quotations={quotations} payments={payments} />
          )}

          {activeSection === 'messages' && (
            <MessagesView
              projects={projects}
              messages={messages}
              currentUserId={user?.id ?? ''}
              onSendMessage={handleSendMessage}
            />
          )}

          {activeSection === 'support' && (
            <SupportView
              projects={projects}
              tickets={tickets}
              onCreateTicket={handleCreateTicket}
            />
          )}

          {activeSection === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              migration004Applied={migration004Applied}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
            />
          )}

          {activeSection === 'profile' &&
            (profile ? (
              <ProfileView profile={profile} onSaveProfile={handleSaveProfile} />
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Profile record is loading or has not been created yet.
                </p>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-slate-900"
                >
                  Reload Profile
                </button>
              </div>
            ))}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#050814] border border-violet-500/40 px-4 py-3 text-xs text-white shadow-xl flex items-center justify-between gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
