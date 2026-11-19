-- S0 BUILD — Phase 3 Migration 002: Auth Sync, Role Integrity, RPCs & RLS Policies

-- ============================================================================
-- 1. Authoritative Role Lookup & Signup Trigger (Never trust frontend roles)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Automatically provision profile row on auth.users signup.
-- Always enforces role = 'CUSTOMER' regardless of client-supplied metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_mobile text;
BEGIN
  v_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  IF char_length(trim(v_name)) < 2 THEN
    v_name := 'Customer';
  END IF;
  v_mobile := COALESCE(trim(NEW.raw_user_meta_data ->> 'mobile_number'), '');

  INSERT INTO public.profiles (id, full_name, email, mobile_number, role)
  VALUES (NEW.id, v_name, NEW.email, v_mobile, 'CUSTOMER')
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Block non-admin privilege escalation on profiles.role
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user IN ('postgres', 'supabase_admin') OR auth.role() = 'service_role' THEN
      RETURN NEW;
    END IF;
    IF public.current_user_role() IS DISTINCT FROM 'ADMIN' THEN
      RAISE EXCEPTION 'Forbidden: Only authorized admins may modify account roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- Protect admin-controlled project columns from unauthorized customer edits
CREATE OR REPLACE FUNCTION public.protect_project_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin') AND (
    auth.role() = 'service_role'
    OR current_setting('app.quotation_approval_tx', true) = 'true'
    OR auth.role() IS NULL
  ) THEN
    RETURN NEW;
  END IF;

  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_role := public.current_user_role();

  IF v_role = 'ADMIN' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.assigned_manager_id IS DISTINCT FROM OLD.assigned_manager_id
     OR NEW.assigned_developer_id IS DISTINCT FROM OLD.assigned_developer_id THEN
    RAISE EXCEPTION 'Forbidden: Only admins can change project ownership or team assignments.';
  END IF;

  IF v_role = 'CUSTOMER' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Forbidden: Customers cannot directly override project status outside quotation approval.';
  END IF;

  IF v_role = 'DEVELOPER' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status NOT IN ('DEVELOPMENT', 'TESTING', 'COMPLETED') THEN
      RAISE EXCEPTION 'Forbidden: Developers may only transition active builds between DEVELOPMENT, TESTING, and COMPLETED.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_project_admin_fields ON public.projects;
CREATE TRIGGER trg_protect_project_admin_fields
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.protect_project_admin_fields();

-- ============================================================================
-- 2. Atomic Transactional RPCs
-- ============================================================================

-- Atomic project + requirements + initial activity insertion
CREATE OR REPLACE FUNCTION public.create_project_request(
  p_name text,
  p_business_name text,
  p_project_type text,
  p_custom_type_label text,
  p_budget_range text,
  p_timeline text,
  p_detailed_requirements text,
  p_main_features text[],
  p_target_users text,
  p_reference_url text
)
RETURNS public.projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_project public.projects;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Authentication required.';
  END IF;

  INSERT INTO public.projects (
    customer_id,
    name,
    business_name,
    project_type,
    custom_type_label,
    budget_range,
    timeline,
    target_window,
    status
  )
  VALUES (
    v_uid,
    trim(p_name),
    NULLIF(trim(COALESCE(p_business_name, '')), ''),
    trim(p_project_type),
    NULLIF(trim(COALESCE(p_custom_type_label, '')), ''),
    trim(p_budget_range),
    trim(p_timeline),
    trim(p_timeline),
    'REQUEST_SUBMITTED'
  )
  RETURNING * INTO v_project;

  INSERT INTO public.project_requirements (
    project_id,
    detailed_requirements,
    main_features,
    target_users,
    reference_url
  )
  VALUES (
    v_project.id,
    trim(p_detailed_requirements),
    COALESCE(p_main_features, '{}'),
    trim(p_target_users),
    NULLIF(trim(COALESCE(p_reference_url, '')), '')
  );

  INSERT INTO public.project_activity (
    project_id,
    actor_id,
    action_type,
    description
  )
  VALUES (
    v_project.id,
    v_uid,
    'REQUEST_SUBMITTED',
    'Customer submitted new project request: ' || v_project.name
  );

  RETURN v_project;
