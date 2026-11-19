import { requireSupabaseClient } from '../lib/supabase';
import {
  formatDbQuotationStatus,
  sanitizeStorageFilename,
  validateProjectFile,
} from '../lib/validation';
import {
  DbProjectStatus,
  DbQuotationStatus,
  DbTicketPriority,
  DbTicketStatus,
  DbUserRole,
  NewProjectInput,
  NotificationRecord,
  PaymentRecord,
  PaymentStatus,
  ProfileRecord,
  ProjectActivityRecord,
  ProjectFileRecord,
  ProjectMessageRecord,
  ProjectRecord,
  ProjectRequirementRecord,
  QuotationRecord,
  SupportTicketMessageRecord,
  SupportTicketRecord,
} from '../types/platform';

export class AuthExpiredError extends Error {
  constructor(message = 'Your authentication session has expired. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

function handleSupabaseError(
  error: { message?: string; code?: string; status?: number },
  fallback: string
): never {
  const msg = (error?.message || '').toLowerCase();
  if (
    error?.status === 401 ||
    error?.code === 'PGRST301' ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('not authenticated')
  ) {
    throw new AuthExpiredError();
  }
  throw new Error(error?.message || fallback);
}

async function getAccessToken(): Promise<string> {
  const client = requireSupabaseClient();
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new AuthExpiredError();
  }
  return data.session.access_token;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new AuthExpiredError();
  }

  const text = await response.text();
  const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!response.ok) {
    throw new Error(
      typeof body.error === 'string' ? body.error : `Request failed (${response.status}).`
    );
  }
  return body as T;
}

export interface CustomerDashboardPayload {
  projects: ProjectRecord[];
  quotations: QuotationRecord[];
  messages: ProjectMessageRecord[];
  tickets: SupportTicketRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  migration004Applied: boolean;
}

export interface AdminOverviewPayload {
  profiles: ProfileRecord[];
  projects: ProjectRecord[];
  quotations: QuotationRecord[];
  tickets: SupportTicketRecord[];
  files: ProjectFileRecord[];
  activity: ProjectActivityRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  migration004Applied: boolean;
}

export interface DeveloperWorkspacePayload {
  projects: ProjectRecord[];
  messages: ProjectMessageRecord[];
  notifications: NotificationRecord[];
  migration004Applied: boolean;
}

function hydrateProjectsList(input: {
  rawProjects: Record<string, unknown>[];
  requirements: ProjectRequirementRecord[];
  files: ProjectFileRecord[];
  activity: ProjectActivityRecord[];
  quotations: QuotationRecord[];
  profilesById?: Map<string, ProfileRecord>;
}): { hydratedProjects: ProjectRecord[]; projectNameById: Map<string, string> } {
  const reqByProject = new Map<string, ProjectRequirementRecord>();
  for (const row of input.requirements) {
    reqByProject.set(row.project_id, row);
  }

  const filesByProject = new Map<string, ProjectFileRecord[]>();
  for (const file of input.files) {
    const existing = filesByProject.get(file.project_id) ?? [];
    existing.push(file);
    filesByProject.set(file.project_id, existing);
  }

  const activityByProject = new Map<string, ProjectActivityRecord[]>();
  for (const act of input.activity) {
    const existing = activityByProject.get(act.project_id) ?? [];
    existing.push(act);
    activityByProject.set(act.project_id, existing);
  }

  const latestQuoteByProject = new Map<string, QuotationRecord>();
  for (const q of input.quotations) {
    if (!latestQuoteByProject.has(q.project_id)) {
      latestQuoteByProject.set(q.project_id, q);
    }
  }

  const projectNameById = new Map<string, string>();

  const hydratedProjects: ProjectRecord[] = input.rawProjects.map((row) => {
    const typedRow = row as unknown as ProjectRecord & {
      assigned_manager?: { full_name?: string } | null;
      assigned_developer?: { full_name?: string } | null;
      customer?: { full_name?: string; email?: string } | null;
    };
    projectNameById.set(typedRow.id, typedRow.name);

    const latestQuote = latestQuoteByProject.get(typedRow.id);
    const mgrProfile = typedRow.assigned_manager_id
      ? input.profilesById?.get(typedRow.assigned_manager_id)
      : undefined;
    const devProfile = typedRow.assigned_developer_id
      ? input.profilesById?.get(typedRow.assigned_developer_id)
      : undefined;
    const custProfile = input.profilesById?.get(typedRow.customer_id);

    return {
      ...typedRow,
      customer_name: typedRow.customer?.full_name || custProfile?.full_name || undefined,
      customer_email: typedRow.customer?.email || custProfile?.email || undefined,
      assigned_manager_name:
        typedRow.assigned_manager?.full_name || mgrProfile?.full_name || 'Pending Assignment',
      assigned_developer_name:
        typedRow.assigned_developer?.full_name || devProfile?.full_name || undefined,
      quotation_status: latestQuote
        ? formatDbQuotationStatus(latestQuote.status)
        : 'Not Issued',
      requirements: reqByProject.get(typedRow.id) ?? null,
      files: filesByProject.get(typedRow.id) ?? [],
      activity: activityByProject.get(typedRow.id) ?? [],
    };
  });

  return { hydratedProjects, projectNameById };
}

