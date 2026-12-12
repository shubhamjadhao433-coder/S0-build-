<div align="center">

# S0 BUILD

**Your Vision. We Build.**

Custom software engineering platform for submitting project requirements, managing quotations, assigning developers, tracking delivery milestones, exchanging private files, and resolving customer support tickets.

![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-SPA-646CFF?style=flat-square&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-API_Server-111827?style=flat-square&logo=express&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Auth-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Role-Based Workspaces](#role-based-workspaces)
- [Project Lifecycle](#project-lifecycle)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
- [Supabase Database & Storage Setup](#supabase-database--storage-setup)
- [Admin Provisioning](#admin-provisioning)
- [API Endpoints](#api-endpoints)
- [Scripts & Testing](#scripts--testing)
- [Security Architecture](#security-architecture)

---

## Overview

S0 BUILD connects clients looking to build mobile apps, web platforms, SaaS products, and internal business tools with an engineering team through a unified workflow:

1. **Customers** register, submit structured project briefs (including reference files), review quotations, approve scopes, communicate with the build team, track payments, and open support tickets.
2. **Administrators** review incoming requests, manage team assignments, issue versioned quotations, log payments, update project stages, respond to support threads, and manage account roles/status.
3. **Developers** access strictly their assigned projects, view requirements and reference assets, publish progress updates, upload deliverables, and advance active build stages.

---

## Role-Based Workspaces

Role resolution is enforced authoritatively from PostgreSQL (`public.profiles.role`), Express middleware (`requireSupabaseAuth`, `requireRole`), and Supabase Row Level Security (RLS):

| Role | Route | Capabilities |
| --- | --- | --- |
| **Customer** | `#customer-dashboard` | Submit projects (`create_project_request` RPC), upload private files (`project-files` bucket), approve/reject quotations, send messages, view notifications/payments, create support tickets |
| **Developer** | `#developer-dashboard` | View assigned projects only, read requirements & files, post progress messages, upload deliverables, update status (`APPROVED` → `DEVELOPMENT` → `TESTING` → `COMPLETED`) |
| **Admin** | `#admin-dashboard` | Full workspace overview, assign developers/managers, issue quotations, update project status, manage user roles & active status, record payments, reply to tickets |

---

## Project Lifecycle

```text
REQUEST_SUBMITTED ──▶ UNDER_REVIEW ──▶ REQUIREMENT_DISCUSSION ──▶ QUOTATION_SENT
                                                                         │
                                                                         ▼
COMPLETED ◀── TESTING ◀── DEVELOPMENT ◀── APPROVED (Customer accepts quotation)
```

*(Admins may also transition pre-completion requests to `REJECTED` when declined.)*

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Motion
- **Server:** Express (`server.ts`) serving both `/api/*` endpoints and Vite/static SPA assets on port `3000`
- **Backend Services:** Supabase PostgreSQL, Supabase Auth, Supabase Storage (private bucket), PL/pgSQL RPCs & triggers
- **Testing:** Node.js built-in test runner (`node:test`) executed via `tsx`

---

## Repository Structure

```text
.
├── server.ts                            # Express API server & Vite/static SPA host
├── index.html                           # Application HTML entry point
├── package.json                         # Dependencies & npm scripts
├── .env.example                         # Required environment variable template
├── src/
│   ├── App.tsx                          # Client router & role-guarded dashboard views
│   ├── context/AuthContext.tsx          # Supabase session lifecycle & profile hydration
│   ├── lib/
│   │   ├── supabase.ts                  # Browser Supabase client initialization
│   │   ├── validation.ts                # Email, mobile, URL, file, and status validators
│   │   └── authDiagnostics.ts           # Dev-only console session inspection utility
│   ├── services/
│   │   └── supabaseDataService.ts       # RPC calls, signed storage uploads/downloads, queries
│   ├── pages/                           # Landing, Login, Register, Password Reset, Dashboards
│   └── components/
│       ├── auth/                        # Shared authentication layout
│       ├── common/                      # Navbar, Footer, Legal modal
│       └── dashboard/                   # Customer, Admin & Developer workspace modules
├── supabase/migrations/
│   ├── 001_initial_schema.sql           # Core 8 tables, enums, sequences & triggers
│   ├── 002_rls_policies.sql             # RLS policies, role-escalation prevention & RPCs
│   ├── 003_storage_setup.sql            # Private `project-files` bucket & storage RLS
│   └── 004_admin_developer_workflow.sql # Notifications, ticket threads, payments & extra fields
├── scripts/
│   └── provision-admin.ts               # Env-driven Admin provisioning CLI script
└── tests/
    └── backend_and_validation.test.ts   # Unit, migration, security audit & API guard tests
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- **npm** (or Bun)
- A **Supabase** project with SQL Editor access

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
```

### 2. Configure Environment

Create a `.env` file from `.env.example` (note: `.env*` is gitignored):

```env
# Public client configuration (safe for browser bundle; guarded by RLS)
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-anon-public-key"

# Server-only configuration (never expose service_role key to the client)
SUPABASE_URL="https://your-project-ref.supabase.co"
SUPABASE_ANON_KEY="your-supabase-anon-public-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-secret-key"
```

### 3. Run Locally

```bash
npm run dev
```

The app and API server run together on `http://localhost:3000`.

---

## Supabase Database & Storage Setup

Apply the SQL migrations in `supabase/migrations/` in exact numeric order via the Supabase **SQL Editor**:

| Migration | Purpose |
| --- | --- |
| `001_initial_schema.sql` | Creates core tables (`profiles`, `projects`, `project_requirements`, `quotations`, `project_messages`, `support_tickets`, `project_files`, `project_activity`), custom enums, and code sequences (`PRJ-`, `QT-`, `TKT-`) |
| `002_rls_policies.sql` | Enables RLS across all 8 tables, creates `handle_new_user` (`CUSTOMER` default), `prevent_role_escalation`, `create_project_request`, and quotation approval RPCs |
| `003_storage_setup.sql` | Creates the private `project-files` bucket (10 MB max upload) and scoped storage object policies |
| `004_admin_developer_workflow.sql` | Adds `notifications`, `support_ticket_messages`, `payment_records`, `profiles.is_active`, extended intake/quotation columns, and assigned-developer file upload policies |

---

## Admin Provisioning

Public signups are always assigned the `CUSTOMER` role by the database trigger. When zero `ADMIN` profiles exist in `public.profiles`, you can provision the initial Admin via either:

1. **In-App First-Time Setup (`#login`):** Appears automatically only when no `ADMIN` exists in `public.profiles`, then locks permanently with `403 Forbidden` once an Admin is configured.
2. **CLI Script (environment variables only):**
   ```bash
   ADMIN_PROVISION_EMAIL="admin@company.example" \
   ADMIN_PROVISION_PASSWORD="your-strong-password" \
   ADMIN_PROVISION_NAME="Platform Administrator" \
   npx tsx scripts/provision-admin.ts
   ```

Subsequent role promotions (`CUSTOMER` ↔ `DEVELOPER` ↔ `ADMIN`) can be performed by an authenticated Admin from the **Admin Dashboard** (`PATCH /api/admin/users/:id/role`).

---

## API Endpoints

<details>
<summary><strong>Public & Auth Endpoints</strong></summary>

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health & Supabase configuration status |
| `GET` | `/api/public-config` | Public | Safe public Supabase URL & anon key |
| `GET` | `/api/auth/me` | Bearer JWT | Authoritative authenticated user profile & role |
| `GET` | `/api/auth/admin-setup-status` | Public | Checks if initial Admin provisioning is needed |
| `POST` | `/api/auth/first-time-admin-setup` | Locked after 1st Admin | One-time Admin account provisioning |
| `POST` | `/api/auth/validate-signup-mobile` | Public | Checks mobile uniqueness prior to signup |
| `POST` | `/api/auth/login-with-mobile` | Public | Mobile + password login verified via Supabase Auth |

</details>

<details>
<summary><strong>Customer, Shared & Developer Endpoints</strong></summary>

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/customer/projects` | `CUSTOMER`, `ADMIN` | List customer's projects & requirements |
| `PATCH` | `/api/projects/:id/extended-fields` | Owner / `ADMIN` | Save extended project intake fields |
| `GET` | `/api/notifications` | Authenticated | Fetch user notifications |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark a notification as read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all notifications as read |
| `GET` | `/api/tickets/:id/messages` | Owner / `ADMIN` | Load support ticket reply thread |
| `POST` | `/api/tickets/:id/messages` | Owner / `ADMIN` | Post reply to a support ticket |
| `GET` | `/api/payments` | Owner / `ADMIN` | Fetch payment records |
| `GET` | `/api/developer/projects` | `DEVELOPER`, `ADMIN` | Fetch assigned projects |
| `GET` | `/api/developer/workspace` | `DEVELOPER`, `ADMIN` | Load assigned project workspace data |
| `PATCH` | `/api/developer/projects/:id/progress` | `DEVELOPER`, `ADMIN` | Update build status & progress notes |

</details>

<details>
<summary><strong>Admin Endpoints (<code>ADMIN</code> Role Required)</strong></summary>

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/admin/overview` | Aggregated users, projects, quotations, files, tickets, activity & payments |
| `GET` | `/api/admin/projects` | List all projects with requirements |
| `PATCH` | `/api/admin/projects/:id` | Update project status, notes & assignments |
| `PATCH` | `/api/admin/projects/:id/assign` | Assign manager & developer |
| `POST` | `/api/admin/quotations` | Create & issue a versioned project quotation |
| `PATCH` | `/api/admin/users/:id/status` | Activate or deactivate a user account |
| `PATCH` | `/api/admin/users/:id/role` | Update user role (`CUSTOMER`, `DEVELOPER`, `ADMIN`) |
| `PATCH` | `/api/admin/tickets/:id` | Update support ticket status & post admin reply |
| `POST` | `/api/admin/payments` | Record a customer payment entry |

</details>

---

## Scripts & Testing

| Script | Command | Description |
| --- | --- | --- |
| Development | `npm run dev` | Start Express + Vite dev server on port `3000` |
| Type Check | `npm run lint` | Run `tsc --noEmit` across the project |
| Production Build | `npm run build` | Bundle client assets into `dist/` |
| Production Server | `npm start` | Serve built assets + API via Express |
| Automated Tests | `npx tsx --test tests/backend_and_validation.test.ts` | Run validation, migration, security scan, and API auth tests |

---

## Security Architecture

- **Strict Key Separation:** `SUPABASE_SERVICE_ROLE_KEY` is used exclusively on the backend (`server.ts`, `scripts/provision-admin.ts`) and verified absent from `src/` and `/api/public-config`.
- **Database-Enforced Authorization:** Every table uses PostgreSQL RLS plus the `prevent_role_escalation` trigger, preventing privilege escalation even via direct Supabase client requests.
- **No Client-Side Auth Bypass:** Every protected Express route verifies the Supabase Bearer JWT via `auth.getUser(token)` and checks `public.profiles.role` and `is_active` directly on the server.
- **Private File Storage:** Project reference files and deliverables reside in a private Supabase Storage bucket (`project-files`) accessible only via short-lived signed URLs to authorized project participants and admins.
