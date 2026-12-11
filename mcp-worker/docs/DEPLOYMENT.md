# Business AI workspace — configuration

The first workspace UI is available at `/business-ai`. The existing MCP demo remains unchanged.

## Required build environment

Set these variables in the build environment (and in a local `.env.local` file):

- `VITE_SUPABASE_URL`: the Supabase project API URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the project's publishable key.

Use only the publishable key in browser code. Never use a `service_role` or secret key in a `VITE_*` variable, frontend source, or a committed file.

## Database status

The Supabase project has the initial Business AI tables and tenant RLS policies applied. Applied migrations:

- `restrict_rls_auto_enable`
- `business_ai_core_schema`
- `harden_tenant_rls_policies`
- `tighten_tenant_access_and_fk_indexes`
- `tighten_anon_grants_and_task_index`
- `atomic_organization_creation`
- `use_invoker_for_organization_rpc`
- `harden_owner_and_storage_access`
- `enforce_ai_run_task_tenant_integrity`
- `restore_atomic_org_rpc_security_definer`
- `set_org_rpc_security_invoker`
- `index_ai_runs_tenant_task_fk`

The live database runs PostgreSQL 17.6. A composite foreign key prevents an AI run from referencing a task in another organization; deleting a task clears only `task_id` and preserves `organization_id`. A matching composite index covers that foreign key. The organization-creation RPC runs as `SECURITY INVOKER`, derives the user from `auth.uid()`, and performs both inserts in one transaction. The security advisor is checked after each database migration. The CI workflow runs dependency installation, the Vite production build, unit tests, and the TypeScript type check. A two-user/two-organization isolation test is still required before any real customer access. Membership triggers prevent removing or demoting the last active owner, task updates are restricted to creators, assignees, and managers, and document storage uses organization-scoped Storage RLS.

## Private document storage

A private bucket named `business-documents` is configured with a 20 MiB file limit and allowed MIME types for PDF, XLSX, XLS, and CSV. Object paths follow `{organization_id}/{uploader_user_id}/{unique_filename}`. Storage RLS restricts reads to active organization members and writes to the uploader's own folder; update/delete are limited to the uploader or an organization owner/admin/manager. Never make this bucket public.

## Current UI scope

- Email/password sign-up and sign-in.
- Create and select an organization workspace.
- Create tasks with descriptions and due dates, and update their status.
- Upload and download private organization documents (PDF, XLSX, XLS, CSV).
- Extract text locally in the user's browser from text-based PDFs, XLSX worksheets, and CSV files. Legacy XLS files can be uploaded/downloaded but are not supported by the local extractor.
- Generate an on-demand daily operations report from the currently loaded task list. It groups overdue, due-today, blocked, in-progress, and completed tasks. This is a local report generated when the user presses the button; it is not scheduled or emailed.
- Organization-scoped reads enforced by PostgreSQL RLS.

The extracted document preview and daily report are temporary browser state: neither is saved to the database nor sent to an AI provider. PDF extraction is capped at 60 pages, XLSX extraction at 1,000 rows per worksheet, and each preview at 120,000 characters.

## Cloudflare Workers Builds configuration

This repository uses Vite with `@cloudflare/vite-plugin`. Keep the Workers Builds root directory at the repository root (leave it blank when the repository itself is the project root), and use:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy` (or leave the default `npx wrangler deploy`)
- **Non-production branch deploy command:** keep the Cloudflare default `npx wrangler versions upload` so branch builds create preview versions rather than promoting production.

Do not use `npm create cloudflare@latest my-app` as this repository's build command: it scaffolds a different starter project. Do not use `npx wrangler preview` as the deploy command. The Vite plugin generates the output Wrangler configuration during `vite build`, including the `assets.directory` value; do not add a guessed `assets.directory` to the source `wrangler.jsonc`.

Before changing the Cloudflare dashboard, verify the connected repository is `p5hzehxa/mcp-worker`, the root directory is the repository root, and the production branch is explicitly selected. Keep production deployment disabled until the release gates below pass. A successful GitHub Actions build does not confirm that Workers Builds settings or the deployed Worker are correct.

## Not implemented / release gates

- AI inference or sending document contents to an external AI provider.
- OCR for scanned PDFs and extraction from legacy XLS files.
- Malware scanning and content-disarm/reconstruction. Upload now checks common file signatures for PDF/XLSX/XLS and rejects binary data presented as CSV, in addition to extension and size checks. Signature checks are only a format sanity check; they do not detect malware or make untrusted documents safe.
- Automated tests proving isolation between two users and two organizations.
- Scheduled reports, email delivery, invitations, subscription billing, and production monitoring.

CI success confirms dependency installation, build, unit tests, and TypeScript checks only. It does not prove browser behavior, tenant isolation, or production readiness. No payments or external actions are enabled.
