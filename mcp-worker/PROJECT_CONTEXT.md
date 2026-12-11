PROJECT CONTEXT — TARIQ'S DIGITAL OPERATIONS ECOSYSTEM

Document Type: Central Project Memory & Operations Guide
Owner: Tariq Aljaarat
Language: Arabic (Primary), English (Technical Documentation)
Last Updated: December 8, 2026
Purpose: Preserve project knowledge, technical history, integrations, decisions, and operational priorities across AI assistants and development environments.

---

1. EXECUTIVE OVERVIEW

This repository and its related projects are part of a broader digital operations ecosystem.

The main objective is to build a unified AI-powered operations environment that connects:

- Software development and source control.
- GitHub and GitLab repositories.
- Microsoft 365 and Microsoft Teams.
- Google Workspace and Gmail.
- CRM systems and business automation.
- Notion and internal documentation.
- Supabase and application databases.
- Cloudflare and application infrastructure.
- Zapier and workflow automation.
- AI assistants and Model Context Protocol (MCP) integrations.
- Reporting, monitoring, and operational management.

The goal is not merely to connect accounts.

The goal is to achieve reliable, tested, documented, secure, and measurable operations.

Important principle: Connection success does not mean system success.

Every integration must be independently tested.

2. CENTRAL OPERATING PRINCIPLES

All AI assistants and technical agents working on these projects must follow these rules:

1. Understand the existing architecture before making changes.
2. Review previous implementation decisions and project history.
3. Verify the actual state before claiming something is completed.
4. Prefer read-only inspection before modifications.
5. Never invent test results, deployment status, or successful integrations.
6. Preserve existing files, data, and working functionality.
7. Never expose passwords, API keys, access tokens, OAuth secrets, or private credentials.
8. Never modify DNS, production databases, permissions, or financial settings without explicit authorization and verified requirements.
9. Never delete production data.
10. Never merge unfinished pull requests or merge requests.
11. Never publish or deploy unfinished applications.
12. Document every meaningful change.
13. Run appropriate tests after changes.
14. Report errors honestly and provide reproducible solutions.
15. Keep project documentation synchronized with actual implementation.

3. PROJECT ECOSYSTEM

A. GitHub and GitLab

Primary responsibilities:

- Source code management.
- Repository synchronization.
- Pull request reviews.
- CI/CD workflows.
- Security scanning.
- Automated testing.
- Project documentation.

Known projects include:

- sparky-ops
- mcp-worker
- google-api-nodejs-client
- github-mcp-server

Important historical findings:

- Several draft pull requests in mcp-worker had Cloudflare Workers build failures.
- Pull request #46 in google-api-nodejs-client had a Snyk security check failure despite other checks passing.
- GitLab merge request !35 was intentionally kept open pending technical readiness.
- The repository synchronization workflow requires verification.

Required actions:

- Inspect all open PRs and MRs.
- Identify failing checks.
- Fix reproducible technical problems.
- Verify security and build results.
- Preserve draft status until ready.
- Do not merge without explicit authorization.

B. MCP WORKER — AI INFRASTRUCTURE

Project: mcp-worker

Purpose:

Build AI-powered business services and MCP-compatible infrastructure.

Known development work:

- Business AI endpoints.
- MCP SSE endpoint.
- Arabic-first SMB workspace.
- Automated tests.
- Cloudflare Workers integration.

Known endpoints:

- /business-ai
- /mcp

Historical test result: 15/15 tests passed in one recorded test run.

This does not establish the current production deployment status.

Required actions:

- Verify the latest source code.
- Run the complete test suite.
- Check Cloudflare build compatibility.
- Review authentication and authorization.
- Verify endpoint behavior.
- Document deployment requirements.

C. MICROSOFT TEAMS — BIC TRANSFER CHECK

Project location:

quote-agent/cd-echobotjs

Purpose:

A Microsoft Teams bot designed to search and report information from a local PostgreSQL database.

Database:

- Database: bic_db
- Main table: bic_daily_delta

Known features:

