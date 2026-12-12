# S0 BUILD

**Your Vision. We Build.** — A custom software development platform for submitting project requirements, preparing and approving quotations, assigning developers, tracking build milestones, managing private reference files, and handling customer support.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Backend:** Express (`server.ts`) running on port `3000` with Vite middleware in development
- **Database, Auth & Storage:** Supabase (PostgreSQL, Row Level Security, Supabase Auth, Private Storage Bucket)
- **Testing:** Node.js native test runner (`node:test` via `tsx`)

---

## Key Features

### Role-Based Workspaces & Access Control
Authentication and role resolution are enforced server-side (`server.ts`) and via PostgreSQL Row Level Security (RLS), backed by `public.profiles`:

- **Customer (`#customer-dashboard`):**
  - Register, sign in with email or mobile number, reset password, and persist sessions across reloads.
  - Submit multi-step project requests (`create_project_request` RPC), upload private reference files, review quotations, approve scopes, message the team, view payments/notifications, and raise support tickets.
- **Developer (`#developer-dashboard`):**
  - View strictly assigned projects only, review requirements and files, post build updates, upload project deliverables, and transition active project stages (`APPROVED` → `DEVELOPMENT` → `TESTING` → `COMPLETED`).
- **Admin (`#admin-dashboard`):**
  - Manage incoming project requests, assign managers and developers, issue quotations, update workflow statuses, record customer payments, respond to support tickets, and manage user roles and account activation status.

---

## Project Structure

```text
.
├── server.ts                          # Express API server + Vite dev/production entry point
├── src/
│   ├── App.tsx                        # Hash/path router and role-based dashboard guards
│   ├── context/AuthContext.tsx        # Supabase session & authoritative profile state
│   ├── lib/
│   │   ├── supabase.ts                # Public Supabase client initialization
│   │   ├── validation.ts              # Input, file, role, and workflow transition validators
│   │   └── authDiagnostics.ts         # Dev-only session state diagnostic logger
│   ├── services/
│   │   └── supabaseDataService.ts     # Supabase RPC, storage, and query helpers
│   ├── pages/                         # Landing, Login, Register, Password Reset, Dashboards
│   └── components/
│       ├── auth/                      # Auth layout
│       ├── common/                    # Navbar, Footer, Legal modal
│       └── dashboard/                 # Customer, Admin, and Developer workspace views
├── supabase/migrations/
│   ├── 001_initial_schema.sql         # Core 8 tables, sequences, and triggers
│   ├── 002_rls_policies.sql           # RLS policies, role escalation guards, RPCs
│   ├── 003_storage_setup.sql          # Private `project-files` storage bucket & policies
│   └── 004_admin_developer_workflow.sql # Notifications, support messages, payments & extended fields
├── scripts/
│   └── provision-admin.ts             # Env-based CLI to provision an Admin account
└── tests/
    └── backend_and_validation.test.ts # Validation, migration, security, and API tests
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your Supabase credentials:

```env
# Public Supabase Client Configuration (safe for browser; protected by RLS)
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-anon-public-key"

# Server-Side Supabase Configuration (never expose service role keys to the browser)
SUPABASE_URL="https://your-project-ref.supabase.co"
SUPABASE_ANON_KEY="your-supabase-anon-public-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-secret-key"
```

### 3. Apply Supabase SQL Migrations

Run the migration files in `supabase/migrations/` in order using the Supabase SQL Editor (or Supabase CLI):

1. `001_initial_schema.sql` — Core tables (`profiles`, `projects`, `project_requirements`, `quotations`, `project_messages`, `support_tickets`, `project_files`, `project_activity`)
2. `002_rls_policies.sql` — Row Level Security policies, signup trigger (`CUSTOMER` default), `prevent_role_escalation`, and `create_project_request` / quotation approval RPCs
3. `003_storage_setup.sql` — Private `project-files` storage bucket (10 MB limit) and access policies
4. `004_admin_developer_workflow.sql` — Additive workflow tables (`notifications`, `support_ticket_messages`, `payment_records`) and extended project/profile/quotation columns

### 4. Provision Initial Admin Account

If no `ADMIN` exists in `public.profiles`, initialize one using either:
- **In-App First-Time Setup:** Displayed conditionally on `#login` only when zero `ADMIN` profiles exist (locks automatically with `403 Forbidden` once an Admin is created), **or**
- **CLI Script (via environment variables):**
  ```bash
  ADMIN_PROVISION_EMAIL="admin@company.example" \
  ADMIN_PROVISION_PASSWORD="your-strong-password" \
  npx tsx scripts/provision-admin.ts
  ```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite development server on port `3000` |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm start` | Starts the Express server in production mode |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npx tsx --test tests/backend_and_validation.test.ts` | Runs validation, migration, security, and API endpoint tests |

---

## Security Notes

- `SUPABASE_SERVICE_ROLE_KEY` is strictly confined to server-side code (`server.ts` and `scripts/provision-admin.ts`) and is never bundled into `src/` or returned by `/api/public-config`.
- Public signup always provisions the `CUSTOMER` role via PostgreSQL trigger and validates mobile uniqueness via `POST /api/auth/validate-signup-mobile`.
- Mobile-number sign-in resolves registered numbers server-side via `POST /api/auth/login-with-mobile` and authenticates credentials directly with Supabase Auth.
- Protected Express endpoints verify Bearer JWTs and authoritative `public.profiles.role` values on every request.
