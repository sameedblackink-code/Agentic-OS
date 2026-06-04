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

## Decision 3: Tamper-Evident, Append-Only Audit Log (Hash Chain)

**Decision:** Make immutability *verifiable*, not just promised. Every
`audit_log` row is sealed into a SHA-256 hash chain: `entry_hash =
sha256(row_content + prev_hash)`, with a monotonic `seq`. A `GET
/audit/verify` endpoint recomputes the whole chain and reports the first
broken link.

**Rationale:** "Append-only enforced in the application layer" is a weak
claim on its own — a reviewer has to trust that no code path issues an
UPDATE. The hash chain removes the need for trust: editing, deleting, or
reordering *any* historical row changes its hash, which breaks every
subsequent `prev_hash` link, and `/audit/verify` flags the exact `seq`.
`log_event()` remains the single write path (no UPDATE/DELETE anywhere),
so the chain is only ever extended.

**Trade-off accepted:** Hashes are computed at the application layer and
`seq` is assigned per-process — fine for a single-process POC. Production
hardening (documented, not built here): enforce an INSERT-only Postgres
role so even a buggy code path cannot UPDATE/DELETE, assign `seq` from a
DB sequence to remove the race under concurrency, and periodically anchor
the head hash to external write-once storage (e.g. S3 Object Lock) so the
chain can't be silently rebuilt wholesale.

---

## Decision 4: Meta Ads as a Documented MCP Tool-Call Stub

**Decision:** Implement Meta Ads as a stub that models the real **MCP
tool-call contract** end to end — not just a Meta REST payload. The
platform builds a JSON-RPC `tools/call` envelope targeting a
`meta-ads-mcp` server's `create_campaign` tool, logs that *intent* to the
audit trail, then records the returned `CallToolResult`.

**Rationale:** The brief accepts a documented stub and asks whether the
MCP flow shows *real understanding*. The architecturally important point
is that the AI Broker never calls Meta's API directly — it issues a
governed MCP tool call, and the MCP boundary is exactly where the
human-approval gate and immutable logging sit. Modelling the envelope and
`CallToolResult` shows that boundary; faking a live socket would not. The
stub is isolated in `services/meta_stub.py` and honestly labelled as a
stub in code, README, and audit metadata.

**Production path:** Replace `_mock_meta_submission()` with an MCP client
`session.call_tool("create_campaign", arguments)` against the real
`meta-ads-mcp` server. Envelope construction, the approval gate, and
pre/post audit logging do not change.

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