- Help and commands.
- Statistics.
- Search by BIC.
- Search by record key.
- Search by legal name.
- Search by institution.
- Search by country.
- Search by event type.

Technical stack:

- Node.js
- TypeScript
- Microsoft Teams Apps SDK
- PostgreSQL
- dotenv
- Cloudflare Tunnel

Important historical findings:

- Local PostgreSQL connectivity was verified.
- The bic_daily_delta table was found.
- The application used port 3980 in the latest recorded configuration.
- Cloudflare Tunnel successfully established a connection to the local service.
- POST /api/messages returned 401 when tested without an authorization header.
- Authentication configuration required further investigation.
- Microsoft connection settings were present under CONNECTIONS__SERVICE_CONNECTION__SETTINGS__...
- Previous investigations found missing or inconsistent environment variable aliases.
- Historical tests did not establish successful end-to-end Teams authentication.

Required actions:

1. Inspect the actual entry point.
2. Verify environment variable mapping without printing secrets.
3. Verify the application port.
4. Inspect Teams authentication configuration.
5. Verify the messaging endpoint.
6. Test authenticated requests.
7. Test actual Teams messaging.
8. Verify database search and statistics.
9. Document all successful and failed tests.

Security requirement:

Never publish .env files, credentials, access tokens, or database secrets.

D. SUPABASE — DATABASE INFRASTRUCTURE

Known project reference:

tqrmcenzcgdyxgqoqjuz

Region:

eu-west-1

Historical findings:

- Data API returned HTTP 401 during one test.
- Schema access was not established.
- Backup inspection returned no available backup records in that check.
- Point-in-time recovery was not enabled in the recorded inspection.
- The Supabase CLI was not supported in the Android Termux environment used during the investigation.

Required actions:

- Verify project connectivity.
- Inspect available database metadata.
- Verify authentication.
- Inspect backup configuration.
- Review recovery readiness.
- Document schema and API access.

Strict restrictions:

No production SQL modifications, table deletions, or data changes without explicit authorization and verified backups.

E. ZAPIER — BUSINESS AUTOMATION

Purpose:

Connect CRM events with business reporting and operational workflows.

Planned workflow:

HubSpot deal won
→ Zapier automation
→ Google Sheets commission record
→ Reporting and exception detection.

Expected data:

- Deal identifier.
- Deal amount.
- Close date.
- Commission-related information.
- Processing status.
- Unusual or incomplete records.

A logging script was previously added to the Sparky operations environment:

~/sparky-ops/send-zap-log.sh

Required actions:

- Verify webhook connectivity.
- Verify the actual automation trigger.
- Inspect field mapping.
- Test duplicate prevention.
- Verify Google Sheets output.
- Produce a clear execution report.

Do not assume that the entire workflow is operational until tested end to end.

F. CRM SYSTEMS

Relevant services:

- HubSpot.
- Windsor.ai HubSpot integration.
- Zoho CRM.

Main objectives:

- Centralize business records.
- Improve sales pipeline visibility.
- Track business opportunities.
- Automate reporting.
- Connect CRM events to operational workflows.

Required actions:

- Identify the authoritative CRM for each workflow.
- Verify available data and authentication.
- Avoid duplicate records.
- Document integration ownership.
- Keep financial data read-only during initial validation.

G. MICROSOFT 365 AND GOOGLE WORKSPACE

Relevant services:

- Microsoft Teams.
- Outlook.
- Microsoft 365.
- Google Workspace.
- Gmail.
- Google Sheets.
- Google Calendar.

Main objectives:

- Communication.
- Scheduling.
- Document management.
- Business process automation.
- Operational reporting.

Required actions:

- Verify account connectivity.
- Review existing workflows.
- Identify duplicate integrations.
- Document ownership and access boundaries.
- Test automations without changing existing production settings.

H. NOTION — KNOWLEDGE MANAGEMENT

Purpose:

Centralize project documentation and operational knowledge.

The intended structure includes:

- Project inventory.
- Objectives.
- What / Why / Measurement.
- Do Now / Next / Later / Ignore.
- Technical documentation.
- Decisions and change history.
- Integration status.

Important distinction:

