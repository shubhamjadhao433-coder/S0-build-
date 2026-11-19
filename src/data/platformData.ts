import {
  LegalDocumentContent,
  PortfolioProject,
  ProcessStep,
  RoleBlueprint,
  ServiceItem,
  WhyChooseItem,
} from '../types/platform';

export const SERVICES_LIST: ServiceItem[] = [
  {
    id: 'mobile-app-development',
    index: '01',
    title: 'Mobile App Development',
    summary:
      'Native and cross-platform iOS and Android applications engineered for responsiveness, offline resilience, and seamless release cycles.',
    deliverables: ['iOS & Android Builds', 'API Integration', 'Store Release Prep'],
    engagementScope: 'Consumer & Enterprise Mobile',
    featured: true,
  },
  {
    id: 'website-development',
    index: '02',
    title: 'Website Development',
    summary:
      'Fast, accessible, conversion-focused corporate websites and web portals crafted with clean semantic markup and modern frontend architecture.',
    deliverables: ['Responsive Frontend', 'CMS & Content Models', 'Technical SEO Ready'],
    engagementScope: 'Marketing & Web Portals',
  },
  {
    id: 'custom-software-development',
    index: '03',
    title: 'Custom Software Development',
    summary:
      'Tailored internal tools, client portals, and domain-specific software built around your exact operational rules rather than off-the-shelf workarounds.',
    deliverables: ['System Architecture', 'Role-Based Access', 'Database Modeling'],
    engagementScope: 'Bespoke Business Systems',
  },
  {
    id: 'saas-product-development',
    index: '04',
    title: 'SaaS Product Development',
    summary:
      'End-to-end multi-tenant software platforms designed for recurring subscription workflows, tenant isolation, and clean product iteration.',
    deliverables: ['Multi-Tenant UI', 'Subscription Flows', 'Scalable API Layer'],
    engagementScope: 'Founders & Product Teams',
    featured: true,
  },
  {
    id: 'business-automation',
    index: '05',
    title: 'Business Automation',
    summary:
      'Automated data pipelines, approval queues, and system integrations that remove repetitive manual handoffs across departments.',
    deliverables: ['Workflow Orchestration', 'Third-Party Sync', 'Audit Trails'],
    engagementScope: 'Operations & Integrations',
  },
  {
    id: 'ui-ux-design',
    index: '06',
    title: 'UI/UX Design',
    summary:
      'Structured design systems, interactive wireframes, and high-contrast interfaces validated before a single line of production code is written.',
    deliverables: ['Design Systems', 'User Flow Mapping', 'Interactive Prototypes'],
    engagementScope: 'Product Discovery & Craft',
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    stepNumber: '01',
    title: 'Share Your Idea',
    shortLabel: 'Share Idea',
    description:
      'Submit your project goals, target users, and core problem statement through a structured intake brief.',
    customerRole: 'Outline business goals, target platforms, and desired launch timeframe.',
    teamRole: 'Review initial scope notes and assign an engineering lead for discovery.',
    outputArtifact: 'Structured Project Brief',
  },
  {
    stepNumber: '02',
    title: 'Discuss Requirements',
    shortLabel: 'Requirements',
    description:
      'Collaborate directly with our technical analysts to refine user journeys, integrations, and security constraints.',
    customerRole: 'Clarify operational priorities, edge cases, and stakeholder expectations.',
    teamRole: 'Map technical architecture, role permissions, and milestone dependencies.',
    outputArtifact: 'Functional Specification Document',
  },
  {
    stepNumber: '03',
    title: 'Get Your Quotation',
    shortLabel: 'Quotation',
    description:
      'Receive a transparent, itemized quotation detailing scope boundaries, milestone schedule, and engineering cost.',
    customerRole: 'Review phase breakdown, timeline options, and approve the engagement.',
    teamRole: 'Provide fixed or milestone-based pricing with clear deliverable definitions.',
    outputArtifact: 'Itemized Proposal & Schedule',
  },
  {
    stepNumber: '04',
    title: 'Development Begins',
    shortLabel: 'Development',
    description:
      'Dedicated UI/UX designers and software engineers build your product in structured sprints with staging previews.',
    customerRole: 'Inspect sprint builds and share feedback during scheduled checkpoints.',
    teamRole: 'Execute frontend, backend, and integration milestones with clean code reviews.',
    outputArtifact: 'Iterative Staging Releases',
  },
  {
    stepNumber: '05',
    title: 'Testing & Quality Check',
    shortLabel: 'QA Testing',
    description:
      'Comprehensive functional testing, cross-device responsiveness checks, and security verification prior to release.',
    customerRole: 'Complete user acceptance walkthroughs against the agreed specification.',
    teamRole: 'Verify edge cases, performance budgets, accessibility, and build stability.',
    outputArtifact: 'QA Verification Checklist',
  },
  {
    stepNumber: '06',
    title: 'Final Delivery',
    shortLabel: 'Delivery',
    description:
      'Clean production deployment, source documentation handover, and optional ongoing maintenance coverage.',
    customerRole: 'Receive production credentials, documentation, and team onboarding.',
    teamRole: 'Deploy live environment and transition to structured post-launch support.',
    outputArtifact: 'Production Launch & Handover',
  },
];

