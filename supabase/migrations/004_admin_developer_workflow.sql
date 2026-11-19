-- S0 BUILD — Phase 5 Migration 004: Admin, Developer, Notifications, Support Replies & Payment Records
-- Safe, additive, idempotent migration (does not drop tables or delete existing user data).

-- ============================================================================
-- 1. Extend Existing Tables With Phase 2–8 Workflow Columns
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS usage_type text,
  ADD COLUMN IF NOT EXISTS preferred_platform text,
  ADD COLUMN IF NOT EXISTS design_preferences text,
  ADD COLUMN IF NOT EXISTS problem_statement text,
  ADD COLUMN IF NOT EXISTS additional_requirements text,
  ADD COLUMN IF NOT EXISTS internal_notes text;

ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS deliverables text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- ============================================================================
-- 2. New Workflow Tables: notifications, support_ticket_messages, payment_records
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.payment_code_seq START 4001;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  event_type text NOT NULL DEFAULT 'GENERAL',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_code text NOT NULL UNIQUE DEFAULT ('PAY-' || to_char(now(), 'YYYY') || '-' || nextval('public.payment_code_seq')::text),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount_inr numeric(12, 2) NOT NULL CHECK (amount_inr > 0),
  payment_method text NOT NULL DEFAULT 'Bank Transfer / UPI',
  payment_reference text,
  payment_status text NOT NULL DEFAULT 'PAID' CHECK (payment_status IN ('PENDING', 'PARTIAL', 'PAID', 'REFUNDED')),
  notes text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Updated-at triggers
DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_ticket_messages_updated_at ON public.support_ticket_messages;
CREATE TRIGGER trg_support_ticket_messages_updated_at
  BEFORE UPDATE ON public.support_ticket_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payment_records_updated_at ON public.payment_records;
CREATE TRIGGER trg_payment_records_updated_at
  BEFORE UPDATE ON public.payment_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_created ON public.support_ticket_messages(ticket_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_payment_records_customer ON public.payment_records(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_records_project ON public.payment_records(project_id);

-- ============================================================================
-- 3. Strengthen Role & Account Status Integrity Trigger
-- ============================================================================

CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF current_user IN ('postgres', 'supabase_admin') OR auth.role() = 'service_role' THEN
      RETURN NEW;
    END IF;
    IF public.current_user_role() IS DISTINCT FROM 'ADMIN' THEN
      RAISE EXCEPTION 'Forbidden: Only authorized admins may modify account roles or activation status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. Enable RLS & Policies for New Tables + Assigned Developer File Uploads
-- ============================================================================

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;

-- notifications RLS
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'ADMIN')
  WITH CHECK (user_id = auth.uid() OR public.current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "notifications_insert_admin" ON public.notifications;
CREATE POLICY "notifications_insert_admin"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() = 'ADMIN');

-- support_ticket_messages RLS
DROP POLICY IF EXISTS "ticket_messages_select_policy" ON public.support_ticket_messages;
CREATE POLICY "ticket_messages_select_policy"
  ON public.support_ticket_messages FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'ADMIN'
    OR EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = support_ticket_messages.ticket_id
        AND t.customer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "ticket_messages_insert_policy" ON public.support_ticket_messages;
CREATE POLICY "ticket_messages_insert_policy"
  ON public.support_ticket_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      public.current_user_role() = 'ADMIN'
      OR EXISTS (
        SELECT 1 FROM public.support_tickets t
        WHERE t.id = support_ticket_messages.ticket_id
          AND t.customer_id = auth.uid()
      )
    )
  );

-- payment_records RLS (read by owning customer or admin; write by admin only)
DROP POLICY IF EXISTS "payment_records_select_policy" ON public.payment_records;
CREATE POLICY "payment_records_select_policy"
  ON public.payment_records FOR SELECT
  TO authenticated
  USING (customer_id = auth.uid() OR public.current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "payment_records_insert_admin" ON public.payment_records;
CREATE POLICY "payment_records_insert_admin"
  ON public.payment_records FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "payment_records_update_admin" ON public.payment_records;
CREATE POLICY "payment_records_update_admin"
  ON public.payment_records FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'ADMIN')
  WITH CHECK (public.current_user_role() = 'ADMIN');

-- Allow assigned developers to insert authorized project file metadata and storage objects
DROP POLICY IF EXISTS "project_files_insert_policy" ON public.project_files;
CREATE POLICY "project_files_insert_policy"
  ON public.project_files FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_files.project_id
        AND (
          p.customer_id = auth.uid()
          OR (p.assigned_developer_id = auth.uid() AND public.current_user_role() = 'DEVELOPER')
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

DROP POLICY IF EXISTS "project_files_bucket_insert" ON storage.objects;
CREATE POLICY "project_files_bucket_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'project-files'
    AND (
      public.current_user_role() = 'ADMIN'
      OR (
        (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id::text = (storage.foldername(name))[2]
            AND p.customer_id = auth.uid()
        )
      )
      OR (
        public.current_user_role() = 'DEVELOPER'
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id::text = (storage.foldername(name))[2]
            AND p.assigned_developer_id = auth.uid()
            AND (storage.foldername(name))[1] = p.customer_id::text
        )
      )
    )
  );

GRANT USAGE, SELECT ON SEQUENCE public.payment_code_seq TO authenticated, service_role;
