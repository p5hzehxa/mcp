-- Tighten cross-tenant access for records belonging to former members.
drop policy if exists "document owners and managers can update metadata" on public.documents;
create policy "document owners and managers can update metadata"
on public.documents for update to authenticated
using (
  (select private.is_org_member(organization_id))
  and (
    uploaded_by = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
)
with check ((select private.is_org_member(organization_id)));

drop policy if exists "document owners and managers can delete metadata" on public.documents;
create policy "document owners and managers can delete metadata"
on public.documents for delete to authenticated
using (
  (select private.is_org_member(organization_id))
  and (
    uploaded_by = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
);

drop policy if exists "users can read own ai runs or managers can read org runs" on public.ai_runs;
create policy "members can read own ai runs or managers can read org runs"
on public.ai_runs for select to authenticated
using (
  (select private.is_org_member(organization_id))
  and (
    user_id = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
);

create index if not exists organizations_created_by_idx on public.organizations(created_by);
create index if not exists tasks_created_by_idx on public.tasks(created_by);
create index if not exists documents_uploaded_by_idx on public.documents(uploaded_by);
create index if not exists ai_runs_user_id_idx on public.ai_runs(user_id);
create index if not exists ai_runs_task_id_idx on public.ai_runs(task_id);
create index if not exists usage_events_actor_id_idx on public.usage_events(actor_id);
create index if not exists audit_events_actor_id_idx on public.audit_events(actor_id);