END;
$$;

-- Atomic customer quotation decision (Approve or Reject)
CREATE OR REPLACE FUNCTION public.respond_to_quotation(
  p_quotation_id uuid,
  p_decision public.quotation_status,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.quotations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_quote public.quotations;
  v_next_project_status public.project_status;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Authentication required.';
  END IF;

  IF p_decision NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'Invalid quotation decision.';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotations
  WHERE id = p_quotation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found.';
  END IF;

  IF v_quote.customer_id <> v_uid AND public.current_user_role() <> 'ADMIN' THEN
    RAISE EXCEPTION 'Forbidden: You may only respond to your own quotations.';
  END IF;

  IF v_quote.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Quotation has already been finalized.';
  END IF;

  UPDATE public.quotations
  SET
    status = p_decision,
    rejection_reason = CASE WHEN p_decision = 'REJECTED' THEN NULLIF(trim(COALESCE(p_rejection_reason, '')), '') ELSE NULL END,
    responded_at = now()
  WHERE id = p_quotation_id
  RETURNING * INTO v_quote;

  v_next_project_status := CASE WHEN p_decision = 'APPROVED' THEN 'APPROVED'::public.project_status ELSE 'REJECTED'::public.project_status END;

  PERFORM set_config('app.quotation_approval_tx', 'true', true);
  UPDATE public.projects
  SET status = v_next_project_status
  WHERE id = v_quote.project_id;
  PERFORM set_config('app.quotation_approval_tx', 'false', true);

  INSERT INTO public.project_activity (
    project_id,
    actor_id,
    action_type,
    description
  )
  VALUES (
    v_quote.project_id,
    v_uid,
    'QUOTATION_' || p_decision::text,
    'Quotation ' || v_quote.quotation_code || ' marked ' || p_decision::text
  );

  RETURN v_quote;
END;
$$;

-- ============================================================================
-- 3. Enable Row Level Security (RLS) on All Tables
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. Restrictive RLS Policies
-- ============================================================================

-- 4.1 profiles
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
    OR (
      public.current_user_role() = 'DEVELOPER'
      AND EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.assigned_developer_id = auth.uid()
          AND (p.customer_id = profiles.id OR p.assigned_manager_id = profiles.id)
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.customer_id = auth.uid()
        AND (p.assigned_manager_id = profiles.id OR p.assigned_developer_id = profiles.id)
    )
  );

DROP POLICY IF EXISTS "profiles_update_own_policy" ON public.profiles;
CREATE POLICY "profiles_update_own_policy"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'ADMIN')
  WITH CHECK (id = auth.uid() OR public.current_user_role() = 'ADMIN');

-- 4.2 projects
DROP POLICY IF EXISTS "projects_select_policy" ON public.projects;
CREATE POLICY "projects_select_policy"
  ON public.projects FOR SELECT
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR assigned_developer_id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

DROP POLICY IF EXISTS "projects_insert_customer_policy" ON public.projects;
CREATE POLICY "projects_insert_customer_policy"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    customer_id = auth.uid()
    AND status = 'REQUEST_SUBMITTED'
    AND assigned_developer_id IS NULL
    AND assigned_manager_id IS NULL
  );

DROP POLICY IF EXISTS "projects_update_policy" ON public.projects;
CREATE POLICY "projects_update_policy"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (
    public.current_user_role() = 'ADMIN'
    OR (assigned_developer_id = auth.uid() AND public.current_user_role() = 'DEVELOPER')
  )
  WITH CHECK (
    public.current_user_role() = 'ADMIN'
    OR (assigned_developer_id = auth.uid() AND public.current_user_role() = 'DEVELOPER')
  );

