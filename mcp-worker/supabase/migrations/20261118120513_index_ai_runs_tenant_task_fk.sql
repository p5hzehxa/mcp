-- Cover the composite tenant-safe foreign key from ai_runs to tasks.
-- This supports efficient parent-row updates/deletes and FK checks.
CREATE INDEX IF NOT EXISTS ai_runs_organization_task_idx
  ON public.ai_runs (organization_id, task_id);
