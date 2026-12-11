revoke all on all tables in schema public from anon;
create index if not exists tasks_assigned_to_idx on public.tasks(assigned_to);
