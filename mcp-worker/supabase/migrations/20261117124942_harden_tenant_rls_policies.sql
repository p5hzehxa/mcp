create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.organization_members m where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and m.status='active'); $$;

create or replace function private.has_org_role(p_organization_id uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.organization_members m where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and m.status='active' and m.role=any(p_roles)); $$;

create or replace function private.is_org_creator(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.organizations o where o.id=p_organization_id and o.created_by=(select auth.uid())); $$;

revoke all on function private.is_org_member(uuid) from public, anon;
revoke all on function private.has_org_role(uuid,text[]) from public, anon;
revoke all on function private.is_org_creator(uuid) from public, anon;
grant execute on function private.is_org_member(uuid) to authenticated;
grant execute on function private.has_org_role(uuid,text[]) to authenticated;
grant execute on function private.is_org_creator(uuid) to authenticated;

drop policy if exists "organization members can read their organizations" on public.organizations;
drop policy if exists "authenticated users can create organizations" on public.organizations;
drop policy if exists "organization owners can update organizations" on public.organizations;
drop policy if exists "members can read organization membership" on public.organization_members;
drop policy if exists "creator can add self as initial owner" on public.organization_members;
drop policy if exists "owners can manage other memberships" on public.organization_members;
drop policy if exists "owners can remove other memberships" on public.organization_members;
drop policy if exists "members can read tasks" on public.tasks;
drop policy if exists "members can create tasks" on public.tasks;
drop policy if exists "members can update tasks" on public.tasks;
drop policy if exists "managers can delete tasks" on public.tasks;
drop policy if exists "members can read document metadata" on public.documents;
drop policy if exists "members can register document metadata" on public.documents;
drop policy if exists "document owners and managers can update metadata" on public.documents;
drop policy if exists "document owners and managers can delete metadata" on public.documents;
drop policy if exists "users can read own ai runs or managers can read org runs" on public.ai_runs;
drop policy if exists "members can create own ai runs" on public.ai_runs;
drop policy if exists "managers can read usage events" on public.usage_events;
drop policy if exists "members can record own usage" on public.usage_events;
drop policy if exists "managers can read audit events" on public.audit_events;
drop policy if exists "members can append audit events" on public.audit_events;

create policy "organization members can read their organizations" on public.organizations for select to authenticated using ((select private.is_org_member(id)));
create policy "authenticated users can create organizations" on public.organizations for insert to authenticated with check ((select auth.uid()) is not null and created_by=(select auth.uid()));
create policy "organization owners can update organizations" on public.organizations for update to authenticated using ((select private.has_org_role(id,array['owner']::text[]))) with check ((select private.has_org_role(id,array['owner']::text[])));

create policy "members can read organization membership" on public.organization_members for select to authenticated using ((select private.is_org_member(organization_id)));
create policy "creator can add self as initial owner" on public.organization_members for insert to authenticated with check (user_id=(select auth.uid()) and role='owner' and status='active' and (select private.is_org_creator(organization_id)));
create policy "owners can manage other memberships" on public.organization_members for update to authenticated using (user_id<>(select auth.uid()) and (select private.has_org_role(organization_id,array['owner']::text[]))) with check (user_id<>(select auth.uid()) and (select private.has_org_role(organization_id,array['owner']::text[])));
create policy "owners can remove other memberships" on public.organization_members for delete to authenticated using (user_id<>(select auth.uid()) and (select private.has_org_role(organization_id,array['owner']::text[])));

create policy "members can read tasks" on public.tasks for select to authenticated using ((select private.is_org_member(organization_id)));
create policy "members can create tasks" on public.tasks for insert to authenticated with check (created_by=(select auth.uid()) and (select private.is_org_member(organization_id)));
create policy "members can update tasks" on public.tasks for update to authenticated using ((select private.is_org_member(organization_id))) with check ((select private.is_org_member(organization_id)));
create policy "managers can delete tasks" on public.tasks for delete to authenticated using ((select private.has_org_role(organization_id,array['owner','admin','manager']::text[])));

create policy "members can read document metadata" on public.documents for select to authenticated using ((select private.is_org_member(organization_id)));
create policy "members can register document metadata" on public.documents for insert to authenticated with check (uploaded_by=(select auth.uid()) and (select private.is_org_member(organization_id)));
create policy "document owners and managers can update metadata" on public.documents for update to authenticated using (uploaded_by=(select auth.uid()) or (select private.has_org_role(organization_id,array['owner','admin','manager']::text[]))) with check ((select private.is_org_member(organization_id)));
create policy "document owners and managers can delete metadata" on public.documents for delete to authenticated using (uploaded_by=(select auth.uid()) or (select private.has_org_role(organization_id,array['owner','admin','manager']::text[])));

create policy "users can read own ai runs or managers can read org runs" on public.ai_runs for select to authenticated using (user_id=(select auth.uid()) or (select private.has_org_role(organization_id,array['owner','admin','manager']::text[])));
create policy "members can create own ai runs" on public.ai_runs for insert to authenticated with check (user_id=(select auth.uid()) and (select private.is_org_member(organization_id)));
create policy "managers can read usage events" on public.usage_events for select to authenticated using ((select private.has_org_role(organization_id,array['owner','admin','manager']::text[])));
create policy "members can record own usage" on public.usage_events for insert to authenticated with check (actor_id=(select auth.uid()) and (select private.is_org_member(organization_id)));
create policy "managers can read audit events" on public.audit_events for select to authenticated using ((select private.has_org_role(organization_id,array['owner','admin','manager']::text[])));
create policy "members can append audit events" on public.audit_events for insert to authenticated with check (actor_id=(select auth.uid()) and (select private.is_org_member(organization_id)));

