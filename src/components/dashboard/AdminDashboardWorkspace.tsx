import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { useAuth } from '../../context/AuthContext';
import {
  ADMIN_ALLOWED_TRANSITIONS,
  ALL_DB_PROJECT_STATUSES,
  formatDbProjectStatus,
  formatInrCurrency,
  formatIsoDate,
  formatTimestampLabel,
} from '../../lib/validation';
import {
  AuthExpiredError,
  createAdminQuotation,
  fetchAdminOverview,
  fetchTicketMessages,
  markAllNotificationsRead,
  markNotificationRead,
  recordAdminPayment,
  sendProjectMessage,
  sendTicketMessage,
  updateProfileSettings,
  updateProjectAsAdmin,
  updateSupportTicketAsAdmin,
  updateUserActiveStatus,
  updateUserRoleAsAdmin,
} from '../../services/supabaseDataService';
import {
  AdminDashboardSection,
  AppRoute,
  DbProjectStatus,
  DbTicketStatus,
  DbUserRole,
  NotificationRecord,
  PaymentRecord,
  PaymentStatus,
  ProfileRecord,
  ProjectActivityRecord,
  ProjectMessageRecord,
  ProjectRecord,
  QuotationRecord,
  SupportTicketMessageRecord,
  SupportTicketRecord,
} from '../../types/platform';
import { NotificationsView } from './NotificationsView';
import { ProfileView } from './ProfileView';
import { ProjectDetailsView } from './ProjectDetailsView';
import { ProjectStatusLabel, QuotationStatusLabel } from './StatusIndicator';

interface AdminDashboardWorkspaceProps {
  onNavigateRoute: (route: AppRoute) => void;
}

const ADMIN_NAV: {
  id: Exclude<AdminDashboardSection, 'project-details'>;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'All Projects', icon: FolderKanban },
  { id: 'quotations', label: 'Quotations', icon: FileSpreadsheet },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'developers', label: 'Developers', icon: Wrench },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'support', label: 'Support Tickets', icon: LifeBuoy },
  { id: 'activity', label: 'Activity Logs', icon: Activity },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

