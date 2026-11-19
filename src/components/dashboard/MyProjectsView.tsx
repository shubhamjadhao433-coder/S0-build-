import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  ALL_DB_PROJECT_STATUSES,
  formatDbProjectStatus,
  formatIsoDate,
} from '../../lib/validation';
import { DbProjectStatus, ProjectRecord } from '../../types/platform';
import { ProjectStatusLabel, QuotationStatusLabel } from './StatusIndicator';

interface MyProjectsViewProps {
  projects: ProjectRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onViewDetails: (projectId: string) => void;
  onNewProject: () => void;
}

export function MyProjectsView({
  projects,
  loading,
  error,
  onRetry,
  onViewDetails,
  onNewProject,
}: MyProjectsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | DbProjectStatus>('All');

  const filteredProjects = projects.filter((project) => {
    const matchesStatus = statusFilter === 'All' || project.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      project.name.toLowerCase().includes(q) ||
      project.project_type.toLowerCase().includes(q) ||
      project.project_code.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading projects">
        <div className="h-12 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((card) => (
            <div
              key={card}
              className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 animate-pulse"
            >
              <div className="h-4 w-28 bg-slate-200 rounded" />
              <div className="h-6 w-56 bg-slate-200 rounded" />
              <div className="h-16 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-white border border-red-200 p-10 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-slate-950">
            Could Not Load Projects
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
      {/* Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by project name, code, or type..."
            aria-label="Search projects"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="project-status-filter" className="text-xs font-semibold text-slate-600">
            Status:
          </label>
          <select
            id="project-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | DbProjectStatus)}
            className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
          >
            <option value="All">All Statuses</option>
            {ALL_DB_PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {formatDbProjectStatus(status)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <FolderKanban className="w-9 h-9 text-slate-400 mx-auto" strokeWidth={1.5} />
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-slate-950">
              {projects.length === 0 ? 'No Projects Submitted Yet' : 'No Matching Projects Found'}
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {projects.length === 0
                ? 'Submit a new custom software request to track requirements, quotations, and milestones.'
                : 'Try adjusting your search query or selecting a different project status filter.'}
            </p>
          </div>
          {statusFilter !== 'All' || searchQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
              }}
              className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Reset Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project Request</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredProjects.map((project) => (
            <article
              key={project.id}
              className="rounded-2xl bg-white border border-slate-200 hover:border-violet-300 transition-colors p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{project.project_code}</span>
                  <span className="font-mono tabular-nums">
                    Submitted {formatIsoDate(project.created_at)}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-xl font-bold text-slate-950">
                    {project.name}
                  </h3>
                  <p className="text-xs font-medium text-slate-600 mt-0.5">
                    {project.project_type}
                    {project.business_name ? ` · ${project.business_name}` : ''}
                  </p>
                </div>

                <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {project.requirements?.detailed_requirements || 'No requirement description.'}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-slate-500 mb-1">Current Status</p>
                    <ProjectStatusLabel status={project.status} />
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">Quotation Status</p>
                    <QuotationStatusLabel status={project.quotation_status} />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {project.budget_range}
                  </span>

                  <button
                    type="button"
                    onClick={() => onViewDetails(project.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg bg-slate-900 hover:bg-violet-700 transition-colors"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