export const WHY_CHOOSE_ITEMS: WhyChooseItem[] = [
  {
    index: '01',
    title: 'Transparent Communication',
    description:
      'Every milestone, technical trade-off, and scope adjustment is documented in plain language with regular review checkpoints.',
    practiceNote: 'Direct access to engineering leads without opaque account layers.',
  },
  {
    index: '02',
    title: 'Custom Solutions',
    description:
      'We architect software around your actual workflows and domain constraints instead of forcing rigid templates onto your business.',
    practiceNote: 'Modular TypeScript and cloud-ready foundations tailored to your roadmap.',
  },
  {
    index: '03',
    title: 'Structured Development',
    description:
      'From discovery and quotation through QA verification, every build follows repeatable engineering stages and clear acceptance criteria.',
    practiceNote: 'Six-stage delivery pipeline designed for predictable releases.',
  },
  {
    index: '04',
    title: 'Ongoing Support',
    description:
      'Launch is the beginning of product maturity. We remain available for iteration cycles, dependency maintenance, and feature expansion.',
    practiceNote: 'Clean documentation and maintainable codebases built for long-term ownership.',
  },
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'sample-pulseledger',
    title: 'PulseLedger Mobile',
    category: 'mobile',
    categoryLabel: 'Mobile App Development',
    sampleLabel: 'Sample Concept · Demo Showcase',
    summary:
      'A cross-platform mobile expense and cash-flow companion concept designed for distributed operations teams.',
    architectureNote:
      'Demonstrates multi-currency summary views, offline-first receipt capture flows, and biometric-ready authentication UI patterns.',
    capabilities: ['iOS & Android UI', 'Offline Queue UX', 'Role-Scoped Approvals'],
    imagePath: '/src/assets/images/portfolio_mobile_fintech_1795085079347.jpg',
    imageAlt: 'Minimalist smartphone displaying a dark-mode mobile finance concept interface',
  },
  {
    id: 'sample-vektorops',
    title: 'VektorOps Cloud',
    category: 'saas',
    categoryLabel: 'SaaS Product Development',
    sampleLabel: 'Sample Concept · Demo Showcase',
    summary:
      'A multi-tenant B2B project intake and client quotation workspace concept built for service organizations.',
    architectureNote:
      'Showcases structured requirement tracking, milestone quotation states, and clean dark-mode analytical layouts.',
    capabilities: ['Multi-Tenant Shell', 'Quotation Builder UI', 'Milestone Tracking'],
    imagePath: '/src/assets/images/portfolio_saas_platform_1795085078665.jpg',
    imageAlt: 'Studio monitor displaying a structured dark-mode SaaS operations interface',
  },
  {
    id: 'sample-atelier-web',
    title: 'Atelier Commerce Portal',
    category: 'web',
    categoryLabel: 'Website & Custom Software',
    sampleLabel: 'Sample Concept · Demo Showcase',
    summary:
      'A high-contrast architectural web storefront and B2B catalog ordering portal built for precision hardware teams.',
    architectureNote:
      'Demonstrates balanced light-mode editorial grids, rapid specification filtering, and quote-request checkout flows.',
    capabilities: ['Responsive Grid System', 'Specification Catalog', 'Quote Request Flow'],
    imagePath: '/src/assets/images/portfolio_commerce_web_1795085078255.jpg',
    imageAlt: 'Laptop on architectural concrete showing a clean light-mode web portal layout',
  },
  {
    id: 'sample-flowbridge',
    title: 'FlowBridge Automation Core',
    category: 'automation',
    categoryLabel: 'Business Automation',
    sampleLabel: 'Sample Concept · Demo Showcase',
    summary:
      'An internal intake routing and document-approval automation blueprint connecting sales inquiries to engineering estimation.',
    architectureNote:
      'Illustrates structured state transitions between Customer submission, Admin quotation, and Developer assignment.',
    capabilities: ['State Machine Routing', 'Audit Log Layout', 'Team Assignment'],
    imagePath: '/src/assets/images/hero_s0build_studio_1795085079599.jpg',
    imageAlt: 'Layered architectural glass modules representing automated software pipelines',
  },
];

