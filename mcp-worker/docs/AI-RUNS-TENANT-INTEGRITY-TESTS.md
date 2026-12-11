# AI run tenant-integrity verification

Run these checks only in a disposable Supabase branch/local database with two test organizations and test users. Do not run fixture inserts in production.

## 1. Schema checks

```sql
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid in ('public.ai_runs'::regclass, 'public.tasks'::regclass)
  and conname in (
    'tasks_organization_id_id_key',
    'ai_runs_task_same_organization_fkey'
  )
order by conname;
```

Expected:
- `tasks_organization_id_id_key` is unique on `(organization_id, id)`.
- `ai_runs_task_same_organization_fkey` references `tasks(organization_id, id)`.
- Its delete action sets only `task_id` to NULL.

## 2. Required behavioral cases

Use two organizations (A and B), two authenticated test users (A-member and B-member), and one task per organization.

1. **Valid same-tenant link:** insert an `ai_runs` row with organization A and task A. It must succeed for an authorized A-member.
2. **Cross-tenant link:** attempt organization A with task B. The database must reject it with a foreign-key violation, even if application code omits tenant filtering.
3. **No task link:** insert an `ai_runs` row with `task_id = NULL`. It must succeed if all other authorization and required fields are valid.
4. **Task deletion:** delete task A in the isolated test database. The linked run must remain with organization A and `task_id = NULL`; `organization_id` must never become NULL.
5. **RLS isolation:** authenticate as A-member and verify B's tasks and AI runs are not readable; repeat as B-member and verify A's records are not readable.
6. **Unauthenticated access:** verify anon cannot read either tenant's records.

## 3. Acceptance criteria

- All six cases pass using real authenticated test users and separate organizations.
- The cross-tenant insert is rejected by the composite foreign key.
- Deleting a task preserves the AI run's organization.
- Security Advisor has no new findings.
- The complete test run and migration diff are reviewed before any production migration.

This document describes a test plan; it does not create users, insert fixtures, or apply the migration.
