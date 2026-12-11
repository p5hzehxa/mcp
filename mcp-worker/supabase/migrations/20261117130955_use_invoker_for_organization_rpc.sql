create or replace function public.create_organization(p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_name text;
  v_slug text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_name := pg_catalog.btrim(p_name);
  if v_name is null or pg_catalog.char_length(v_name) < 2 or pg_catalog.char_length(v_name) > 160 then
    raise exception 'Organization name must be between 2 and 160 characters';
  end if;

  v_org_id := pg_catalog.gen_random_uuid();
  v_slug := 'org-' || pg_catalog.replace(v_org_id::text, '-', '');

  insert into public.organizations (id, name, slug, created_by)
  values (v_org_id, v_name, v_slug, v_user_id);

  insert into public.organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user_id, 'owner', 'active');

  return v_org_id;
end;
$$;

revoke all on function public.create_organization(text) from public;
revoke all on function public.create_organization(text) from anon;
grant execute on function public.create_organization(text) to authenticated;