export async function fetchProfileById(userId: string): Promise<ProfileRecord | null> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    handleSupabaseError(error, 'Failed to load user profile.');
  }
  return (data as ProfileRecord | null) ?? null;
}

export async function updateProfileSettings(
  userId: string,
  updates: {
    full_name: string;
    mobile_number: string;
    business_name: string | null;
    city: string | null;
    email_notifications: boolean;
    milestone_updates: boolean;
  }
): Promise<ProfileRecord> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .update({
      full_name: updates.full_name.trim(),
      mobile_number: updates.mobile_number.trim(),
      business_name: updates.business_name?.trim() || null,
      city: updates.city?.trim() || null,
      email_notifications: updates.email_notifications,
      milestone_updates: updates.milestone_updates,
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    handleSupabaseError(error, 'Failed to save profile changes.');
  }
  return data as ProfileRecord;
}

export async function fetchCustomerDashboardData(): Promise<CustomerDashboardPayload> {
  const client = requireSupabaseClient();

  const [
    projectsRes,
    reqsRes,
    filesRes,
    activityRes,
    quotationsRes,
    messagesRes,
    ticketsRes,
    notifRes,
    paymentsRes,
  ] = await Promise.all([
    client
      .from('projects')
      .select(
        `*,
        assigned_manager:profiles!projects_assigned_manager_id_fkey(full_name),
        assigned_developer:profiles!projects_assigned_developer_id_fkey(full_name)`
      )
      .order('created_at', { ascending: false }),
    client.from('project_requirements').select('*'),
    client.from('project_files').select('*').order('created_at', { ascending: false }),
    client.from('project_activity').select('*').order('created_at', { ascending: false }),
    client.from('quotations').select('*').order('issued_at', { ascending: false }),
    client
      .from('project_messages')
      .select('*, sender:profiles!project_messages_sender_id_fkey(full_name, role)')
      .order('created_at', { ascending: true }),
    client.from('support_tickets').select('*').order('created_at', { ascending: false }),
    apiFetch<{ notifications: NotificationRecord[]; migration004Applied: boolean }>(
      '/api/notifications'
    ).catch(() => ({ notifications: [], migration004Applied: false })),
    apiFetch<{ payments: PaymentRecord[]; migration004Applied: boolean }>('/api/payments').catch(
      () => ({ payments: [], migration004Applied: false })
    ),
  ]);

  if (projectsRes.error) handleSupabaseError(projectsRes.error, 'Failed to fetch projects.');
  if (reqsRes.error) handleSupabaseError(reqsRes.error, 'Failed to fetch project requirements.');
  if (filesRes.error) handleSupabaseError(filesRes.error, 'Failed to fetch project files.');
  if (activityRes.error) handleSupabaseError(activityRes.error, 'Failed to fetch project activity.');
  if (quotationsRes.error) handleSupabaseError(quotationsRes.error, 'Failed to fetch quotations.');
  if (messagesRes.error) handleSupabaseError(messagesRes.error, 'Failed to fetch messages.');
  if (ticketsRes.error) handleSupabaseError(ticketsRes.error, 'Failed to fetch support tickets.');

  const rawQuotations = (quotationsRes.data ?? []) as QuotationRecord[];
  const { hydratedProjects, projectNameById } = hydrateProjectsList({
    rawProjects: (projectsRes.data ?? []) as Record<string, unknown>[],
    requirements: (reqsRes.data ?? []) as ProjectRequirementRecord[],
    files: (filesRes.data ?? []) as ProjectFileRecord[],
    activity: (activityRes.data ?? []) as ProjectActivityRecord[],
    quotations: rawQuotations,
  });

  const hydratedQuotations: QuotationRecord[] = rawQuotations.map((q) => ({
    ...q,
    proposed_price_inr: Number(q.proposed_price_inr),
    project_name: projectNameById.get(q.project_id) || 'Project',
  }));

  const quoteCodeById = new Map<string, string>();
  for (const q of hydratedQuotations) {
    quoteCodeById.set(q.id, q.quotation_code);
  }

  const hydratedMessages: ProjectMessageRecord[] = (messagesRes.data ?? []).map((row) => {
    const typed = row as ProjectMessageRecord & {
      sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
    };
    return {
      ...typed,
      sender_name: typed.sender?.full_name || 'S0 BUILD Member',
      sender_role: typed.sender?.role || 'CUSTOMER',
    };
  });

  const hydratedTickets: SupportTicketRecord[] = (ticketsRes.data ?? []).map((t) => {
    const typed = t as SupportTicketRecord;
    return {
      ...typed,
      project_name: typed.project_id
        ? projectNameById.get(typed.project_id) || 'Linked Project'
        : 'General Account Inquiry',
    };
  });

  const hydratedPayments: PaymentRecord[] = paymentsRes.payments.map((p) => ({
    ...p,
    amount_inr: Number(p.amount_inr),
    project_name: projectNameById.get(p.project_id) || 'Project',
    quotation_code: p.quotation_id ? quoteCodeById.get(p.quotation_id) : undefined,
  }));

  return {
    projects: hydratedProjects,
    quotations: hydratedQuotations,
    messages: hydratedMessages,
    tickets: hydratedTickets,
    payments: hydratedPayments,
    notifications: notifRes.notifications,
    migration004Applied: notifRes.migration004Applied,
  };
}