export function AdminDashboardWorkspace({ onNavigateRoute }: AdminDashboardWorkspaceProps) {
  const { user, profile, signOut, refreshProfile, handleSessionExpiry } = useAuth();

  const [section, setSection] = useState<AdminDashboardSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [activity, setActivity] = useState<ProjectActivityRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [migration004Applied, setMigration004Applied] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Project Management state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | DbProjectStatus>('All');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projectMessages, setProjectMessages] = useState<ProjectMessageRecord[]>([]);

  // Project Review controls
  const [nextStatus, setNextStatus] = useState<DbProjectStatus>('REQUEST_SUBMITTED');
  const [assignedDevId, setAssignedDevId] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [customerUpdateMsg, setCustomerUpdateMsg] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [projectActionErr, setProjectActionErr] = useState<string | null>(null);

  // Quotation form state
  const [quoteProjectId, setQuoteProjectId] = useState('');
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteDelivery, setQuoteDelivery] = useState('');
  const [quoteScope, setQuoteScope] = useState('');
  const [quoteDeliverables, setQuoteDeliverables] = useState('');
  const [quoteTerms, setQuoteTerms] = useState('50% advance, 50% upon UAT completion');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [creatingQuote, setCreatingQuote] = useState(false);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);

  // Customers search & toggle
  const [customerSearch, setCustomerSearch] = useState('');
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  // Payments form
  const [payProjectId, setPayProjectId] = useState('');
  const [payQuoteId, setPayQuoteId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Bank Transfer / NEFT');
  const [payRef, setPayRef] = useState('');
  const [payStatus, setPayStatus] = useState<PaymentStatus>('PAID');
  const [payNotes, setPayNotes] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);
  const [payErr, setPayErr] = useState<string | null>(null);

  // Support replies
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [ticketThread, setTicketThread] = useState<SupportTicketMessageRecord[]>([]);
  const [ticketReply, setTicketReply] = useState('');
  const [savingTicket, setSavingTicket] = useState(false);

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

  const loadOverview = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminOverview();
      setProfiles(data.profiles);
      setProjects(data.projects);
      setQuotations(data.quotations);
      setTickets(data.tickets);
      setActivity(data.activity);
      setPayments(data.payments);
      setNotifications(data.notifications);
      setMigration004Applied(data.migration004Applied);

      if (data.projects.length > 0) {
        setSelectedProjectId((prev) =>
          prev && data.projects.some((p) => p.id === prev) ? prev : data.projects[0].id
        );
        setQuoteProjectId((prev) =>
          prev && data.projects.some((p) => p.id === prev) ? prev : data.projects[0].id
        );
        setPayProjectId((prev) =>
          prev && data.projects.some((p) => p.id === prev) ? prev : data.projects[0].id
        );
      }
    } catch (err) {
      const expired = await handleAuthErr(err);
      if (!expired) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load admin workspace.');
      }
    } finally {
      setLoading(false);
    }
  }, [user, handleAuthErr]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  useEffect(() => {
    if (selectedProject) {
      setNextStatus(selectedProject.status);
      setAssignedDevId(selectedProject.assigned_developer_id || '');
      setInternalNotes(selectedProject.internal_notes || '');
      setProjectActionErr(null);
    }
  }, [selectedProject]);

  const customers = profiles.filter((p) => p.role === 'CUSTOMER');
  const developers = profiles.filter((p) => p.role === 'DEVELOPER');
  const unreadNotifications = notifications.filter((n) => !n.is_read).length;

  const openProjectDetails = (projId: string) => {
    setSelectedProjectId(projId);
    setSection('project-details');
    setMobileOpen(false);
  };

  const handleSaveProjectReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedProject) return;
    setProjectActionErr(null);
    setSavingProject(true);
    try {
      await updateProjectAsAdmin(selectedProject.id, {
        status: nextStatus,
        assignedDeveloperId: assignedDevId || null,
        assignedManagerId: user?.id ?? null,
        internalNotes: internalNotes.trim() || null,
        customerUpdateMessage: customerUpdateMsg.trim() || undefined,
      });
      setCustomerUpdateMsg('');
      await loadOverview();
      showToast(`Project ${selectedProject.project_code} updated.`);
    } catch (err) {
      const expired = await handleAuthErr(err);
      if (!expired) {
        setProjectActionErr(err instanceof Error ? err.message : 'Failed to update project.');
      }
    } finally {
      setSavingProject(false);
    }
  };

  const handleCreateQuotation = async (event: FormEvent) => {
    event.preventDefault();
    setQuoteErr(null);
    const amount = Number(quotePrice);
    if (!quoteProjectId || !Number.isFinite(amount) || amount <= 0) {
      setQuoteErr('Select a project and enter a positive INR price.');
      return;
    }
    if (quoteDelivery.trim().length < 2 || quoteScope.trim().length < 5) {
      setQuoteErr('Provide estimated timeline and project scope.');
      return;
    }

    const deliverablesList = quoteDeliverables
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setCreatingQuote(true);
    try {
      const created = await createAdminQuotation({
        projectId: quoteProjectId,
        proposedPriceInr: amount,
        estimatedDelivery: quoteDelivery.trim(),
        scopeSummary: quoteScope.trim(),
        deliverables: deliverablesList,
        paymentTerms: quoteTerms.trim() || undefined,
        notes: quoteNotes.trim() || undefined,
      });
      setQuotePrice('');
      setQuoteDelivery('');
      setQuoteScope('');
      setQuoteDeliverables('');
      setQuoteNotes('');
      await loadOverview();
      showToast(`Quotation ${created.quotation_code} sent to customer.`);
    } catch (err) {
      const expired = await handleAuthErr(err);
      if (!expired) {
        setQuoteErr(err instanceof Error ? err.message : 'Unable to create quotation.');
      }
    } finally {
      setCreatingQuote(false);
    }
  };

  const handleToggleUserStatus = async (target: ProfileRecord) => {
    setTogglingUserId(target.id);
    try {
      const nextActive = target.is_active === false ? true : false;
      await updateUserActiveStatus(target.id, nextActive);
      await loadOverview();
      showToast(
        `${target.full_name} marked ${nextActive ? 'Active' : 'Deactivated'}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleChangeUserRole = async (target: ProfileRecord, nextRole: DbUserRole) => {
    if (nextRole === target.role) return;
    setTogglingUserId(target.id);
    try {
      await updateUserRoleAsAdmin(target.id, nextRole);
      await loadOverview();
      showToast(`${target.full_name} role updated to ${nextRole}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleRecordPayment = async (event: FormEvent) => {
    event.preventDefault();
    setPayErr(null);
    const amount = Number(payAmount);
    if (!payProjectId || !Number.isFinite(amount) || amount <= 0) {
      setPayErr('Select a project and enter a positive payment amount.');
      return;
    }

    setRecordingPay(true);
    try {
      const created = await recordAdminPayment({
        projectId: payProjectId,
        quotationId: payQuoteId || null,
        amountInr: amount,
        paymentMethod: payMethod,
        paymentReference: payRef.trim() || undefined,
        paymentStatus: payStatus,
        notes: payNotes.trim() || undefined,
      });
      setPayAmount('');
      setPayRef('');
      setPayNotes('');
      await loadOverview();
      showToast(`Payment ${created.payment_code} recorded.`);
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setRecordingPay(false);
    }
  };

  const handleOpenTicket = async (ticket: SupportTicketRecord) => {
    if (activeTicketId === ticket.id) {
      setActiveTicketId(null);
      return;
    }
    setActiveTicketId(ticket.id);
    setTicketThread(ticket.messages ?? []);
    try {
      const res = await fetchTicketMessages(ticket.id);
      setTicketThread(res.messages);
    } catch {
      // keep cached
    }
  };

  const handleTicketAction = async (
    ticketId: string,
    status: DbTicketStatus,
    replyBody?: string
  ) => {
    setSavingTicket(true);
    try {
      const res = await updateSupportTicketAsAdmin(ticketId, { status, replyBody });
      setTicketReply('');
      await loadOverview();
      if (activeTicketId === ticketId) {
        const refreshed = await fetchTicketMessages(ticketId).catch(() => null);
        if (refreshed) setTicketThread(refreshed.messages);
      }
      showToast(res.replyWarning || `Ticket updated (${status}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update ticket.');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleSendProjectMsg = async (projectId: string, body: string) => {
    if (!user) return;
    const msg = await sendProjectMessage(projectId, user.id, body);
    setProjectMessages((prev) => [...prev, msg]);
    showToast('Message sent.');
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

  const filteredProjects = projects.filter((p) => {
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.project_code.toLowerCase().includes(q) ||
      (p.customer_name || '').toLowerCase().includes(q) ||
      (p.customer_email || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const filteredCustomers = customers.filter((c) => {
    const q = customerSearch.trim().toLowerCase();
    return (
      !q ||
      c.full_name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.business_name || '').toLowerCase().includes(q)
    );
  });

  const kpis = [
    { label: 'Total Customers', value: customers.length },
    { label: 'Total Projects', value: projects.length },
    {
      label: 'New Requests',
      value: projects.filter((p) => p.status === 'REQUEST_SUBMITTED').length,
    },
    {
      label: 'Under Review',
      value: projects.filter(
        (p) => p.status === 'UNDER_REVIEW' || p.status === 'REQUIREMENT_DISCUSSION'
      ).length,
    },
    {
      label: 'Quotations Sent',
      value: projects.filter((p) => p.status === 'QUOTATION_SENT').length,
    },
    {
      label: 'Active Development',
      value: projects.filter(
        (p) => p.status === 'APPROVED' || p.status === 'DEVELOPMENT' || p.status === 'TESTING'
      ).length,
    },
    {
      label: 'Completed',
      value: projects.filter((p) => p.status === 'COMPLETED').length,
    },
    {
      label: 'Rejected',
      value: projects.filter((p) => p.status === 'REJECTED').length,
    },
    {
      label: 'Support Tickets',
      value: tickets.length,
    },
  ];

  const renderSidebar = () => (
    <div className="h-full flex flex-col justify-between bg-[#050814] text-slate-200 border-r border-white/10">
      <div className="p-5 space-y-5 overflow-y-auto">
        <div className="space-y-1.5 pb-4 border-b border-white/10">
          <BrandMark onClick={() => onNavigateRoute('home')} tone="dark" />
          <p className="text-[11px] font-medium text-violet-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Operations Console</span>
          </p>
        </div>

        <nav className="space-y-1" aria-label="Admin Navigation">
          {ADMIN_NAV.map((item) => {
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
          <p className="font-semibold text-white truncate">{profile?.full_name || 'Admin'}</p>
          <p className="text-slate-400 truncate">{profile?.email || user?.email}</p>
          <p className="font-mono text-[10px] text-violet-300 pt-0.5">ADMIN</p>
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
              aria-label="Open admin navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs text-slate-500 truncate">
              S0 BUILD / Admin Operations /{' '}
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
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {!migration004Applied && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p>
                Migration <code className="font-mono font-semibold">004_admin_developer_workflow.sql</code>{' '}
                is pending in Supabase SQL Editor. Core project management, assignments, and
                quotations are live now; notifications, payment records, account activation toggles,
                and support reply threads activate as soon as 004 is executed.
              </p>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white border border-slate-200" />
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-white border border-red-200 p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
              <p className="text-sm text-slate-700">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
                    {kpis.map((card) => (
                      <div
                        key={card.label}
                        className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5"
                      >
                        <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                        <p className="font-display text-2xl font-bold text-slate-950 tabular-nums">
                          {card.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                    <div className="xl:col-span-8 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-slate-950">
                          Latest Customer Project Requests
                        </h2>
                        <button
                          type="button"
                          onClick={() => setSection('projects')}
                          className="text-xs font-semibold text-violet-700 hover:underline"
                        >
                          Manage All
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                              <th className="py-3 px-5">Project</th>
                              <th className="py-3 px-4">Customer</th>
                              <th className="py-3 px-4">Developer</th>
                              <th className="py-3 px-4">Stage</th>
                              <th className="py-3 px-5 text-right">Review</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {projects.slice(0, 6).map((p) => (
                              <tr key={p.id} className="hover:bg-slate-50">
                                <td className="py-3 px-5">
                                  <p className="font-semibold text-slate-950">{p.name}</p>
                                  <p className="font-mono text-xs text-slate-500">{p.project_code}</p>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-700">
                                  {p.customer_name || p.customer_email || 'Customer'}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">
                                  {p.assigned_developer_name || 'Unassigned'}
                                </td>
                                <td className="py-3 px-4">
                                  <ProjectStatusLabel status={p.status} />
                                </td>
                                <td className="py-3 px-5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => openProjectDetails(p.id)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline"
                                  >
                                    <span>Open</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-slate-950">
                          Recent Activity Logs
                        </h2>
                        <button
                          type="button"
                          onClick={() => setSection('activity')}
                          className="text-xs font-semibold text-violet-700 hover:underline"
                        >
                          View All
                        </button>
                      </div>
                      <ul className="divide-y divide-slate-100 space-y-3 text-xs">
                        {activity.slice(0, 6).map((act) => (
                          <li key={act.id} className="pt-3 first:pt-0 space-y-1">
                            <p className="font-semibold text-slate-900">
                              {act.project_code || act.project_name}
                            </p>
                            <p className="text-slate-600">{act.description}</p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {formatTimestampLabel(act.created_at)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {section === 'projects' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by project, code, or customer..."
                        className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-300"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'All' | DbProjectStatus)}
                      className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="All">All Statuses</option>
                      {ALL_DB_PROJECT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {formatDbProjectStatus(s)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                            <th className="py-3 px-6">Project</th>
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4">Budget &amp; Timeline</th>
                            <th className="py-3 px-4">Developer</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-6 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredProjects.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-6">
                                <p className="font-semibold text-slate-950">{p.name}</p>
                                <p className="font-mono text-xs text-slate-500">
                                  {p.project_code} · {p.project_type}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs">
                                <p className="font-semibold text-slate-800">{p.customer_name}</p>
                                <p className="text-slate-500">{p.customer_email}</p>
                              </td>
                              <td className="py-3.5 px-4 text-xs">
                                <p className="font-mono text-slate-900">{p.budget_range}</p>
                                <p className="text-slate-500">{p.timeline}</p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-slate-700">
                                {p.assigned_developer_name || 'Unassigned'}
                              </td>
                              <td className="py-3.5 px-4">
                                <ProjectStatusLabel status={p.status} />
                              </td>
                              <td className="py-3.5 px-6 text-right">
                                <button
                                  type="button"
                                  onClick={() => openProjectDetails(p.id)}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-violet-700 rounded-lg"
                                >
                                  Manage
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {section === 'project-details' && selectedProject && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveProjectReview}
                    className="rounded-2xl bg-[#050814] text-white border border-violet-500/30 p-6 space-y-5"
                  >
                    <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
                      <ShieldCheck className="w-5 h-5 text-violet-400" />
                      <div>
                        <h3 className="font-display text-base font-bold">
                          Admin Review, Developer Assignment &amp; Workflow Controls
                        </h3>
                        <p className="text-xs text-slate-400">
                          Validates allowed transitions, updates PostgreSQL, logs audit trail, and
                          notifies participants.
                        </p>
                      </div>
                    </div>

                    {projectActionErr && (
                      <div className="rounded-lg bg-red-500/20 border border-red-400/40 p-3 text-xs text-red-100">
                        {projectActionErr}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Workflow Stage (Valid Transitions)
                        </label>
                        <select
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value as DbProjectStatus)}
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white"
                        >
                          {ADMIN_ALLOWED_TRANSITIONS[selectedProject.status].map((st) => (
                            <option key={st} value={st}>
                              {formatDbProjectStatus(st)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Assign Developer
                        </label>
                        <select
                          value={assignedDevId}
                          onChange={(e) => setAssignedDevId(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white"
                        >
                          <option value="">Unassigned</option>
                          {developers.map((dev) => (
                            <option key={dev.id} value={dev.id}>
                              {dev.full_name} ({dev.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Internal Admin Notes (Not Shown to Customer)
                        </label>
                        <textarea
                          rows={2}
                          value={internalNotes}
                          onChange={(e) => setInternalNotes(e.target.value)}
                          placeholder="Internal risk assessment, margin notes..."
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white resize-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          Customer-Visible Update Message (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={customerUpdateMsg}
                          onChange={(e) => setCustomerUpdateMsg(e.target.value)}
                          placeholder="Post an official update into the customer project thread..."
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#0A1026] border border-white/20 text-white resize-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteProjectId(selectedProject.id);
                          setSection('quotations');
                        }}
                        className="text-xs font-semibold text-violet-300 hover:text-white underline"
                      >
                        Issue Quotation for this Project →
                      </button>

                      <button
                        type="submit"
                        disabled={savingProject}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-60"
                      >
                        {savingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Save Review &amp; Assignment</span>
                      </button>
                    </div>
                  </form>

                  <ProjectDetailsView
                    project={selectedProject}
                    messages={projectMessages}
                    currentUserId={user?.id ?? ''}
                    onBack={() => setSection('projects')}
                    onSendMessage={handleSendProjectMsg}
                    onFileUploaded={loadOverview}
                  />
                </div>
              )}

              {section === 'quotations' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleCreateQuotation}
                    className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4 self-start"
                  >
                    <h2 className="font-display text-lg font-bold text-slate-950">
                      Issue New Quotation
                    </h2>
                    <p className="text-xs text-slate-500">
                      Creates a new versioned quotation without overwriting accepted history.
                    </p>

                    {quoteErr && (
                      <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                        {quoteErr}
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Project</label>
                      <select
                        value={quoteProjectId}
                        onChange={(e) => setQuoteProjectId(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.project_code} — {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Price (INR)
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={quotePrice}
                          onChange={(e) => setQuotePrice(e.target.value)}
                          placeholder="45000"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Est. Timeline
                        </label>
                        <input
                          type="text"
                          required
                          value={quoteDelivery}
                          onChange={(e) => setQuoteDelivery(e.target.value)}
                          placeholder="4 Weeks"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Project Scope
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={quoteScope}
                        onChange={(e) => setQuoteScope(e.target.value)}
                        placeholder="End-to-end architecture, dashboard UI, database RLS, QA..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 resize-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Deliverables (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={quoteDeliverables}
                        onChange={(e) => setQuoteDeliverables(e.target.value)}
                        placeholder={'Responsive Web App\nAdmin Panel\nDeployment & Source Handover'}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 resize-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Payment Terms
                      </label>
                      <input
                        type="text"
                        value={quoteTerms}
                        onChange={(e) => setQuoteTerms(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Quotation Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={quoteNotes}
                        onChange={(e) => setQuoteNotes(e.target.value)}
                        placeholder="Valid for 14 days"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={creatingQuote}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600"
                    >
                      {creatingQuote ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Send Quotation to Customer</span>
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-4">
                    {quotations.length === 0 ? (
                      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                        No quotations issued yet.
                      </div>
                    ) : (
                      quotations.map((q) => (
                        <div
                          key={q.id}
                          className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-mono text-xs text-slate-500">
                                {q.quotation_code} {q.version ? `· v${q.version}` : ''} ·{' '}
                                {formatIsoDate(q.issued_at)}
                              </p>
                              <h3 className="font-display text-lg font-bold text-slate-950">
                                {q.project_name} ({q.customer_name})
                              </h3>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="font-mono text-base font-bold text-slate-950">
                                {formatInrCurrency(q.proposed_price_inr)}
                              </span>
                              <QuotationStatusLabel status={q.status} />
                            </div>
                          </div>
                          <p className="text-xs text-slate-600">{q.scope_summary}</p>
                          {q.payment_terms && (
                            <p className="text-xs text-slate-500">
                              <span className="font-semibold">Payment Terms:</span>{' '}
                              {q.payment_terms}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {section === 'customers' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search customers by name, email, or company..."
                        className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-300"
                      />
                    </div>
                    <span className="font-mono text-xs text-slate-500">
                      {filteredCustomers.length} Customers
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                            <th className="py-3 px-6">Customer</th>
                            <th className="py-3 px-4">Mobile &amp; City</th>
                            <th className="py-3 px-4">Projects</th>
                            <th className="py-3 px-4">Account Status</th>
                            <th className="py-3 px-6 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCustomers.map((c) => {
                            const projCount = projects.filter((p) => p.customer_id === c.id).length;
                            const active = c.is_active !== false;
                            return (
                              <tr key={c.id}>
                                <td className="py-3.5 px-6">
                                  <p className="font-semibold text-slate-950">{c.full_name}</p>
                                  <p className="text-xs text-slate-500">{c.email}</p>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-slate-600">
                                  <p>{c.mobile_number || '—'}</p>
                                  <p>{c.city || c.business_name || ''}</p>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs font-semibold">
                                  {projCount}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                      active
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-red-100 text-red-700'
                                    }`}
                                  >
                                    {active ? 'Active' : 'Deactivated'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-6 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    <select
                                      aria-label={`Role for ${c.full_name}`}
                                      disabled={togglingUserId === c.id || c.id === user?.id}
                                      value={c.role}
                                      onChange={(e) =>
                                        void handleChangeUserRole(c, e.target.value as DbUserRole)
                                      }
                                      className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white disabled:opacity-50"
                                    >
                                      <option value="CUSTOMER">CUSTOMER</option>
                                      <option value="DEVELOPER">DEVELOPER</option>
                                      <option value="ADMIN">ADMIN</option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={togglingUserId === c.id}
                                      onClick={() => void handleToggleUserStatus(c)}
                                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                                    >
                                      {active ? 'Deactivate' : 'Activate'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {section === 'developers' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-950">
                        Developer Team &amp; Workload
                      </h2>
                      <p className="text-xs text-slate-500">
                        Developers must be promoted via PostgreSQL or Supabase Dashboard; assign
                        projects directly from All Projects.
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500">
                      {developers.length} Developer{developers.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {developers.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                      No DEVELOPER profiles found yet. Promote a registered profile role to
                      DEVELOPER in PostgreSQL to assign builds.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {developers.map((dev) => {
                        const devProjects = projects.filter(
                          (p) => p.assigned_developer_id === dev.id
                        );
                        const activeLoad = devProjects.filter(
                          (p) => p.status !== 'COMPLETED' && p.status !== 'REJECTED'
                        ).length;
                        const active = dev.is_active !== false;
                        return (
                          <div
                            key={dev.id}
                            className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-display text-base font-bold text-slate-950">
                                  {dev.full_name}
                                </p>
                                <p className="text-xs text-slate-500">{dev.email}</p>
                              </div>
                              <button
                                type="button"
                                disabled={togglingUserId === dev.id}
                                onClick={() => void handleToggleUserStatus(dev)}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg border ${
                                  active
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-red-200 bg-red-50 text-red-700'
                                }`}
                              >
                                {active ? 'Active' : 'Inactive'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-xl p-3">
                              <div>
                                <p className="text-slate-500">Active Workload</p>
                                <p className="font-mono text-lg font-bold text-slate-950">
                                  {activeLoad}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-500">Total Assigned</p>
                                <p className="font-mono text-lg font-bold text-slate-950">
                                  {devProjects.length}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {section === 'payments' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleRecordPayment}
                    className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4 self-start"
                  >
                    <h2 className="font-display text-lg font-bold text-slate-950">
                      Record Offline Payment
                    </h2>
                    <p className="text-xs text-slate-500">
                      Log verified bank transfer, NEFT, or UPI receipts. Card numbers are never
                      collected or stored.
                    </p>
                    {payErr && (
                      <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                        {payErr}
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Project</label>
                      <select
                        value={payProjectId}
                        onChange={(e) => setPayProjectId(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.project_code} — {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Linked Quotation (Optional)
                      </label>
                      <select
                        value={payQuoteId}
                        onChange={(e) => setPayQuoteId(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="">None / Milestone Payment</option>
                        {quotations
                          .filter((q) => q.project_id === payProjectId)
                          .map((q) => (
                            <option key={q.id} value={q.id}>
                              {q.quotation_code} ({formatInrCurrency(q.proposed_price_inr)})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Amount (INR)
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder="22500"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">Status</label>
                        <select
                          value={payStatus}
                          onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="PAID">PAID</option>
                          <option value="PARTIAL">PARTIAL</option>
                          <option value="PENDING">PENDING</option>
                          <option value="REFUNDED">REFUNDED</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">Method</label>
                        <input
                          type="text"
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          UTR / Receipt Ref
                        </label>
                        <input
                          type="text"
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          placeholder="UTR123456"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Notes</label>
                      <input
                        type="text"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        placeholder="50% kickoff milestone"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={recordingPay}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600"
                    >
                      {recordingPay ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>Record Payment Entry</span>
                    </button>
                  </form>

                  <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-slate-950">
                        Payment Ledger
                      </h3>
                      <span className="font-mono text-xs text-slate-500">
                        {payments.length} Total
                      </span>
                    </div>
                    {payments.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        No payment records logged yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                              <th className="py-3 px-5">Code</th>
                              <th className="py-3 px-4">Project / Customer</th>
                              <th className="py-3 px-4">Amount</th>
                              <th className="py-3 px-5 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {payments.map((pay) => (
                              <tr key={pay.id}>
                                <td className="py-3.5 px-5 font-mono text-xs font-semibold">
                                  {pay.payment_code}
                                </td>
                                <td className="py-3.5 px-4 text-xs">
                                  <p className="font-semibold text-slate-900">{pay.project_name}</p>
                                  <p className="text-slate-500">{pay.customer_name}</p>
                                </td>
                                <td className="py-3.5 px-4 font-mono font-bold">
                                  {formatInrCurrency(pay.amount_inr)}
                                </td>
                                <td className="py-3.5 px-5 text-right text-xs font-semibold">
                                  {pay.payment_status}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {section === 'support' && (
                <div className="space-y-4">
                  {tickets.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                      No support tickets submitted yet.
                    </div>
                  ) : (
                    tickets.map((t) => {
                      const isExpanded = activeTicketId === t.id;
                      return (
                        <div
                          key={t.id}
                          className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-mono text-xs text-slate-500">
                                {t.ticket_code} · {t.customer_name} ({t.customer_email}) ·{' '}
                                {formatIsoDate(t.created_at)}
                              </p>
                              <h3 className="font-display text-base font-bold text-slate-950">
                                {t.subject}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                disabled={savingTicket}
                                value={t.status}
                                onChange={(e) =>
                                  void handleTicketAction(t.id, e.target.value as DbTicketStatus)
                                }
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white"
                              >
                                <option value="OPEN">OPEN</option>
                                <option value="IN_REVIEW">IN_REVIEW</option>
                                <option value="RESOLVED">RESOLVED</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleOpenTicket(t)}
                                className="px-3 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 rounded-lg"
                              >
                                {isExpanded ? 'Close' : 'Reply'}
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-slate-600">{t.description}</p>

                          {isExpanded && (
                            <div className="pt-3 border-t border-slate-200 space-y-3">
                              <div className="space-y-2 max-h-48 overflow-y-auto">
                                {ticketThread.map((msg) => (
                                  <div
                                    key={msg.id}
                                    className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs"
                                  >
                                    <div className="flex justify-between font-semibold">
                                      <span>
                                        {msg.sender_name} ({msg.sender_role})
                                      </span>
                                      <span className="font-mono text-slate-400">
                                        {formatTimestampLabel(msg.created_at)}
                                      </span>
                                    </div>
                                    <p className="text-slate-700 mt-1">{msg.body}</p>
                                  </div>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={ticketReply}
                                  onChange={(e) => setTicketReply(e.target.value)}
                                  placeholder="Write admin support reply..."
                                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300"
                                />
                                <button
                                  type="button"
                                  disabled={savingTicket || !ticketReply.trim()}
                                  onClick={() =>
                                    void handleTicketAction(t.id, t.status, ticketReply)
                                  }
                                  className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg disabled:opacity-50"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send Reply</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {section === 'activity' && (
                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-slate-950">
                      Platform Activity Logs
                    </h2>
                    <span className="font-mono text-xs text-slate-500">
                      {activity.length} Events
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {activity.map((act) => (
                      <li
                        key={act.id}
                        className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <span className="font-mono font-semibold text-violet-700 mr-2">
                            {act.action_type}
                          </span>
                          <span className="font-semibold text-slate-900 mr-2">
                            {act.project_code} ({act.project_name})
                          </span>
                          <p className="text-slate-600">{act.description}</p>
                        </div>
                        <span className="font-mono text-slate-400 shrink-0">
                          {formatTimestampLabel(act.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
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
                    showToast('Admin profile updated.');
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
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#050814] border border-violet-500/40 px-4 py-3 text-xs text-white shadow-xl flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-violet-400 shrink-0" />
            <span>{toast}</span>
          </span>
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
