# Architecture Decision Record
## Agentic OS — Technical Test Submission
**Date:** June 3, 2026
**Author:** Sameed Ahmed

---

## Context

This ADR documents the key architectural decisions made during the 8-hour
technical test for the Agentic OS project — a governed, AI-integrated real
estate platform for a Lisbon boutique consultancy.

---

## Decision 1: SQLite over PostgreSQL

**Decision:** Use SQLite for the test environment.

**Rationale:** Zero configuration, no infrastructure dependency, repo is
fully portable — a reviewer can clone and run with two commands. The schema
is production-identical.

**Production path:** PostgreSQL with:
- Dedicated `audit_schema` with an `agentic_app_user` role that has
  INSERT-only permission on `audit_log` — no UPDATE/DELETE possible at
  the database level
- Row-level security for multi-tenant isolation
- Connection pooling via PgBouncer

---

## Decision 2: Single LLM Wrapper (`services/llm.py`)

**Decision:** All LLM calls route through one function (`call_llm()`),
not directly to provider SDKs.

**Rationale:** Provider-agnostic. Switching from Anthropic to OpenAI is
one environment variable change. Logging, retry logic, and timeout handling
live in one place. This directly addresses the EU AI Act requirement for
consistent output logging.

---

## Decision 3: Append-Only Audit Log (Application Layer)

**Decision:** Enforce immutability in the application layer for the test;
document production enforcement at the database level.

**Rationale:** `log_event()` is the only function that writes to
`audit_log`. It contains no UPDATE statements. No API endpoint provides
a route to modify or delete audit records. In production PostgreSQL, this
is enforced at the role level — the application cannot bypass it even
with a code bug.

**Trade-off accepted:** Application-layer enforcement is less rigorous than
DB-level enforcement. This is explicitly noted and the production path
documented.

---

## Decision 4: Meta Ads as a Documented Stub

**Decision:** Implement Meta Ads as a fully-documented stub that constructs
the real API payload and logs it to the audit trail.

**Rationale:** The test brief explicitly accepts this. A clean stub that
demonstrates understanding of the payload structure, approval gate logic,
and immutable logging is more valuable than a broken real integration.
The stub function is isolated in `services/meta_stub.py` — replacing it
with a real MCP server call requires changing only that one function.

**Production path:** Replace `_mock_meta_submission()` with a call to
the Meta Ads MCP server. The surrounding architecture does not change.

---

## Trade-Offs Accepted in This Test

- No JWT authentication or RBAC (Sprint 1 in the full project)
- No background job queue — LLM calls block the HTTP response (Redis +
  Celery would be used in production for async processing)
- No automated tests written (would be the first thing added post-test)
- SQLite instead of PostgreSQL
- Qualification thresholds are hardcoded (production: stored in
  configurable rules table the client controls)

---

## What I'd Do Differently With More Time

1. PostgreSQL with INSERT-only audit role enforced at DB level
2. JWT authentication and RBAC (consultant vs manager vs admin roles)
3. Redis + Celery for async LLM calls so the UI doesn't block
4. Real Meta Ads MCP connection with sandbox account
5. Test suite: pytest for backend, Playwright for E2E
6. Email sending via SendGrid (deliverability infrastructure)
7. ADR tooling — use `adr-tools` CLI for consistent ADR management

---

## How This Scales to the Full Agentic OS Scope

The audit log table design is already production-aligned — no changes
needed. The `log_event()` function scales to any new action type.
The LLM wrapper supports additional providers and models with no
architectural change. The human approval gate pattern (`pending_approval`
→ `approved`/`rejected`) repeats unchanged across the full platform —
document approvals, contract approvals, marketing material sign-offs.
The qualification engine is already designed to accept configurable
rules; moving from hardcoded thresholds to a DB-backed config table
is a one-sprint change.
