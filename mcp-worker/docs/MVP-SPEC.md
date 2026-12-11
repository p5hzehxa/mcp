# Business AI SaaS — MVP v1 Specification

## Product goal
Build a multi-tenant SaaS workspace for small and medium businesses. The first release helps an owner or operations manager understand daily work, track tasks, analyze uploaded business documents, and receive evidence-based summaries from an AI assistant.

## Target customer
Small and medium businesses with recurring operational work and documents, initially Arabic-first with English support. The first pilot should focus on one narrow customer segment selected through customer interviews before broadening.

## MVP scope
1. Organization workspace: one isolated workspace per business.
2. Team and roles: owner/admin and member; least-privilege access.
3. Task register: create, assign, set due dates, update status, record blockers.
4. Daily operations report: summarize completed, overdue, blocked, and upcoming work.
5. Document Q&A: upload business PDFs/CSV/XLSX, extract text/data, answer questions with references to source file and page/row where available.
6. AI assistant: answer questions only from the current organization's authorized data; clearly state when evidence is missing.
7. Audit trail: record important user actions and AI-generated outputs.

## Explicitly out of scope for v1
- Autonomous payments, trading, payroll, or bank transfers.
- Sending external messages or changing business systems without human approval.
- Financial, legal, or HR decisions made autonomously.
- Complex ERP replacement, custom model training, and public marketplace.

## SaaS requirements
- Tenant isolation enforced server-side, not only in the UI.
- Authentication and organization membership checks on every protected operation.
- Secure file storage; signed, short-lived access links.
- Secrets stored only in server-side environment secrets.
- Usage metering and configurable plan limits before paid launch.
- Billing integration only after product validation; no live charges in the MVP pilot.
- Data export and deletion path for each organization.
- Backups, error monitoring, rate limiting, and abuse controls before public launch.

## Initial architecture
- Existing Cloudflare Worker/MCP repository remains the starting point and is developed on branch `business-ai-v1`; do not alter the current production deployment during the first development steps.
- Cloudflare Workers: API and orchestration layer.
- Supabase: authentication, PostgreSQL data, and row-level security for tenant isolation; private object storage for documents if supported by the selected plan.
- AI provider: server-side adapter with model and token usage tracking; provider choice is a separate decision based on quality, cost, data handling, and regional availability.
- Frontend: existing Vite/React client is assessed and extended rather than replaced.
- GitHub: source control and review; production deploy only after tests and security checks.

## Core data model (initial)
- organizations(id, name, created_at)
- memberships(id, organization_id, user_id, role, created_at)
- tasks(id, organization_id, title, description, assignee_id, status, due_at, blocker, created_by, created_at, updated_at)
- documents(id, organization_id, storage_path, filename, mime_type, status, uploaded_by, created_at)
- document_chunks(id, organization_id, document_id, chunk_index, content, source_locator)
- ai_runs(id, organization_id, user_id, feature, model, input_tokens, output_tokens, status, created_at)
- audit_events(id, organization_id, actor_id, action, target_type, target_id, metadata, created_at)

All organization-owned tables must have organization_id and enforce access through database policies. Never trust organization_id supplied by the browser without verifying membership.

## MVP acceptance criteria
- A user can create or join an organization and only access its data.
- A user can create, assign, update, and filter tasks.
- The daily report accurately reflects task data and links to the underlying tasks.
- Document answers include traceable source references and refuse unsupported claims.
- Cross-tenant access tests fail safely.
- No secret, private document, or customer data is exposed in client bundles or logs.
- Automated tests cover authentication, authorization, tenant isolation, task lifecycle, and document access.

## Delivery sequence
1. Inventory existing code and deployment; preserve production.
2. Agree on the first pilot customer segment and workflows.
3. Implement database schema, authentication, and tenant isolation.
4. Implement task management and operations dashboard.
5. Add document ingestion and grounded Q&A.
6. Add daily reports, usage metering, and admin controls.
7. Run security, reliability, and customer-acceptance tests.
8. Pilot with a small number of businesses; validate willingness to pay before billing launch.

## Product metrics
- Activation: organization created and first task added.
- Weekly active organizations.
- Weekly tasks updated per organization.
- Daily report view rate.
- Document Q&A success rate with cited sources.
- Cost per active organization and AI cost per successful task.
- Pilot conversion and retention; do not optimize revenue before demonstrating repeat usage.
