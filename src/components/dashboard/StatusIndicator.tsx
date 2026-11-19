import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Code2,
  FileSearch,
  FlaskConical,
  MessageSquare,
  Send,
  XCircle,
} from 'lucide-react';
import { formatDbProjectStatus, formatDbQuotationStatus } from '../../lib/validation';
import {
  DbProjectStatus,
  DbQuotationStatus,
  ProjectStatus,
  QuotationStatus,
} from '../../types/platform';

interface ProjectStatusBadgeProps {
  status: DbProjectStatus | ProjectStatus;
}

export function ProjectStatusLabel({ status }: ProjectStatusBadgeProps) {
  const displayStatus: ProjectStatus =
    status in
    {
      REQUEST_SUBMITTED: true,
      UNDER_REVIEW: true,
      REQUIREMENT_DISCUSSION: true,
      QUOTATION_SENT: true,
      APPROVED: true,
      DEVELOPMENT: true,
      TESTING: true,
      COMPLETED: true,
      REJECTED: true,
    }
      ? formatDbProjectStatus(status as DbProjectStatus)
      : (status as ProjectStatus);

  const config: Record<ProjectStatus, { color: string; Icon: typeof Clock }> = {
    'Request Submitted': { color: 'text-blue-700', Icon: Send },
    'Under Review': { color: 'text-amber-700', Icon: FileSearch },
    'Requirement Discussion': { color: 'text-violet-700', Icon: MessageSquare },
    'Quotation Sent': { color: 'text-amber-700', Icon: Clock },
    Approved: { color: 'text-emerald-700', Icon: CheckCircle2 },
    Development: { color: 'text-blue-700', Icon: Code2 },
    Testing: { color: 'text-violet-700', Icon: FlaskConical },
    Completed: { color: 'text-emerald-700', Icon: CheckCircle2 },
    Rejected: { color: 'text-red-700', Icon: XCircle },
  };

  const { color, Icon } = config[displayStatus] ?? { color: 'text-slate-700', Icon: AlertCircle };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{displayStatus}</span>
    </span>
  );
}

interface QuotationStatusLabelProps {
  status: 'Not Issued' | QuotationStatus | DbQuotationStatus;
}

export function QuotationStatusLabel({ status }: QuotationStatusLabelProps) {
  const normalized: 'Not Issued' | QuotationStatus =
    status === 'PENDING' || status === 'APPROVED' || status === 'REJECTED'
      ? formatDbQuotationStatus(status)
      : status;

  if (normalized === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Approved</span>
      </span>
    );
  }
  if (normalized === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Rejected</span>
      </span>
    );
  }
  if (normalized === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Pending</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>Not Issued</span>
    </span>
  );
}
