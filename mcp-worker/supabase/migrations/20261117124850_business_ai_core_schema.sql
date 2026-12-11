-- Business AI SaaS: tenant-safe foundational schema.
-- Additive migration only. Existing application tables/data are not modified.

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','manager','member')),
  status text not null default 'active' check (status in ('active','invited','suspended')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text,
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  filename text not null check (char_length(trim(filename)) between 1 and 255),
  mime_type text,
  storage_path text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  processing_status text not null default 'pending' check (processing_status in ('pending','processing','ready','failed')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  task_id uuid references public.tasks(id) on delete set null,
  provider text,
  model text,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed')),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost numeric(14,6) not null default 0 check (estimated_cost >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  quantity numeric(14,3) not null default 1 check (quantity >= 0),
  unit text not null default 'event',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index organization_members_user_idx on public.organization_members(user_id, status);
create index tasks_org_status_idx on public.tasks(organization_id, status, created_at desc);
create index tasks_assignee_idx on public.tasks(organization_id, assigned_to);
create index documents_org_created_idx on public.documents(organization_id, created_at desc);
create index ai_runs_org_created_idx on public.ai_runs(organization_id, created_at desc);
create index usage_events_org_created_idx on public.usage_events(organization_id, created_at desc);
create index audit_events_org_created_idx on public.audit_events(organization_id, created_at desc);

-- The existing event trigger enables RLS for newly-created public tables.
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;
alter table public.ai_runs enable row level security;
alter table public.usage_events enable row level security;
alter table public.audit_events enable row level security;

create policy "organization members can read their organizations"
on public.organizations for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "authenticated users can create organizations"
on public.organizations for insert to authenticated
with check ((select auth.uid()) is not null and created_by = (select auth.uid()));

create policy "organization owners can update organizations"
on public.organizations for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = id and m.user_id = (select auth.uid())
    and m.role = 'owner' and m.status = 'active'
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = id and m.user_id = (select auth.uid())
    and m.role = 'owner' and m.status = 'active'
));

create policy "members can read organization membership"
on public.organization_members for select to authenticated
using (exists (
  select 1 from public.organization_members self
  where self.organization_id = organization_id
    and self.user_id = (select auth.uid()) and self.status = 'active'
));

create policy "creator can add self as initial owner"
on public.organization_members for insert to authenticated
with check (
  user_id = (select auth.uid()) and role = 'owner' and status = 'active'
  and exists (
    select 1 from public.organizations o
    where o.id = organization_id and o.created_by = (select auth.uid())
  )
);

create policy "owners can manage other memberships"
on public.organization_members for update to authenticated
using (user_id <> (select auth.uid()) and exists (
  select 1 from public.organization_members self
  where self.organization_id = organization_id
    and self.user_id = (select auth.uid()) and self.role = 'owner' and self.status = 'active'
))
with check (user_id <> (select auth.uid()) and exists (
  select 1 from public.organization_members self
  where self.organization_id = organization_id
    and self.user_id = (select auth.uid()) and self.role = 'owner' and self.status = 'active'
));

create policy "owners can remove other memberships"
on public.organization_members for delete to authenticated
using (user_id <> (select auth.uid()) and exists (
  select 1 from public.organization_members self
  where self.organization_id = organization_id
    and self.user_id = (select auth.uid()) and self.role = 'owner' and self.status = 'active'
));

create policy "members can read tasks"
on public.tasks for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "members can create tasks"
on public.tasks for insert to authenticated
with check (created_by = (select auth.uid()) and exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "members can update tasks"
on public.tasks for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "managers can delete tasks"
on public.tasks for delete to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
));

create policy "members can read document metadata"
on public.documents for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "members can register document metadata"
on public.documents for insert to authenticated
with check (uploaded_by = (select auth.uid()) and exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "document owners and managers can update metadata"
on public.documents for update to authenticated
using (uploaded_by = (select auth.uid()) or exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "document owners and managers can delete metadata"
on public.documents for delete to authenticated
using (uploaded_by = (select auth.uid()) or exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
));

create policy "users can read own ai runs or managers can read org runs"
on public.ai_runs for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
));

create policy "members can create own ai runs"
on public.ai_runs for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "managers can read usage events"
on public.usage_events for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
));

create policy "members can record own usage"
on public.usage_events for insert to authenticated
with check (actor_id = (select auth.uid()) and exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

create policy "managers can read audit events"
on public.audit_events for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid())
    and m.role in ('owner','admin','manager') and m.status = 'active'
));

create policy "members can append audit events"
on public.audit_events for insert to authenticated
with check (actor_id = (select auth.uid()) and exists (
  select 1 from public.organization_members m
  where m.organization_id = organization_id and m.user_id = (select auth.uid()) and m.status = 'active'
));