DROP POLICY IF EXISTS "projects_delete_admin_policy" ON public.projects;
CREATE POLICY "projects_delete_admin_policy"
  ON public.projects FOR DELETE
  TO authenticated
  USING (public.current_user_role() = 'ADMIN');

-- 4.3 project_requirements
DROP POLICY IF EXISTS "requirements_select_policy" ON public.project_requirements;
CREATE POLICY "requirements_select_policy"
  ON public.project_requirements FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_requirements.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

DROP POLICY IF EXISTS "requirements_insert_policy" ON public.project_requirements;
CREATE POLICY "requirements_insert_policy"
  ON public.project_requirements FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_requirements.project_id
        AND (p.customer_id = auth.uid() OR public.current_user_role() = 'ADMIN')
    )
  );

DROP POLICY IF EXISTS "requirements_update_admin_policy" ON public.project_requirements;
CREATE POLICY "requirements_update_admin_policy"
  ON public.project_requirements FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'ADMIN')
  WITH CHECK (public.current_user_role() = 'ADMIN');

-- 4.4 quotations
DROP POLICY IF EXISTS "quotations_select_policy" ON public.quotations;
CREATE POLICY "quotations_select_policy"
  ON public.quotations FOR SELECT
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

DROP POLICY IF EXISTS "quotations_insert_admin_policy" ON public.quotations;
CREATE POLICY "quotations_insert_admin_policy"
  ON public.quotations FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "quotations_update_admin_policy" ON public.quotations;
CREATE POLICY "quotations_update_admin_policy"
  ON public.quotations FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'ADMIN')
  WITH CHECK (public.current_user_role() = 'ADMIN');

-- 4.5 project_messages
DROP POLICY IF EXISTS "messages_select_policy" ON public.project_messages;
CREATE POLICY "messages_select_policy"
  ON public.project_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_messages.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

DROP POLICY IF EXISTS "messages_insert_policy" ON public.project_messages;
CREATE POLICY "messages_insert_policy"
  ON public.project_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_messages.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

-- 4.6 support_tickets
DROP POLICY IF EXISTS "tickets_select_policy" ON public.support_tickets;
CREATE POLICY "tickets_select_policy"
  ON public.support_tickets FOR SELECT
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

DROP POLICY IF EXISTS "tickets_insert_policy" ON public.support_tickets;
CREATE POLICY "tickets_insert_policy"
  ON public.support_tickets FOR INSERT
  TO authenticated
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS "tickets_update_admin_policy" ON public.support_tickets;
CREATE POLICY "tickets_update_admin_policy"
  ON public.support_tickets FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'ADMIN')
  WITH CHECK (public.current_user_role() = 'ADMIN');

-- 4.7 project_files
DROP POLICY IF EXISTS "project_files_select_policy" ON public.project_files;
CREATE POLICY "project_files_select_policy"
  ON public.project_files FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_files.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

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
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

DROP POLICY IF EXISTS "project_files_delete_policy" ON public.project_files;
CREATE POLICY "project_files_delete_policy"
  ON public.project_files FOR DELETE
  TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

-- 4.8 project_activity
DROP POLICY IF EXISTS "activity_select_policy" ON public.project_activity;
CREATE POLICY "activity_select_policy"
  ON public.project_activity FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_activity.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

DROP POLICY IF EXISTS "activity_insert_policy" ON public.project_activity;
CREATE POLICY "activity_insert_policy"
  ON public.project_activity FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_activity.project_id
        AND (
          p.customer_id = auth.uid()
          OR p.assigned_developer_id = auth.uid()
          OR public.current_user_role() = 'ADMIN'
        )
    )
  );

-- ============================================================================
-- 5. Schema, Sequence & RPC Execution Grants
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.project_code_seq, public.quotation_code_seq, public.ticket_code_seq TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_project_request(text, text, text, text, text, text, text, text[], text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.respond_to_quotation(uuid, public.quotation_status, text) TO authenticated, service_role;