export const ROLE_BLUEPRINTS: Record<'customer' | 'admin' | 'developer', RoleBlueprint> = {
  customer: {
    role: 'customer',
    title: 'Customer Workspace',
    subtitle: 'Client Intake, Quotations & Delivery Tracking',
    primaryResponsibility:
      'Submit new software project briefs, review requirement notes, approve itemized quotations, and inspect milestone deliverables.',
    plannedNavigation: [
      { label: 'Project Requests', description: 'Draft and submit new app, website, or SaaS briefs.' },
      { label: 'Quotations & Scope', description: 'Inspect itemized pricing proposals and milestone schedules.' },
      { label: 'Active Builds', description: 'Track sprint progress from Development through QA and Final Delivery.' },
      { label: 'Messages & Files', description: 'Centralized requirement clarifications with the S0 BUILD team.' },
    ],
    permissions: [
      'Create and edit own project requirement briefs',
      'Approve or request revisions on submitted quotations',
      'Review staging links and sign off on QA checkpoints',
    ],
    phaseOneNote:
      'Phase 1 UI Blueprint only. Authentication, live project records, and quotation persistence will be wired in subsequent phases.',
  },
  admin: {
    role: 'admin',
    title: 'Admin Console',
    subtitle: 'Requirement Triage, Quotations & Resource Allocation',
    primaryResponsibility:
      'Review incoming customer briefs, coordinate technical discovery, issue formal quotations, and assign engineering squads.',
    plannedNavigation: [
      { label: 'Intake Queue', description: 'Triage newly submitted customer ideas and schedule discovery.' },
      { label: 'Quotation Desk', description: 'Prepare, version, and publish itemized project estimates.' },
      { label: 'Developer Allocation', description: 'Assign engineers and UI/UX leads across active projects.' },
      { label: 'Client Directory', description: 'Manage organization contacts and active service engagements.' },
    ],
    permissions: [
      'View and triage all customer project requests',
      'Generate, update, and approve outgoing quotations',
      'Assign developer roles and oversee delivery milestones',
    ],
    phaseOneNote:
      'Phase 1 UI Blueprint only. Role enforcement and database administration controls are scoped for backend integration phases.',
  },
  developer: {
    role: 'developer',
    title: 'Developer Workbench',
    subtitle: 'Technical Specifications, Sprints & QA Handover',
    primaryResponsibility:
      'Access approved requirement specifications, update milestone engineering status, publish staging previews, and complete QA checklists.',
    plannedNavigation: [
      { label: 'Assigned Projects', description: 'View approved builds with locked requirement specifications.' },
      { label: 'Sprint Milestones', description: 'Update development status and attach staging release URLs.' },
      { label: 'QA Verification', description: 'Track pre-delivery test coverage and acceptance checklists.' },
      { label: 'Architecture Notes', description: 'Document technical decisions and final handover artifacts.' },
    ],
    permissions: [
      'Read approved specifications for assigned client projects',
      'Update engineering milestone progress and staging build notes',
      'Log QA verification results prior to final delivery',
    ],
    phaseOneNote:
      'Phase 1 UI Blueprint only. Live repository links and sprint state persistence are planned for future development phases.',
  },
};

export const LEGAL_DOCUMENTS: Record<'privacy' | 'terms', LegalDocumentContent> = {
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy (Phase 1 Preview)',
    updatedLabel: 'Draft Framework · Phase 1 UI',
    sections: [
      {
        heading: '1. Scope of This Preview',
        body: 'This application represents Phase 1 of the S0 BUILD frontend platform. No personal data entered into contact, login, or registration forms is transmitted to an external server or stored in a production database.',
      },
      {
        heading: '2. Planned Data Collection',
        body: 'In future production phases, S0 BUILD will collect only the project contact details (name, email address, mobile number, and project brief) necessary to analyze requirements, issue quotations, and deliver custom software.',
      },
      {
        heading: '3. Client Confidentiality',
        body: 'All ideas, technical specifications, and business workflows shared with S0 BUILD during requirement analysis are treated as strictly confidential.',
      },
    ],
  },
  terms: {
    id: 'terms',
    title: 'Terms of Service (Phase 1 Preview)',
    updatedLabel: 'Draft Framework · Phase 1 UI',
    sections: [
      {
        heading: '1. Platform Preview Status',
        body: 'S0 BUILD Phase 1 showcases the visual identity, service structure, workflow milestones, sample/demo portfolio concepts, and role-aware authentication UI architecture.',
      },
      {
        heading: '2. Quotations & Engagements',
        body: 'Formal software development engagements begin only after requirement discussion, itemized quotation approval, and mutually signed project scope agreements.',
      },
      {
        heading: '3. Sample Showcase Notice',
        body: 'Portfolio concepts displayed in Phase 1 are illustrative sample/demo projects demonstrating S0 BUILD capabilities and do not represent live third-party client endorsements.',
      },
    ],
  },
};
