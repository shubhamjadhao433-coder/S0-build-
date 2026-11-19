import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { SERVICES_LIST } from '../../data/platformData';
import { AppRoute } from '../../types/platform';

interface CtaContactSectionProps {
  preselectedService: string;
  onNavigateRoute: (route: AppRoute) => void;
}

interface InquiryFormState {
  fullName: string;
  email: string;
  mobile: string;
  service: string;
  summary: string;
}

export function CtaContactSection({
  preselectedService,
  onNavigateRoute,
}: CtaContactSectionProps) {
  const [formState, setFormState] = useState<InquiryFormState>({
    fullName: '',
    email: '',
    mobile: '',
    service: preselectedService || SERVICES_LIST[0].title,
    summary: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof InquiryFormState, string>>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  useEffect(() => {
    if (preselectedService) {
      setFormState((prev) => ({ ...prev, service: preselectedService }));
    }
  }, [preselectedService]);

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof InquiryFormState, string>> = {};
    if (!formState.fullName.trim()) {
      nextErrors.fullName = 'Please enter your name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (formState.mobile.trim().length < 7) {
      nextErrors.mobile = 'Please enter a valid mobile number.';
    }
    if (formState.summary.trim().length < 15) {
      nextErrors.summary = 'Please share a brief overview (at least 15 characters).';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    setPreviewSubmitted(true);
  };

  const handleReset = () => {
    setPreviewSubmitted(false);
    setFormState({
      fullName: '',
      email: '',
      mobile: '',
      service: preselectedService || SERVICES_LIST[0].title,
      summary: '',
    });
    setErrors({});
  };

  return (
    <section
      id="contact"
      className="bg-slate-50 text-slate-900 py-20 lg:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#050814] text-white border border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* CTA Editorial Side */}
          <div className="lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between bg-gradient-to-br from-[#0A1028] via-[#070B1C] to-[#050814] border-b lg:border-b-0 lg:border-r border-white/10 space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-semibold text-violet-300">Start Your Project</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Have an Idea? Let&apos;s Build It Together.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Share what you want to create—whether a mobile app, SaaS platform, business
                automation workflow, or custom web application. Our team reviews requirements and
                prepares a clear quotation.
              </p>
            </div>

            <div className="space-y-4 pt-6 border-t border-white/10">
              <p className="text-sm font-medium text-slate-200">
                Prefer to inspect the client onboarding flow?
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateRoute('register')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0"
                >
                  <span>Create Account UI</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('role-architecture')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-200 rounded-lg border border-white/15 hover:border-white/30 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Role Blueprint</span>
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Contact / Project Intake Preview Form */}
          <div className="lg:col-span-7 p-8 sm:p-12 bg-white text-slate-900">
            {previewSubmitted ? (
              <div className="h-full flex flex-col justify-center space-y-5 py-6">
                <div className="w-12 h-12 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-2xl font-bold text-slate-950">
                    Project Brief Validated (Phase 1 UI Preview)
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Thank you, <span className="font-semibold text-slate-900">{formState.fullName}</span>.
                    Your inquiry for <span className="font-semibold text-slate-900">{formState.service}</span>{' '}
                    passed frontend validation.
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-3 text-xs sm:text-sm text-slate-600">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <p>
                    Phase 1 Notice: No data was transmitted or saved to a server. Live inquiry
                    submission and quotation workflows will be connected in backend phases.
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg bg-slate-900 hover:bg-slate-800 transition-colors"
                  >
                    Draft Another Brief
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <h3 className="font-display text-xl font-semibold text-slate-950">
                    Project Inquiry Brief
                  </h3>
                  <span className="text-xs font-medium text-slate-500">
                    Phase 1 UI Form Preview
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={formState.fullName}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, fullName: e.target.value }));
                        if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                      }}
                      placeholder="Alex Morgan"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent"
                    />
                    {errors.fullName && (
                      <p className="text-xs text-red-600">{errors.fullName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700">
                      Work Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={formState.email}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, email: e.target.value }));
                        if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      placeholder="alex@company.example"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent"
                    />
                    {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="contact-mobile" className="block text-xs font-semibold text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      id="contact-mobile"
                      type="tel"
                      value={formState.mobile}
                      onChange={(e) => {
                        setFormState((prev) => ({ ...prev, mobile: e.target.value }));
                        if (errors.mobile) setErrors((prev) => ({ ...prev, mobile: undefined }));
                      }}
                      placeholder="+1 (555) 019-2834"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent"
                    />
                    {errors.mobile && <p className="text-xs text-red-600">{errors.mobile}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-service" className="block text-xs font-semibold text-slate-700">
                      Service Required
                    </label>
                    <select
                      id="contact-service"
                      value={formState.service}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, service: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent"
                    >
                      {SERVICES_LIST.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-summary" className="block text-xs font-semibold text-slate-700">
                    Project Idea &amp; Objectives
                  </label>
                  <textarea
                    id="contact-summary"
                    rows={3}
                    value={formState.summary}
                    onChange={(e) => {
                      setFormState((prev) => ({ ...prev, summary: e.target.value }));
                      if (errors.summary) setErrors((prev) => ({ ...prev, summary: undefined }));
                    }}
                    placeholder="Briefly describe the product you want to build, target users, and timeline..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent resize-none"
                  />
                  {errors.summary && <p className="text-xs text-red-600">{errors.summary}</p>}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-slate-500">
                    UI demonstration only — no backend submission in Phase 1.
                  </p>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0"
                  >
                    <span>Preview Brief Validation</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
