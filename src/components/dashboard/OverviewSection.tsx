import { AlertTriangle, ArrowRight, FolderKanban, Plus, RefreshCw } from 'lucide-react';
import { formatIsoDate, formatTimestampLabel } from '../../lib/validation';
import {
  CustomerDashboardSection,
  ProjectActivityRecord,
  ProjectRecord,
  QuotationRecord,
} from '../../types/platform';
import { ProjectStatusLabel, QuotationStatusLabel } from './StatusIndicator';

interface OverviewSectionProps {
  projects: ProjectRecord[];
  quotations: QuotationRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigateSection: (section: CustomerDashboardSection) => void;
  onSelectProject: (projectId: string) => void;
}

export function OverviewSection({
  projects,
  quotations,
  loading,
  error,
  onRetry,
  onNavigateSection,
  onSelectProject,
}: OverviewSectionProps) {
  const totalCount = projects.length;
  const underReviewCount = projects.filter((p) =>
    ['REQUEST_SUBMITTED', 'UNDER_REVIEW', 'REQUIREMENT_DISCUSSION'].includes(p.status)
  ).length;
  const quotationsReceivedCount = quotations.length;
  const pendingQuotationsCount = quotations.filter((q) => q.status === 'PENDING').length;
  const inDevelopmentCount = projects.filter((p) =>
    ['APPROVED', 'DEVELOPMENT', 'TESTING'].includes(p.status)
  ).length;
  const completedCount = projects.filter((p) => p.status === 'COMPLETED').length;

  const summaryCards = [
    { label: 'Total Submitted', value: totalCount, note: 'All project requests' },
    { label: 'Under Review', value: underReviewCount, note: 'In intake or discussion' },
    {
      label: 'Quotations Received',
      value: quotationsReceivedCount,
      note:
        pendingQuotationsCount > 0
          ? `${pendingQuotationsCount} awaiting your review`
          : 'Scope & pricing proposals',
    },
    { label: 'In Development', value: inDevelopmentCount, note: 'Active build & QA' },
    { label: 'Completed Projects', value: completedCount, note: 'Delivered builds' },
  ];

  const recentActivities: (ProjectActivityRecord & { projectName: string })[] = projects
    .flatMap((p) =>
      (p.activity ?? []).map((act) => ({
        ...act,
        projectName: p.name,
      }))
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 animate-pulse"
            >
              <div className="h-3.5 w-24 bg-slate-200 rounded" />
              <div className="h-8 w-14 bg-slate-200 rounded" />
              <div className="h-3 w-36 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4 animate-pulse">
          <div className="h-5 w-48 bg-slate-200 rounded" />
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-12 w-full bg-slate-100 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-white border border-red-200 p-8 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-slate-950">
            Unable to Load Dashboard Data
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg bg-slate-900 hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 5 Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-2"
          >
            <p className="text-xs font-semibold text-slate-500">{card.label}</p>
            <p className="font-display text-3xl font-bold text-slate-950 tabular-nums">
              {card.value}
            </p>
            <p className="text-xs text-slate-500">{card.note}</p>
          </div>
        ))}
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <FolderKanban className="w-9 h-9 text-slate-400 mx-auto" strokeWidth={1.5} />
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-slate-950">
              No Project Requests Yet
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Start by submitting your first custom app, website, or SaaS requirement brief.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('new-project')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Submit New Project</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Recent Project Status Table */}
          <div className="xl:col-span-8 rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-950">
                  Project Status Overview
                </h2>
                <p className="text-xs text-slate-500">
                  Live PostgreSQL records scoped to your account
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('projects')}
                className="text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors whitespace-nowrap"
              >
                View All Projects
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-6">Project</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Quotation</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {projects.slice(0, 5).map((project) => (
                    <tr key={project.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-slate-900">{project.name}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {project.project_code} · {formatIsoDate(project.created_at)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {project.project_type}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <ProjectStatusLabel status={project.status} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <QuotationStatusLabel status={project.quotation_status} />
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors"
                        >
                          <span>Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Project Activity Feed */}
          <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950">
                Recent Activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigateSection('quotations')}
                className="text-xs font-semibold text-violet-700 hover:text-blue-700 transition-colors"
              >
                Quotations
              </button>
            </div>

            {recentActivities.length > 0 ? (
              <div className="space-y-3.5 divide-y divide-slate-100">
                {recentActivities.map((act) => (
                  <div key={act.id} className="pt-3.5 first:pt-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProject(act.project_id)}
                        className="text-xs font-semibold text-violet-700 hover:underline truncate text-left"
                      >
                        {act.projectName}
                      </button>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {formatTimestampLabel(act.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4 divide-y divide-slate-100">
                {projects.slice(0, 4).map((project) => (
                  <div key={project.id} className="pt-4 first:pt-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {project.name}
                      </p>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        {formatIsoDate(project.updated_at)}
                      </span>
                    </div>
                    <ProjectStatusLabel status={project.status} />
                    <p className="text-xs text-slate-500">
                      Developer: {project.assigned_developer_name || 'Pending Assignment'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => onNavigateSection('new-project')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Start New Project Request</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
