import {
  BudgetTierOption,
  ProjectTypeOption,
  TimelineOption,
} from '../types/platform';

export const PROJECT_TYPE_OPTIONS: {
  value: ProjectTypeOption;
  description: string;
}[] = [
  {
    value: 'Mobile Application',
    description: 'Native or cross-platform iOS & Android application.',
  },
  {
    value: 'Website Development',
    description: 'High-contrast corporate, marketing, or informational site.',
  },
  {
    value: 'E-commerce Website',
    description: 'Online storefront with catalog, cart, and order workflows.',
  },
  {
    value: 'SaaS Platform',
    description: 'Multi-tenant subscription web software with user workspaces.',
  },
  {
    value: 'Business Management Software',
    description: 'Internal CRM, ERP, inventory, or billing automation system.',
  },
  {
    value: 'Custom Software',
    description: 'Tailored engineering solution built around specific rules.',
  },
  {
    value: 'Other',
    description: 'Specialized integration, prototype, or advisory build.',
  },
];

export const BUDGET_TIER_OPTIONS: {
  value: BudgetTierOption;
  note: string;
}[] = [
  { value: 'Below ₹5,000', note: 'Compact landing or small scope adjustment' },
  { value: '₹5,000–₹15,000', note: 'Focused single-page or starter web presence' },
  { value: '₹15,000–₹30,000', note: 'Multi-page website or early MVP UI' },
  { value: '₹30,000–₹50,000', note: 'Custom web portal or starter mobile build' },
  { value: '₹50,000–₹1,00,000', note: 'Full-featured app or business workflow suite' },
  { value: 'Above ₹1,00,000', note: 'Multi-tenant SaaS or enterprise software platform' },
  { value: 'Need Consultation', note: 'Prefer S0 BUILD team estimate after discovery' },
];

export const TIMELINE_OPTIONS: {
  value: TimelineOption;
  note: string;
}[] = [
  { value: 'Urgent', note: 'Accelerated discovery and rapid sprint kickoff' },
  { value: '1–2 Weeks', note: 'Focused compact deliverable or fast prototype' },
  { value: '1 Month', note: 'Standard single-release web or business tool' },
  { value: '2–3 Months', note: 'Comprehensive mobile, SaaS, or custom platform' },
  { value: 'Flexible', note: 'Milestone pacing aligned with business readiness' },
];
