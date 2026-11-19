-- S0 BUILD — Phase 3 Migration 003: Private Supabase Storage Bucket & Policies

-- Create private bucket 'project-files' (10 MB file size limit, allowed MIME types)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-files',
  'project-files',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip'
  ]
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 10485760,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Path format: <customer_uuid>/<project_uuid>/<filename>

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
    )
  );

DROP POLICY IF EXISTS "project_files_bucket_select" ON storage.objects;
CREATE POLICY "project_files_bucket_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'project-files'
    AND (
      public.current_user_role() = 'ADMIN'
      OR (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id::text = (storage.foldername(name))[2]
          AND (p.customer_id = auth.uid() OR p.assigned_developer_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "project_files_bucket_delete" ON storage.objects;
CREATE POLICY "project_files_bucket_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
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
    )
  );