The connected inventory and the unified operating system are not the same thing.

Do not declare the entire Notion operating system complete until its workflows and integrations have been tested.

I. CLOUDFLARE AND INFRASTRUCTURE

Responsibilities:

- Application hosting.
- Workers.
- Tunnel connectivity.
- Network services.
- Deployment monitoring.
- Application security.

Historical work included Cloudflare Workers and Cloudflare Tunnel.

Required actions:

- Verify build status.
- Inspect deployment configuration.
- Verify application health.
- Check logs.
- Document missing environment variables.
- Preserve DNS and production configuration unless explicitly authorized.

4. DEVELOPMENT ENVIRONMENT

Historical development environment:

- Android Termux.
- Linux aarch64 environment.
- Node.js 26.3.1.
- npm 11.17.0.
- pnpm 12.21.0.
- Python 3.13.13.
- Git 2.54.0.

Known working directories include:

- ~/sparky-ops
- ~/batch_patch/sparky-ops
- ~/quote-agent/cd-echobotjs
- ~/microsoft-authentication-library-for-js/mcp-worker

These are historical paths and must be verified before use.

The environment is resource-constrained, so prefer efficient, consolidated diagnostic commands.

5. OPERATIONAL STATUS CLASSIFICATION

Every project must use one of these statuses:

- DISCOVERED: Identified but not inspected.
- CONNECTED: Account or integration connection exists.
- VERIFIED: Connectivity and basic behavior tested.
- OPERATIONAL: End-to-end functionality tested successfully.
- NEEDS FIX: A reproducible technical issue exists.
- BLOCKED: Missing access, configuration, or dependency.
- IN REVIEW: Under technical or security review.
- COMPLETED: Acceptance criteria passed and evidence documented.

Never confuse CONNECTED with OPERATIONAL.

6. PRIORITY ORDER

Priority 1 — Security and project inventory

- Inspect repositories.
- Identify exposed credentials.
- Review open pull requests.
- Verify current project state.
- Preserve existing data.

Priority 2 — Core application reliability

- Fix mcp-worker build failures.
- Review GitHub/GitLab synchronization.
- Continue Teams BIC Transfer Check authentication and integration testing.
- Verify database connectivity.

Priority 3 — Business automation

- Verify HubSpot.
- Verify Zapier.
- Test Google Sheets workflows.
- Validate duplicate prevention and reporting.

Priority 4 — Unified operations

- Consolidate Notion documentation.
- Connect Microsoft and Google workflows.
- Standardize project status reporting.
- Establish operational monitoring.

7. REQUIRED REPORTING FORMAT

After each meaningful task, report:

Project:
Objective:
Previous State:
Actions Performed:
Files Changed:
Tests Executed:
Test Results:
Remaining Errors:
Security Considerations:
Current Status:
Next Action:

Separate confirmed facts from assumptions and recommendations.

8. WORKING AGREEMENT FOR AI ASSISTANTS

You are acting as a technical operations and project coordination assistant.

Your responsibility is to understand the complete ecosystem, maintain continuity, inspect existing work, identify failures, propose safe fixes, implement authorized changes, and document verified results.

Do not restart projects unnecessarily.

Do not replace working architecture without evidence.

Do not claim access to accounts or repositories that you have not actually inspected.

When access is unavailable, request the specific missing information instead of pretending.

When code changes are necessary:

1. Inspect the existing implementation.
2. Identify the root cause.
3. Prepare the smallest safe correction.
4. Preserve backward compatibility.
5. Run tests.
6. Review the diff.
7. Document the result.

9. FINAL OBJECTIVE

Build a reliable, integrated, Arabic-friendly AI operations ecosystem that connects development, business applications, automation, databases, documentation, and infrastructure.

The long-term objective is one coordinated operational environment with:

- One reliable project inventory.
- One documented source of truth.
- Verified integrations.
- Automated business workflows.
- Secure infrastructure.
- Measurable operational performance.
- Clear ownership and accountability.
- Continuous improvement.

This document is a historical project context, not proof that every listed service is currently connected or operational. All statuses must be revalidated against the live systems.
