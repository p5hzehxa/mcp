
create or replace function private.protect_organization_membership()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_other_active_owners bigint;
begin
  if tg_op = 'UPDATE' then
    if new.organization_id is distinct from old.organization_id
       or new.user_id is distinct from old.user_id then
      raise exception 'Organization and user identity cannot be changed for a membership';
    end if;
  end if;

  if old.role = 'owner'
     and old.status = 'active'
     and (
       tg_op = 'DELETE'
       or new.role is distinct from 'owner'
       or new.status is distinct from 'active'
     ) then
    perform 1
    from public.organizations
    where id = old.organization_id
    for update;

    select pg_catalog.count(*)
      into v_other_active_owners
    from public.organization_members
    where organization_id = old.organization_id
      and id <> old.id
      and role = 'owner'
      and status = 'active';

    if v_other_active_owners = 0 then
      raise exception 'An organization must retain at least one active owner';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

revoke all on function private.protect_organization_membership() from public, anon, authenticated;

drop trigger if exists protect_organization_membership on public.organization_members;
create trigger protect_organization_membership
before update or delete on public.organization_members
for each row execute function private.protect_organization_membership();

create or replace function private.validate_task_assignee()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.assigned_to is not null
     and not exists (
       select 1
       from public.organization_members
       where organization_id = new.organization_id
         and user_id = new.assigned_to
         and status = 'active'
     ) then
    raise exception 'Task assignee must be an active member of the same organization';
  end if;
  return new;
end;
$function$;

revoke all on function private.validate_task_assignee() from public, anon, authenticated;

drop trigger if exists validate_task_assignee on public.tasks;
create trigger validate_task_assignee
before insert or update of organization_id, assigned_to on public.tasks
for each row execute function private.validate_task_assignee();

drop policy if exists "members can update tasks" on public.tasks;
create policy "task creators assignees and managers can update tasks"
on public.tasks
for update
to authenticated
using (
  (select private.is_org_member(organization_id))
  and (
    created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
)
with check (
  (select private.is_org_member(organization_id))
  and (
    created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
);

drop policy if exists "document owners and managers can update metadata" on public.documents;
create policy "document owners and managers can update metadata"
on public.documents
for update
to authenticated
using (
  (select private.is_org_member(organization_id))
  and (
    uploaded_by = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
)
with check (
  (select private.is_org_member(organization_id))
  and (
    uploaded_by = (select auth.uid())
    or (select private.has_org_role(organization_id, array['owner','admin','manager']::text[]))
  )
);

drop policy if exists "business documents members can read" on storage.objects;
create policy "business documents members can read"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'business-documents'
  and (storage.foldername(name))[1] is not null
  and (select private.is_org_member(((storage.foldername(name))[1])::uuid))
);

drop policy if exists "business documents users can upload to own folder" on storage.objects;
create policy "business documents users can upload to own folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'business-documents'
  and (storage.foldername(name))[1] is not null
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and (select private.is_org_member(((storage.foldername(name))[1])::uuid))
);

drop policy if exists "business documents owners and managers can update" on storage.objects;
create policy "business documents owners and managers can update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'business-documents'
  and (storage.foldername(name))[1] is not null
  and (select private.is_org_member(((storage.foldername(name))[1])::uuid))
  and (
    (storage.foldername(name))[2] = (select auth.uid())::text
    or (select private.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin','manager']::text[]))
  )
)
with check (
  bucket_id = 'business-documents'
  and (storage.foldername(name))[1] is not null
  and (select private.is_org_member(((storage.foldername(name))[1])::uuid))
  and (
    (storage.foldername(name))[2] = (select auth.uid())::text
    or (select private.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin','manager']::text[]))
  )
);

drop policy if exists "business documents owners and managers can delete" on storage.objects;
create policy "business documents owners and managers can delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'business-documents'
  and (storage.foldername(name))[1] is not null
  and (select private.is_org_member(((storage.foldername(name))[1])::uuid))
  and (
    (storage.foldername(name))[2] = (select auth.uid())::text
    or (select private.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin','manager']::text[]))
  )
);

