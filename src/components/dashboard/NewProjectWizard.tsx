import { ChangeEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BUDGET_TIER_OPTIONS,
  PROJECT_TYPE_OPTIONS,
  TIMELINE_OPTIONS,
} from '../../data/customerDemoData';
import {
  formatByteSize,
  isValidHttpUrl,
  validateProjectFile,
} from '../../lib/validation';
import {
  BudgetTierOption,
  NewProjectInput,
  PlatformPreferenceOption,
  ProjectTypeOption,
  TimelineOption,
  UsageTypeOption,
} from '../../types/platform';

interface NewProjectWizardProps {
  onSubmitProject: (input: NewProjectInput) => Promise<void>;
  onCancel: () => void;
}

const STEPS = [
  { num: '01', label: 'Project Type' },
  { num: '02', label: 'Project Details' },
  { num: '03', label: 'Budget' },
  { num: '04', label: 'Timeline' },
  { num: '05', label: 'Review & Submit' },
];

const PLATFORM_OPTIONS: PlatformPreferenceOption[] = [
  'Web',
  'Android',
  'iOS',
  'Multiple Platforms',
];

const USAGE_OPTIONS: UsageTypeOption[] = ['Business', 'Personal'];

export function NewProjectWizard({ onSubmitProject, onCancel }: NewProjectWizardProps) {
  const [step, setStep] = useState(1);
  const [projectType, setProjectType] = useState<ProjectTypeOption>('Mobile Application');
  const [customTypeLabel, setCustomTypeLabel] = useState('');
  const [usageType, setUsageType] = useState<UsageTypeOption>('Business');
  const [preferredPlatform, setPreferredPlatform] =
    useState<PlatformPreferenceOption>('Web');

  const [projectName, setProjectName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [detailedRequirements, setDetailedRequirements] = useState('');
  const [featureInput, setFeatureInput] = useState('');
  const [mainFeatures, setMainFeatures] = useState<string[]>([]);
  const [targetUsers, setTargetUsers] = useState('');
  const [designPreferences, setDesignPreferences] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [budget, setBudget] = useState<BudgetTierOption>('₹30,000–₹50,000');
  const [timeline, setTimeline] = useState<TimelineOption>('1 Month');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const addFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed) return;
    if (!mainFeatures.includes(trimmed)) {
      setMainFeatures((prev) => [...prev, trimmed]);
    }
    setFeatureInput('');
    if (errors.mainFeatures) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.mainFeatures;
        return next;
      });
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const validToAdd: File[] = [];
    for (const file of Array.from(files)) {
      const check = validateProjectFile(file);
      if (!check.valid) {
        setErrors((prev) => ({ ...prev, files: check.error || 'Unsupported file.' }));
        event.target.value = '';
        return;
      }
      validToAdd.push(file);
    }

    setErrors((prev) => {
      const next = { ...prev };
      delete next.files;
      return next;
    });
    setSelectedFiles((prev) => [...prev, ...validToAdd]);
    event.target.value = '';
  };

  const validateCurrentStep = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (step === 1 && projectType === 'Other' && !customTypeLabel.trim()) {
      nextErrors.customTypeLabel = 'Please specify the type of software project.';
    }

    if (step === 2) {
      if (projectName.trim().length < 3) {
        nextErrors.projectName = 'Project name must be at least 3 characters.';
      }
      if (detailedRequirements.trim().length < 20) {
        nextErrors.detailedRequirements =
          'Please describe your requirements in at least 20 characters.';
      }
      if (mainFeatures.length === 0 && !featureInput.trim()) {
        nextErrors.mainFeatures = 'Add at least one main feature required for your project.';
      }
      if (targetUsers.trim().length < 3) {
        nextErrors.targetUsers = 'Describe who will use this product.';
      }
      if (referenceUrl.trim() && !isValidHttpUrl(referenceUrl)) {
        nextErrors.referenceUrl = 'Enter a valid URL starting with http:// or https://.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 2 && featureInput.trim()) {
      addFeature();
    }
    if (!validateCurrentStep()) return;
    setStep((prev) => Math.min(5, prev + 1));
  };

  const handleFinalSubmit = async () => {
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onSubmitProject({
        projectType,
        customTypeLabel: projectType === 'Other' ? customTypeLabel.trim() : undefined,
        usageType,
        preferredPlatform,
        name: projectName.trim(),
        businessName: businessName.trim() || undefined,
        problemStatement: problemStatement.trim() || undefined,
        detailedRequirements: detailedRequirements.trim(),
        mainFeatures:
          mainFeatures.length > 0 ? mainFeatures : [featureInput.trim()].filter(Boolean),
        targetUsers: targetUsers.trim(),
        designPreferences: designPreferences.trim() || undefined,
        referenceUrl: referenceUrl.trim() || undefined,
        additionalRequirements: additionalRequirements.trim() || undefined,
        budgetRange: budget,
        timeline,
        files: selectedFiles,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save project request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Stepper Header */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950">
              New Project Request
            </h2>
            <p className="text-xs text-slate-500">
              Saved directly to Supabase PostgreSQL with private file storage
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-violet-700 tabular-nums">
            Step 0{step} of 05
          </span>
        </div>

        <ol className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEPS.map((item, idx) => {
            const stepNum = idx + 1;
            const isCurrent = step === stepNum;
            const isDone = step > stepNum;
            return (
              <li key={item.num}>
                <button
                  type="button"
                  onClick={() => {
                    if (stepNum < step && !submitting) setStep(stepNum);
                  }}
                  disabled={stepNum > step || submitting}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'bg-gradient-to-r from-violet-600/10 to-blue-600/10 border-violet-500 text-slate-950'
                      : isDone
                        ? 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                        : 'bg-white border-slate-200/70 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <p className="font-mono text-[11px] font-semibold tabular-nums">
                    {isDone ? `${item.num} · Done` : item.num}
                  </p>
                  <p className="text-xs font-semibold truncate">{item.label}</p>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Step Content Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-slate-950">
                Step 1: Project Category &amp; Target Platform
              </h3>
              <p className="text-sm text-slate-600">
                Choose the software category, intended use, and preferred delivery platform.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Project Type">
              {PROJECT_TYPE_OPTIONS.map((opt) => {
                const selected = projectType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setProjectType(opt.value);
                      setErrors({});
                    }}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? 'border-violet-600 bg-violet-50/60 ring-1 ring-violet-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-950">{opt.value}</p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.description}</p>
                  </button>
                );
              })}
            </div>

            {projectType === 'Other' && (
              <div className="space-y-1.5">
                <label htmlFor="custom-type" className="block text-xs font-semibold text-slate-700">
                  Specify Project Category
                </label>
                <input
                  id="custom-type"
                  type="text"
                  value={customTypeLabel}
                  onChange={(e) => {
                    setCustomTypeLabel(e.target.value);
                    if (errors.customTypeLabel) setErrors({});
                  }}
                  placeholder="e.g., API Integration Middleware or Desktop Tool"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                {errors.customTypeLabel && (
                  <p className="text-xs text-red-600">{errors.customTypeLabel}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-200">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Business or Personal Use</p>
                <div className="grid grid-cols-2 gap-2">
                  {USAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setUsageType(opt)}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        usageType === opt
                          ? 'border-violet-600 bg-violet-50 text-violet-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Preferred Platform</p>
                <div className="grid grid-cols-2 gap-2">
                  {PLATFORM_OPTIONS.map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setPreferredPlatform(plat)}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        preferredPlatform === plat
                          ? 'border-violet-600 bg-violet-50 text-violet-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {plat}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-slate-950">
                Step 2: Project Details &amp; Scope
              </h3>
              <p className="text-sm text-slate-600">
                Provide structured context so our engineering analysts can evaluate scope accurately.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prj-name" className="block text-xs font-semibold text-slate-700">
                  Project Name *
                </label>
                <input
                  id="prj-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    if (errors.projectName) setErrors((p) => ({ ...p, projectName: '' }));
                  }}
                  placeholder="e.g., Inventory & Order Portal"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                {errors.projectName && (
                  <p className="text-xs text-red-600">{errors.projectName}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="biz-name" className="block text-xs font-semibold text-slate-700">
                  Business Name (Optional)
                </label>
                <input
                  id="biz-name"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Apex Logistics Pvt Ltd"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prj-problem" className="block text-xs font-semibold text-slate-700">
                Problem You Want to Solve (Optional)
              </label>
              <input
                id="prj-problem"
                type="text"
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="e.g., Manual spreadsheet order tracking causes fulfillment delays"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prj-reqs" className="block text-xs font-semibold text-slate-700">
                Project Description &amp; Detailed Requirements *
              </label>
              <textarea
                id="prj-reqs"
                rows={4}
                value={detailedRequirements}
                onChange={(e) => {
                  setDetailedRequirements(e.target.value);
                  if (errors.detailedRequirements) {
                    setErrors((p) => ({ ...p, detailedRequirements: '' }));
                  }
                }}
                placeholder="Explain core user workflows, roles, dashboards, and any integrations required..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none"
              />
              {errors.detailedRequirements && (
                <p className="text-xs text-red-600">{errors.detailedRequirements}</p>
              )}
            </div>

            {/* Main Features Required */}
            <div className="space-y-2">
              <label htmlFor="prj-feature-input" className="block text-xs font-semibold text-slate-700">
                Required Features *
              </label>
              <div className="flex gap-2">
                <input
                  id="prj-feature-input"
                  type="text"
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addFeature();
                    }
                  }}
                  placeholder="Type a feature (e.g., Role-based login) and click Add"
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                <button
                  type="button"
                  onClick={addFeature}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Feature</span>
                </button>
              </div>
              {errors.mainFeatures && (
                <p className="text-xs text-red-600">{errors.mainFeatures}</p>
              )}
              {mainFeatures.length > 0 && (
                <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50">
                  {mainFeatures.map((feat, i) => (
                    <li
                      key={`${feat}-${i}`}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-slate-800"
                    >
                      <span>{feat}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setMainFeatures((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        aria-label={`Remove feature ${feat}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prj-users" className="block text-xs font-semibold text-slate-700">
                  Target Audience *
                </label>
                <input
                  id="prj-users"
                  type="text"
                  value={targetUsers}
                  onChange={(e) => {
                    setTargetUsers(e.target.value);
                    if (errors.targetUsers) setErrors((p) => ({ ...p, targetUsers: '' }));
                  }}
                  placeholder="e.g., Retail customers & store managers"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                {errors.targetUsers && (
                  <p className="text-xs text-red-600">{errors.targetUsers}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prj-ref-url" className="block text-xs font-semibold text-slate-700">
                  Reference Website or App URL (Optional)
                </label>
                <input
                  id="prj-ref-url"
                  type="url"
                  value={referenceUrl}
                  onChange={(e) => {
                    setReferenceUrl(e.target.value);
                    if (errors.referenceUrl) setErrors((p) => ({ ...p, referenceUrl: '' }));
                  }}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                {errors.referenceUrl && (
                  <p className="text-xs text-red-600">{errors.referenceUrl}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prj-design" className="block text-xs font-semibold text-slate-700">
                  Design Preferences (Optional)
                </label>
                <input
                  id="prj-design"
                  type="text"
                  value={designPreferences}
                  onChange={(e) => setDesignPreferences(e.target.value)}
                  placeholder="e.g., Minimal dark SaaS theme, brand blue"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prj-add-notes" className="block text-xs font-semibold text-slate-700">
                  Additional Requirements (Optional)
                </label>
                <input
                  id="prj-add-notes"
                  type="text"
                  value={additionalRequirements}
                  onChange={(e) => setAdditionalRequirements(e.target.value)}
                  placeholder="e.g., GST invoicing, multi-language support"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            </div>

            {/* Upload Reference Files (Private Supabase Storage Bucket) */}
            <div className="space-y-2">
              <label htmlFor="prj-files" className="block text-xs font-semibold text-slate-700">
                Upload Reference Files (Optional · Max 10 MB per file)
              </label>
              <label
                htmlFor="prj-files"
                className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors text-center space-y-1.5"
              >
                <Upload className="w-5 h-5 text-violet-700" />
                <span className="text-xs font-semibold text-slate-800">
                  Select PDF, PNG, JPG, WEBP, TXT, DOCX, XLSX, or ZIP
                </span>
                <span className="text-[11px] text-slate-500">
                  Uploaded directly to your private project-files storage folder upon submission
                </span>
                <input
                  id="prj-files"
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,.xlsx,.zip"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {errors.files && <p className="text-xs text-red-600">{errors.files}</p>}

              {selectedFiles.length > 0 && (
                <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {selectedFiles.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="font-medium text-slate-900 truncate">{file.name}</span>
                        <span className="font-mono text-slate-500 tabular-nums shrink-0">
                          {formatByteSize(file.size)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-slate-950">
                Step 3: Estimated Budget Range
              </h3>
              <p className="text-sm text-slate-600">
                Select an indicative budget range so we can propose the right architecture and scope.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Budget Range">
              {BUDGET_TIER_OPTIONS.map((opt) => {
                const selected = budget === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setBudget(opt.value)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? 'border-violet-600 bg-violet-50/60 ring-1 ring-violet-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="font-mono text-sm font-semibold text-slate-950 tabular-nums">
                      {opt.value}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{opt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-slate-950">
                Step 4: Preferred Delivery Timeline
              </h3>
              <p className="text-sm text-slate-600">
                Let us know your target launch schedule or urgency.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Timeline">
              {TIMELINE_OPTIONS.map((opt) => {
                const selected = timeline === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTimeline(opt.value)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? 'border-violet-600 bg-violet-50/60 ring-1 ring-violet-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-950">{opt.value}</p>
                    <p className="text-xs text-slate-600 mt-1">{opt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-slate-950">
                Step 5: Review &amp; Submit Request
              </h3>
              <p className="text-sm text-slate-600">
                Verify all project parameters before saving to PostgreSQL.
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50 text-sm">
              <div className="p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Category &amp; Platform</p>
                  <p className="font-semibold text-slate-950">
                    {projectType}
                    {projectType === 'Other' && customTypeLabel ? ` (${customTypeLabel})` : ''} ·{' '}
                    {preferredPlatform} · {usageType}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-violet-700 hover:underline"
                >
                  Edit
                </button>
              </div>

              <div className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Project Details</p>
                  <p className="font-semibold text-slate-950">
                    {projectName}
                    {businessName ? ` · ${businessName}` : ''}
                  </p>
                  {problemStatement && (
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold">Problem:</span> {problemStatement}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed">{detailedRequirements}</p>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Target Audience:</span> {targetUsers}
                  </p>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Features:</span> {mainFeatures.join(' · ')}
                  </p>
                  {designPreferences && (
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold">Design Preferences:</span> {designPreferences}
                    </p>
                  )}
                  {referenceUrl && (
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold">Reference URL:</span> {referenceUrl}
                    </p>
                  )}
                  {additionalRequirements && (
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold">Additional Notes:</span>{' '}
                      {additionalRequirements}
                    </p>
                  )}
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Reference Files:</span>{' '}
                    {selectedFiles.length > 0
                      ? selectedFiles.map((f) => f.name).join(', ')
                      : 'None attached'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-violet-700 hover:underline shrink-0"
                >
                  Edit
                </button>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Budget Range</p>
                    <p className="font-mono text-sm font-semibold text-slate-950 tabular-nums">
                      {budget}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStep(3)}
                    className="text-xs font-semibold text-violet-700 hover:underline"
                  >
                    Edit
                  </button>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Timeline</p>
                    <p className="text-sm font-semibold text-slate-950">{timeline}</p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStep(4)}
                    className="text-xs font-semibold text-violet-700 hover:underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
          {step === 1 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep((prev) => Math.max(1, prev - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Project...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Submit Project Request</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
