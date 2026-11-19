-- S0 BUILD — Phase 3 Migration 001: Initial PostgreSQL Schema
-- Tables: profiles, projects, project_requirements, quotations,
--         project_messages, support_tickets, project_files, project_activity

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Custom Enum Types
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('CUSTOMER', 'ADMIN', 'DEVELOPER');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'project_status') THEN
    CREATE TYPE public.project_status AS ENUM (
      'REQUEST_SUBMITTED',
      'UNDER_REVIEW',
      'REQUIREMENT_DISCUSSION',
      'QUOTATION_SENT',
      'APPROVED',
      'DEVELOPMENT',
      'TESTING',
      'COMPLETED',
      'REJECTED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'quotation_status') THEN
    CREATE TYPE public.quotation_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_priority') THEN
    CREATE TYPE public.ticket_priority AS ENUM ('NORMAL', 'HIGH', 'URGENT');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_status') THEN
    CREATE TYPE public.ticket_status AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED');
  END IF;
END $$;

-- ============================================================================
-- 2. Timestamp & Human-Readable Code Sequences
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE SEQUENCE IF NOT EXISTS public.project_code_seq START 1001;
CREATE SEQUENCE IF NOT EXISTS public.quotation_code_seq START 2001;
CREATE SEQUENCE IF NOT EXISTS public.ticket_code_seq START 3001;

-- ============================================================================
-- 3. Core Tables
-- ============================================================================

-- 3.1 profiles (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  mobile_number text NOT NULL DEFAULT '',
  business_name text,
  city text,
  role public.user_role NOT NULL DEFAULT 'CUSTOMER',
  email_notifications boolean NOT NULL DEFAULT true,
  milestone_updates boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_code text NOT NULL UNIQUE DEFAULT ('PRJ-' || to_char(now(), 'YYYY') || '-' || nextval('public.project_code_seq')::text),
  customer_id uuid NOT NULL CONSTRAINT projects_customer_id_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_manager_id uuid CONSTRAINT projects_assigned_manager_id_fkey REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_developer_id uuid CONSTRAINT projects_assigned_developer_id_fkey REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) >= 3),
  business_name text,
  project_type text NOT NULL,
  custom_type_label text,
  budget_range text NOT NULL,
  timeline text NOT NULL,
  target_window text,
  status public.project_status NOT NULL DEFAULT 'REQUEST_SUBMITTED',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 project_requirements (1:1 with projects)
CREATE TABLE IF NOT EXISTS public.project_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE CONSTRAINT project_requirements_project_id_fkey REFERENCES public.projects(id) ON DELETE CASCADE,
  detailed_requirements text NOT NULL CHECK (char_length(trim(detailed_requirements)) >= 20),
  main_features text[] NOT NULL DEFAULT '{}',
  target_users text NOT NULL CHECK (char_length(trim(target_users)) >= 2),
  reference_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 quotations
CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_code text NOT NULL UNIQUE DEFAULT ('QT-' || to_char(now(), 'YYYY') || '-' || nextval('public.quotation_code_seq')::text),
  project_id uuid NOT NULL CONSTRAINT quotations_project_id_fkey REFERENCES public.projects(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL CONSTRAINT quotations_customer_id_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
  issued_by uuid CONSTRAINT quotations_issued_by_fkey REFERENCES public.profiles(id) ON DELETE SET NULL,
  proposed_price_inr numeric(12, 2) NOT NULL CHECK (proposed_price_inr >= 0),
  estimated_delivery text NOT NULL,
  scope_summary text NOT NULL CHECK (char_length(trim(scope_summary)) >= 5),
  status public.quotation_status NOT NULL DEFAULT 'PENDING',
  rejection_reason text,
  issued_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 project_messages
CREATE TABLE IF NOT EXISTS public.project_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL CONSTRAINT project_messages_project_id_fkey REFERENCES public.projects(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL CONSTRAINT project_messages_sender_id_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.6 support_tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code text NOT NULL UNIQUE DEFAULT ('SUP-' || to_char(now(), 'YYYY') || '-' || nextval('public.ticket_code_seq')::text),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  subject text NOT NULL CHECK (char_length(trim(subject)) >= 5),
  description text NOT NULL CHECK (char_length(trim(description)) >= 15),
  priority public.ticket_priority NOT NULL DEFAULT 'NORMAL',
  status public.ticket_status NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.7 project_files (metadata referencing private Supabase Storage objects)
CREATE TABLE IF NOT EXISTS public.project_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_bucket text NOT NULL DEFAULT 'project-files',
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.8 project_activity (immutable audit trail per project)
CREATE TABLE IF NOT EXISTS public.project_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. Updated-At Triggers
-- ============================================================================

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_project_requirements_updated_at ON public.project_requirements;
CREATE TRIGGER trg_project_requirements_updated_at
  BEFORE UPDATE ON public.project_requirements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quotations_updated_at ON public.quotations;
CREATE TRIGGER trg_quotations_updated_at
  BEFORE UPDATE ON public.quotations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_project_messages_updated_at ON public.project_messages;
CREATE TRIGGER trg_project_messages_updated_at
  BEFORE UPDATE ON public.project_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_project_files_updated_at ON public.project_files;
CREATE TRIGGER trg_project_files_updated_at
  BEFORE UPDATE ON public.project_files
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_project_activity_updated_at ON public.project_activity;
CREATE TRIGGER trg_project_activity_updated_at
  BEFORE UPDATE ON public.project_activity
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. Performance & Query Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_projects_customer_status ON public.projects(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_projects_developer ON public.projects(assigned_developer_id);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON public.projects(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotations_project ON public.quotations(project_id);
CREATE INDEX IF NOT EXISTS idx_quotations_customer_status ON public.quotations(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_project_messages_project_created ON public.project_messages(project_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_customer_status ON public.support_tickets(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_project_files_project ON public.project_files(project_id);
CREATE INDEX IF NOT EXISTS idx_project_activity_project_created ON public.project_activity(project_id, created_at DESC);
