export type AppRoute =
  | 'home'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'role-architecture'
  | 'customer-dashboard'
  | 'admin-dashboard'
  | 'developer-dashboard';

export type UserRole = 'customer' | 'admin' | 'developer';

export type DbUserRole = 'CUSTOMER' | 'ADMIN' | 'DEVELOPER';

export type PortfolioCategory = 'all' | 'mobile' | 'saas' | 'web' | 'automation';

export type CustomerDashboardSection =
  | 'overview'
  | 'projects'
  | 'new-project'
  | 'project-details'
  | 'quotations'
  | 'payments'
  | 'messages'
  | 'support'
  | 'notifications'
  | 'profile';

export type AdminDashboardSection =
  | 'overview'
  | 'projects'
  | 'project-details'
  | 'quotations'
  | 'customers'
  | 'developers'
  | 'payments'
  | 'support'
  | 'activity'
  | 'notifications'
  | 'profile';

export type DeveloperDashboardSection =
  | 'overview'
  | 'projects'
  | 'project-details'
  | 'messages'
  | 'notifications'
  | 'profile';

export type ProjectTypeOption =
  | 'Mobile Application'
  | 'Website Development'
  | 'E-commerce Website'
  | 'SaaS Platform'
  | 'Business Management Software'
  | 'Custom Software'
  | 'Other';

export type UsageTypeOption = 'Business' | 'Personal';

export type PlatformPreferenceOption =
  | 'Web'
  | 'Android'
  | 'iOS'
  | 'Multiple Platforms';

export type BudgetTierOption =
  | 'Below ₹5,000'
  | '₹5,000–₹15,000'
  | '₹15,000–₹30,000'
  | '₹30,000–₹50,000'
  | '₹50,000–₹1,00,000'
  | 'Above ₹1,00,000'
  | 'Need Consultation';

export type TimelineOption =
  | 'Urgent'
  | '1–2 Weeks'
  | '1 Month'
  | '2–3 Months'
  | 'Flexible';

export type DbProjectStatus =
  | 'REQUEST_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REQUIREMENT_DISCUSSION'
  | 'QUOTATION_SENT'
  | 'APPROVED'
  | 'DEVELOPMENT'
  | 'TESTING'
  | 'COMPLETED'
  | 'REJECTED';

export type ProjectStatus =
  | 'Request Submitted'
  | 'Under Review'
  | 'Requirement Discussion'
  | 'Quotation Sent'
  | 'Approved'
  | 'Development'
  | 'Testing'
  | 'Completed'
  | 'Rejected';

export type DbQuotationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type QuotationStatus = 'Pending' | 'Approved' | 'Rejected';

export type DbTicketPriority = 'NORMAL' | 'HIGH' | 'URGENT';
export type DbTicketStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED';

export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED';

export interface ProfileRecord {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  business_name: string | null;
  city: string | null;
  role: DbUserRole;
  is_active?: boolean;
  email_notifications: boolean;
  milestone_updates: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectRequirementRecord {
  id: string;
  project_id: string;
  detailed_requirements: string;
  main_features: string[];
  target_users: string;
  reference_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectFileRecord {
  id: string;
  project_id: string;
  uploaded_by: string;
  storage_bucket: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface ProjectActivityRecord {
  id: string;
  project_id: string;
  project_name?: string;
  project_code?: string;
  actor_id: string | null;
  action_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProjectMessageRecord {
  id: string;
  project_id: string;
  sender_id: string;
  sender_name?: string;
  sender_role?: DbUserRole;
  body: string;
  created_at: string;
}

export interface QuotationRecord {
  id: string;
  quotation_code: string;
  project_id: string;
  project_name?: string;
  customer_id: string;
  customer_name?: string;
  issued_by: string | null;
  proposed_price_inr: number;
  estimated_delivery: string;
  scope_summary: string;
  deliverables?: string[];
  payment_terms?: string | null;
  notes?: string | null;
  version?: number;
  status: DbQuotationStatus;
  rejection_reason: string | null;
  issued_at: string;
  responded_at: string | null;
  created_at: string;
}

export interface SupportTicketMessageRecord {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_name?: string;
  sender_role?: DbUserRole;
  body: string;
  created_at: string;
}

export interface SupportTicketRecord {
  id: string;
  ticket_code: string;
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  project_id: string | null;
  project_name?: string;
  subject: string;
  description: string;
  priority: DbTicketPriority;
  status: DbTicketStatus;
  messages?: SupportTicketMessageRecord[];
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  body: string;
  event_type: string;
  is_read: boolean;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  payment_code: string;
  project_id: string;
  project_name?: string;
  quotation_id: string | null;
  quotation_code?: string;
  customer_id: string;
  customer_name?: string;
  recorded_by: string | null;
  amount_inr: number;
  payment_method: string;
  payment_reference: string | null;
  payment_status: PaymentStatus;
  notes: string | null;
  paid_at: string;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  project_code: string;
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  assigned_manager_id: string | null;
  assigned_developer_id: string | null;
  assigned_manager_name?: string;
  assigned_developer_name?: string;
  name: string;
  business_name: string | null;
  project_type: string;
  custom_type_label: string | null;
  usage_type?: string | null;
  preferred_platform?: string | null;
  design_preferences?: string | null;
  problem_statement?: string | null;
  additional_requirements?: string | null;
  internal_notes?: string | null;
  budget_range: string;
  timeline: string;
  target_window: string | null;
  status: DbProjectStatus;
  quotation_status: 'Not Issued' | QuotationStatus;
  requirements: ProjectRequirementRecord | null;
  files: ProjectFileRecord[];
  activity: ProjectActivityRecord[];
  created_at: string;
  updated_at: string;
}

export interface NewProjectInput {
  projectType: ProjectTypeOption;
  customTypeLabel?: string;
  usageType?: UsageTypeOption;
  preferredPlatform?: PlatformPreferenceOption;
  name: string;
  businessName?: string;
  problemStatement?: string;
  detailedRequirements: string;
  mainFeatures: string[];
  targetUsers: string;
  designPreferences?: string;
  referenceUrl?: string;
  additionalRequirements?: string;
  budgetRange: BudgetTierOption;
  timeline: TimelineOption;
  files: File[];
}

export interface ServiceItem {
  id: string;
  index: string;
  title: string;
  summary: string;
  deliverables: string[];
  engagementScope: string;
  featured?: boolean;
}

export interface ProcessStep {
  stepNumber: string;
  title: string;
  shortLabel: string;
  description: string;
  customerRole: string;
  teamRole: string;
  outputArtifact: string;
}

export interface WhyChooseItem {
  index: string;
  title: string;
  description: string;
  practiceNote: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  category: Exclude<PortfolioCategory, 'all'>;
  categoryLabel: string;
  sampleLabel: string;
  summary: string;
  architectureNote: string;
  capabilities: string[];
  imagePath: string;
  imageAlt: string;
}

export interface RoleBlueprint {
  role: UserRole;
  title: string;
  subtitle: string;
  primaryResponsibility: string;
  plannedNavigation: {
    label: string;
    description: string;
  }[];
  permissions: string[];
  phaseOneNote: string;
}

export interface LegalDocumentContent {
  id: 'privacy' | 'terms';
  title: string;
  updatedLabel: string;
  sections: {
    heading: string;
    body: string;
  }[];
}
