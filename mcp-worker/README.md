# Business AI workspace and MCP demo

This repository contains two related entry points on Cloudflare Workers:

- **Business AI workspace** at `/business-ai`: an Arabic-first, multi-organization workspace for email/password authentication, task tracking, private document storage, local document text extraction, and on-demand daily operations reports.
- **MCP demo** at `/mcp`: a stateless MCP server using the Agents SDK. The current server exposes only a sample `hello` tool; production Business AI tools are not yet connected to this endpoint.

## Business AI workspace

The workspace uses Supabase Auth, PostgreSQL Row Level Security, and a private Storage bucket. Configure the following build-time variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Use only the publishable key in browser code. Never place a Supabase `service_role` or secret key in a `VITE_*` variable, frontend source, or a committed file.

Current workspace capabilities:

- Sign up and sign in with email/password.
- Create and select organization workspaces.
- Create tasks, set priorities and due dates, and update task status.
- Upload and download private PDF, XLSX, XLS, and CSV documents.
- Extract text from text-based PDFs, XLSX worksheets, and CSV files locally in the browser.
- Generate an on-demand daily operations report from the currently loaded tasks.

Important limitations before a customer pilot:

- **AI inference and document Q&A are not implemented.** Extracted text remains in temporary browser state and is not sent to an AI provider.
- Scanned-PDF OCR and legacy XLS extraction are not supported.
- Upload validation currently checks filename extension and size, not file content or malware.
- Team invitations, task assignment UI, scheduled reports, billing, usage metering, and production monitoring are not complete.
- Two-user / two-organization integration tests are still required before real customer data is used.

See [deployment and configuration](docs/DEPLOYMENT.md) and the [MVP specification](docs/MVP-SPEC.md) for architecture, security gates, and delivery sequence.

## MCP demo

The MCP endpoint uses `createMcpHandler` from the Agents SDK to wrap an `McpServer` into a Worker-compatible fetch handler. It is currently stateless and exposes a sample `hello` tool only.

## Local development

```sh
npm install
npm run dev
```

Open the application at the local Vite URL. Visit `/business-ai` for the workspace or `/mcp` for the MCP browser tester.

## Build and tests

```sh
npm run build
npm test
npx tsc --noEmit
```

## Deployment

Use the repository's build command `npm run build` in the Cloudflare build configuration. The deployment script is `npm run deploy`; run it only after review and the required release gates. See [deployment and configuration](docs/DEPLOYMENT.md).