function composeStructuredRequirements(input: NewProjectInput): string {
  const parts: string[] = [];
  if (input.usageType || input.preferredPlatform) {
    const meta = [
      input.usageType ? `Use Case: ${input.usageType}` : '',
      input.preferredPlatform ? `Preferred Platform: ${input.preferredPlatform}` : '',
    ].filter(Boolean);
    if (meta.length > 0) parts.push(`[${meta.join(' | ')}]`);
  }
  if (input.problemStatement?.trim()) {
    parts.push(`Problem Statement: ${input.problemStatement.trim()}`);
  }
  parts.push(input.detailedRequirements.trim());
  if (input.designPreferences?.trim()) {
    parts.push(`Design Preferences: ${input.designPreferences.trim()}`);
  }
  if (input.additionalRequirements?.trim()) {
    parts.push(`Additional Notes: ${input.additionalRequirements.trim()}`);
  }
  return parts.join('\n\n');
}

export async function submitProjectRequest(
  userId: string,
  input: NewProjectInput
): Promise<{ project: ProjectRecord; fileUploadWarnings: string[] }> {
  const client = requireSupabaseClient();

  for (const file of input.files) {
    const check = validateProjectFile(file);
    if (!check.valid) {
      throw new Error(check.error);
    }
  }

  const composedRequirements = composeStructuredRequirements(input);

  const { data: createdProject, error: rpcError } = await client.rpc(
    'create_project_request',
    {
      p_name: input.name,
      p_business_name: input.businessName || null,
      p_project_type: input.projectType,
      p_custom_type_label: input.customTypeLabel || null,
      p_budget_range: input.budgetRange,
      p_timeline: input.timeline,
      p_detailed_requirements: composedRequirements,
      p_main_features: input.mainFeatures,
      p_target_users: input.targetUsers,
      p_reference_url: input.referenceUrl || null,
    }
  );

  if (rpcError || !createdProject) {
    handleSupabaseError(
      rpcError ?? { message: 'Project creation failed.' },
      'Failed to submit project request.'
    );
  }

  const projectRow = createdProject as ProjectRecord;

  // Save dedicated extended columns if migration 004 has been applied
  await apiFetch(`/api/projects/${projectRow.id}/extended-fields`, {
    method: 'PATCH',
    body: JSON.stringify({
      usageType: input.usageType,
      preferredPlatform: input.preferredPlatform,
      designPreferences: input.designPreferences,
      problemStatement: input.problemStatement,
      additionalRequirements: input.additionalRequirements,
    }),
  }).catch(() => {});

  const uploadedRecords: ProjectFileRecord[] = [];
  const fileUploadWarnings: string[] = [];

  for (const file of input.files) {
    const safeName = sanitizeStorageFilename(file.name);
    const storagePath = `${userId}/${projectRow.id}/${Date.now()}_${safeName}`;

    const { error: uploadError } = await client.storage
      .from('project-files')
      .upload(storagePath, file, {
        cacheControl: '3600',
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      fileUploadWarnings.push(`${file.name}: ${uploadError.message}`);
      continue;
    }

    const { data: fileMeta, error: metaError } = await client
      .from('project_files')
      .insert({
        project_id: projectRow.id,
        uploaded_by: userId,
        storage_bucket: 'project-files',
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
      })
      .select('*')
      .single();

    if (metaError) {
      fileUploadWarnings.push(`${file.name} metadata error: ${metaError.message}`);
      continue;
    }

    if (fileMeta) {
      uploadedRecords.push(fileMeta as ProjectFileRecord);
      await client.from('project_activity').insert({
        project_id: projectRow.id,
        actor_id: userId,
        action_type: 'FILE_UPLOADED',
        description: `Uploaded reference file: ${file.name}`,
      });
    }
  }

  return {
    project: {
      ...projectRow,
      assigned_manager_name: 'Pending Assignment',
      quotation_status: 'Not Issued',
      requirements: {
        id: '',
        project_id: projectRow.id,
        detailed_requirements: composedRequirements,
        main_features: input.mainFeatures,
        target_users: input.targetUsers,
        reference_url: input.referenceUrl || null,
        created_at: projectRow.created_at,
        updated_at: projectRow.updated_at,
      },
      files: uploadedRecords,
      activity: [],
    },
    fileUploadWarnings,
  };
}

export async function uploadFileToProject(input: {
  projectId: string;
  folderOwnerId: string;
  uploadedBy: string;
  file: File;
}): Promise<ProjectFileRecord> {
  const check = validateProjectFile(input.file);
  if (!check.valid) {
    throw new Error(check.error || 'Unsupported file.');
  }

  const client = requireSupabaseClient();
  const safeName = sanitizeStorageFilename(input.file.name);
  const storagePath = `${input.folderOwnerId}/${input.projectId}/${Date.now()}_${safeName}`;

  const { error: uploadError } = await client.storage
    .from('project-files')
    .upload(storagePath, input.file, {
      cacheControl: '3600',
      contentType: input.file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) {
    handleSupabaseError(uploadError, 'Failed to upload file to private storage.');
  }

  const { data: fileMeta, error: metaError } = await client
    .from('project_files')
    .insert({
      project_id: input.projectId,
      uploaded_by: input.uploadedBy,
      storage_bucket: 'project-files',
      storage_path: storagePath,
      file_name: input.file.name,
      mime_type: input.file.type || 'application/octet-stream',
      size_bytes: input.file.size,
    })
    .select('*')
    .single();

  if (metaError || !fileMeta) {
    handleSupabaseError(
      metaError ?? { message: 'Failed to save file metadata.' },
      'Failed to register uploaded file.'
    );
  }

  await client.from('project_activity').insert({
    project_id: input.projectId,
    actor_id: input.uploadedBy,
    action_type: 'FILE_UPLOADED',
    description: `Uploaded file: ${input.file.name}`,
  });

  return fileMeta as ProjectFileRecord;
}

export async function respondToQuotation(
  quotationId: string,
  decision: Extract<DbQuotationStatus, 'APPROVED' | 'REJECTED'>,
  rejectionReason?: string
): Promise<QuotationRecord> {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('respond_to_quotation', {
    p_quotation_id: quotationId,
    p_decision: decision,
    p_rejection_reason: rejectionReason || null,
  });

  if (error || !data) {
    handleSupabaseError(
      error ?? { message: 'Failed to update quotation.' },
      'Failed to update quotation status.'
    );
  }

  return data as QuotationRecord;
}

export async function sendProjectMessage(
  projectId: string,
  senderId: string,
  body: string
): Promise<ProjectMessageRecord> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('project_messages')
    .insert({
      project_id: projectId,
      sender_id: senderId,
      body: body.trim(),
    })
    .select('*, sender:profiles!project_messages_sender_id_fkey(full_name, role)')
    .single();

  if (error || !data) {
    handleSupabaseError(error ?? { message: 'Message send failed.' }, 'Failed to send message.');
  }

  await client.from('project_activity').insert({
    project_id: projectId,
    actor_id: senderId,
    action_type: 'MESSAGE_SENT',
    description: 'Posted a new message in project discussion thread',
  });

  const typed = data as ProjectMessageRecord & {
    sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
  };

  return {
    ...typed,
    sender_name: typed.sender?.full_name || 'You',
    sender_role: typed.sender?.role || 'CUSTOMER',
  };
}

export async function createSupportTicket(
  customerId: string,
  input: {
    subject: string;
    projectId: string | null;
    priority: DbTicketPriority;
    description: string;
  }
): Promise<SupportTicketRecord> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('support_tickets')
    .insert({
      customer_id: customerId,
      project_id: input.projectId,
      subject: input.subject.trim(),
      priority: input.priority,
      description: input.description.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    handleSupabaseError(
      error ?? { message: 'Ticket creation failed.' },
      'Failed to create support ticket.'
    );
  }

  return data as SupportTicketRecord;
}

export async function fetchTicketMessages(ticketId: string): Promise<{
  messages: SupportTicketMessageRecord[];
  migration004Applied: boolean;
}> {
  const res = await apiFetch<{
    messages: (SupportTicketMessageRecord & {
      sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
    })[];
    migration004Applied: boolean;
  }>(`/api/tickets/${ticketId}/messages`);

  return {
    migration004Applied: res.migration004Applied,
    messages: res.messages.map((m) => ({
      ...m,
      sender_name: m.sender?.full_name || 'S0 BUILD Member',
      sender_role: m.sender?.role || 'CUSTOMER',
    })),
  };
}

export async function sendTicketMessage(
  ticketId: string,
  body: string
): Promise<SupportTicketMessageRecord> {
  const res = await apiFetch<{
    message: SupportTicketMessageRecord & {
      sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
    };
  }>(`/api/tickets/${ticketId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });

  return {
    ...res.message,
    sender_name: res.message.sender?.full_name || 'You',
    sender_role: res.message.sender?.role || 'CUSTOMER',
  };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await apiFetch(`/api/notifications/${notificationId}/read`, { method: 'PATCH' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
}

export async function getSignedProjectFileUrl(storagePath: string): Promise<string> {
  const client = requireSupabaseClient();
  const { data, error } = await client.storage
    .from('project-files')
    .createSignedUrl(storagePath, 300);

  if (error || !data?.signedUrl) {
    handleSupabaseError(
      error ?? { message: 'Unable to generate download link.' },
      'Unable to authorize private file download.'
    );
  }

  return data.signedUrl;
}

// ============================================================================
// Admin Operations (Server-Verified ADMIN Role via Express API)
// ============================================================================

export async function fetchAdminOverview(): Promise<AdminOverviewPayload> {
  const raw = await apiFetch<{
    profiles: ProfileRecord[];
    projects: Record<string, unknown>[];
    requirements: ProjectRequirementRecord[];
    quotations: QuotationRecord[];
    tickets: SupportTicketRecord[];
    files: ProjectFileRecord[];
    activity: ProjectActivityRecord[];
    payments: PaymentRecord[];
    ticketMessages: (SupportTicketMessageRecord & {
      sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
    })[];
    notifications: NotificationRecord[];
    migration004Applied: boolean;
  }>('/api/admin/overview');

  const profilesById = new Map<string, ProfileRecord>();
  for (const prof of raw.profiles) {
    profilesById.set(prof.id, prof);
  }

  const { hydratedProjects, projectNameById } = hydrateProjectsList({
    rawProjects: raw.projects,
    requirements: raw.requirements,
    files: raw.files,
    activity: raw.activity,
    quotations: raw.quotations,
    profilesById,
  });

  const projectCodeById = new Map<string, string>();
  for (const p of hydratedProjects) {
    projectCodeById.set(p.id, p.project_code);
  }

  const hydratedQuotations = raw.quotations.map((q) => ({
    ...q,
    proposed_price_inr: Number(q.proposed_price_inr),
    project_name: projectNameById.get(q.project_id) || 'Project',
    customer_name: profilesById.get(q.customer_id)?.full_name || 'Customer',
  }));

  const quoteCodeById = new Map<string, string>();
  for (const q of hydratedQuotations) {
    quoteCodeById.set(q.id, q.quotation_code);
  }

  const ticketMessagesByTicket = new Map<string, SupportTicketMessageRecord[]>();
  for (const msg of raw.ticketMessages) {
    const existing = ticketMessagesByTicket.get(msg.ticket_id) ?? [];
    existing.push({
      ...msg,
      sender_name: msg.sender?.full_name || profilesById.get(msg.sender_id)?.full_name || 'Member',
      sender_role: msg.sender?.role || profilesById.get(msg.sender_id)?.role || 'CUSTOMER',
    });
    ticketMessagesByTicket.set(msg.ticket_id, existing);
  }

  const hydratedTickets = raw.tickets.map((t) => {
    const cust = profilesById.get(t.customer_id);
    return {
      ...t,
      customer_name: cust?.full_name || 'Customer',
      customer_email: cust?.email || '',
      project_name: t.project_id
        ? projectNameById.get(t.project_id) || 'Linked Project'
        : 'General Account Inquiry',
      messages: ticketMessagesByTicket.get(t.id) ?? [],
    };
  });

  const hydratedPayments = raw.payments.map((p) => ({
    ...p,
    amount_inr: Number(p.amount_inr),
    project_name: projectNameById.get(p.project_id) || 'Project',
    quotation_code: p.quotation_id ? quoteCodeById.get(p.quotation_id) : undefined,
    customer_name: profilesById.get(p.customer_id)?.full_name || 'Customer',
  }));

  const hydratedActivity = raw.activity.map((a) => ({
    ...a,
    project_name: projectNameById.get(a.project_id) || 'Project',
    project_code: projectCodeById.get(a.project_id) || '',
  }));

  return {
    profiles: raw.profiles,
    projects: hydratedProjects,
    quotations: hydratedQuotations,
    tickets: hydratedTickets,
    files: raw.files,
    activity: hydratedActivity,
    payments: hydratedPayments,
    notifications: raw.notifications,
    migration004Applied: raw.migration004Applied,
  };
}

export async function updateProjectAsAdmin(
  projectId: string,
  payload: {
    status?: DbProjectStatus;
    assignedDeveloperId?: string | null;
    assignedManagerId?: string | null;
    internalNotes?: string | null;
    customerUpdateMessage?: string;
  }
): Promise<void> {
  await apiFetch(`/api/admin/projects/${projectId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createAdminQuotation(payload: {
  projectId: string;
  proposedPriceInr: number;
  estimatedDelivery: string;
  scopeSummary: string;
  deliverables: string[];
  paymentTerms?: string;
  notes?: string;
}): Promise<QuotationRecord> {
  const res = await apiFetch<{ quotation: QuotationRecord }>('/api/admin/quotations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.quotation;
}

export async function updateUserActiveStatus(
  userId: string,
  isActive: boolean
): Promise<ProfileRecord> {
  const res = await apiFetch<{ profile: ProfileRecord }>(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  return res.profile;
}

export async function updateUserRoleAsAdmin(
  userId: string,
  role: DbUserRole
): Promise<ProfileRecord> {
  const res = await apiFetch<{ profile: ProfileRecord }>(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  return res.profile;
}

export async function updateSupportTicketAsAdmin(
  ticketId: string,
  payload: { status?: DbTicketStatus; replyBody?: string }
): Promise<{ replyWarning: string | null }> {
  const res = await apiFetch<{ replyWarning: string | null }>(`/api/admin/tickets/${ticketId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return { replyWarning: res.replyWarning };
}

export async function recordAdminPayment(payload: {
  projectId: string;
  quotationId?: string | null;
  amountInr: number;
  paymentMethod: string;
  paymentReference?: string;
  paymentStatus: PaymentStatus;
  notes?: string;
}): Promise<PaymentRecord> {
  const res = await apiFetch<{ payment: PaymentRecord }>('/api/admin/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.payment;
}

// ============================================================================
// Developer Operations (Server-Verified DEVELOPER Role & Assigned Scope Only)
// ============================================================================

export async function fetchDeveloperWorkspace(): Promise<DeveloperWorkspacePayload> {
  const raw = await apiFetch<{
    projects: Record<string, unknown>[];
    requirements: ProjectRequirementRecord[];
    files: ProjectFileRecord[];
    messages: (ProjectMessageRecord & {
      sender?: { full_name?: string; role?: 'CUSTOMER' | 'ADMIN' | 'DEVELOPER' } | null;
    })[];
    activity: ProjectActivityRecord[];
    notifications: NotificationRecord[];
    migration004Applied: boolean;
  }>('/api/developer/workspace');

  const { hydratedProjects } = hydrateProjectsList({
    rawProjects: raw.projects,
    requirements: raw.requirements,
    files: raw.files,
    activity: raw.activity,
    quotations: [],
  });

  const hydratedMessages: ProjectMessageRecord[] = raw.messages.map((m) => ({
    ...m,
    sender_name: m.sender?.full_name || 'S0 BUILD Member',
    sender_role: m.sender?.role || 'CUSTOMER',
  }));

  return {
    projects: hydratedProjects,
    messages: hydratedMessages,
    notifications: raw.notifications,
    migration004Applied: raw.migration004Applied,
  };
}

export async function submitDeveloperProgress(
  projectId: string,
  payload: {
    status?: DbProjectStatus;
    progressNote?: string;
    postToMessages?: boolean;
  }
): Promise<void> {
  await apiFetch(`/api/developer/projects/${projectId}/progress`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// Direct RLS-backed fallbacks kept for compatibility
export async function updateProjectStatusAsTeam(
  projectId: string,
  status: DbProjectStatus
): Promise<void> {
  const client = requireSupabaseClient();
  const { error } = await client.from('projects').update({ status }).eq('id', projectId);
  if (error) {
    handleSupabaseError(error, 'Failed to update project status.');
  }
}

export async function publishQuotationAsAdmin(input: {
  projectId: string;
  customerId: string;
  issuedBy: string;
  proposedPriceInr: number;
  estimatedDelivery: string;
  scopeSummary: string;
}): Promise<QuotationRecord> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('quotations')
    .insert({
      project_id: input.projectId,
      customer_id: input.customerId,
      issued_by: input.issuedBy,
      proposed_price_inr: input.proposedPriceInr,
      estimated_delivery: input.estimatedDelivery.trim(),
      scope_summary: input.scopeSummary.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    handleSupabaseError(
      error ?? { message: 'Failed to create quotation.' },
      'Failed to publish quotation.'
    );
  }

  await client.from('projects').update({ status: 'QUOTATION_SENT' }).eq('id', input.projectId);
  return data as QuotationRecord;
}
