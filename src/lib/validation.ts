import {
  DbProjectStatus,
  DbQuotationStatus,
  DbUserRole,
  ProjectStatus,
  QuotationStatus,
} from '../types/platform';

export const MAX_PROJECT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_PROJECT_FILE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
] as const;

export const ALLOWED_PROJECT_FILE_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.docx',
  '.xlsx',
  '.zip',
] as const;

export const DB_PROJECT_STATUS_LABELS: Record<DbProjectStatus, ProjectStatus> = {
  REQUEST_SUBMITTED: 'Request Submitted',
  UNDER_REVIEW: 'Under Review',
  REQUIREMENT_DISCUSSION: 'Requirement Discussion',
  QUOTATION_SENT: 'Quotation Sent',
  APPROVED: 'Approved',
  DEVELOPMENT: 'Development',
  TESTING: 'Testing',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};

export const DB_PROJECT_STATUS_ORDER: DbProjectStatus[] = [
  'REQUEST_SUBMITTED',
  'UNDER_REVIEW',
  'REQUIREMENT_DISCUSSION',
  'QUOTATION_SENT',
  'APPROVED',
  'DEVELOPMENT',
  'TESTING',
  'COMPLETED',
];

export const ALL_DB_PROJECT_STATUSES: DbProjectStatus[] = [
  'REQUEST_SUBMITTED',
  'UNDER_REVIEW',
  'REQUIREMENT_DISCUSSION',
  'QUOTATION_SENT',
  'APPROVED',
  'DEVELOPMENT',
  'TESTING',
  'COMPLETED',
  'REJECTED',
];

export const DB_QUOTATION_STATUS_LABELS: Record<DbQuotationStatus, QuotationStatus> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const ADMIN_ALLOWED_TRANSITIONS: Record<DbProjectStatus, DbProjectStatus[]> = {
  REQUEST_SUBMITTED: ['REQUEST_SUBMITTED', 'UNDER_REVIEW', 'REQUIREMENT_DISCUSSION', 'QUOTATION_SENT', 'REJECTED'],
  UNDER_REVIEW: ['UNDER_REVIEW', 'REQUIREMENT_DISCUSSION', 'QUOTATION_SENT', 'REJECTED'],
  REQUIREMENT_DISCUSSION: ['REQUIREMENT_DISCUSSION', 'UNDER_REVIEW', 'QUOTATION_SENT', 'REJECTED'],
  QUOTATION_SENT: ['QUOTATION_SENT', 'REQUIREMENT_DISCUSSION', 'APPROVED', 'REJECTED'],
  APPROVED: ['APPROVED', 'DEVELOPMENT', 'TESTING', 'REJECTED'],
  DEVELOPMENT: ['DEVELOPMENT', 'TESTING', 'COMPLETED', 'REJECTED'],
  TESTING: ['TESTING', 'DEVELOPMENT', 'COMPLETED', 'REJECTED'],
  COMPLETED: ['COMPLETED', 'TESTING'],
  REJECTED: ['REJECTED', 'UNDER_REVIEW'],
};

export const DEVELOPER_PERMITTED_STATUSES: DbProjectStatus[] = [
  'DEVELOPMENT',
  'TESTING',
  'COMPLETED',
];

export function isValidAdminStatusTransition(
  currentStatus: DbProjectStatus,
  nextStatus: DbProjectStatus
): boolean {
  const allowed = ADMIN_ALLOWED_TRANSITIONS[currentStatus] ?? [];
  return allowed.includes(nextStatus);
}

export function isValidDeveloperStatusTransition(
  currentStatus: DbProjectStatus,
  nextStatus: DbProjectStatus
): boolean {
  const activeStages: DbProjectStatus[] = ['APPROVED', 'DEVELOPMENT', 'TESTING', 'COMPLETED'];
  return (
    activeStages.includes(currentStatus) &&
    DEVELOPER_PERMITTED_STATUSES.includes(nextStatus)
  );
}

export function formatDbProjectStatus(status: DbProjectStatus): ProjectStatus {
  return DB_PROJECT_STATUS_LABELS[status] ?? 'Request Submitted';
}

export function formatDbQuotationStatus(status: DbQuotationStatus): QuotationStatus {
  return DB_QUOTATION_STATUS_LABELS[status] ?? 'Pending';
}

export function getStageIndexForStatus(status: DbProjectStatus): number {
  const index = DB_PROJECT_STATUS_ORDER.indexOf(status);
  return index >= 0 ? index : 0;
}

export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatByteSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatIsoDate(isoString: string): string {
  if (!isoString) return '—';
  return isoString.slice(0, 10);
}

export function formatTimestampLabel(isoString: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function validateProjectFile(file: {
  name: string;
  size: number;
  type: string;
}): { valid: boolean; error?: string } {
  if (file.size <= 0) {
    return { valid: false, error: `${file.name} is empty and cannot be uploaded.` };
  }
  if (file.size > MAX_PROJECT_FILE_BYTES) {
    return {
      valid: false,
      error: `${file.name} exceeds the 10 MB maximum file size limit.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_PROJECT_FILE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasAllowedMime =
    !file.type ||
    (ALLOWED_PROJECT_FILE_MIME_TYPES as readonly string[]).includes(file.type);

  if (!hasAllowedExt || !hasAllowedMime) {
    return {
      valid: false,
      error: `${file.name} has an unsupported format. Allowed: PDF, PNG, JPG, WEBP, TXT, DOCX, XLSX, ZIP.`,
    };
  }

  return { valid: true };
}

export function sanitizeStorageFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidMobile(mobile: string): boolean {
  return /^[+]?[\d\s()-]{7,20}$/.test(mobile.trim());
}

export function normalizeMobileDigits(mobile: string): string {
  return mobile.replace(/\D/g, '');
}

export function isValidDbUserRole(role: unknown): role is DbUserRole {
  return role === 'CUSTOMER' || role === 'ADMIN' || role === 'DEVELOPER';
}

export function getDashboardRouteForRole(
  role: unknown
): 'admin-dashboard' | 'developer-dashboard' | 'customer-dashboard' | null {
  if (role === 'ADMIN') return 'admin-dashboard';
  if (role === 'DEVELOPER') return 'developer-dashboard';
  if (role === 'CUSTOMER') return 'customer-dashboard';
  return null;
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
