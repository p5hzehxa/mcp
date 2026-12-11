-- Tenant-safe relationship between AI runs and tasks.
-- The target Supabase database was verified to run PostgreSQL 17.6; preflight found no orphaned or cross-tenant references.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.ai_runs ar
    LEFT JOIN public.tasks t ON t.id = ar.task_id
    WHERE ar.task_id IS NOT NULL
      AND (t.id IS NULL OR ar.organization_id <> t.organization_id)
  ) THEN
    RAISE EXCEPTION 'Cannot add tenant-safe ai_runs task constraint: orphaned or mismatched references exist';
  END IF;
END
$$;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_organization_id_id_key UNIQUE (organization_id, id);
ALTER TABLE public.ai_runs DROP CONSTRAINT IF EXISTS ai_runs_task_id_fkey;
ALTER TABLE public.ai_runs ADD CONSTRAINT ai_runs_task_same_organization_fkey FOREIGN KEY (organization_id, task_id) REFERENCES public.tasks (organization_id, id) ON DELETE SET NULL (task_id);