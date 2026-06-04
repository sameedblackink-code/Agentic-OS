# Agentic OS — Technical Test Submission

## What This Is
This is an AI-governed real estate platform prototype with an immutable audit trail. It demonstrates the ability to deliver a governed, auditable, AI-integrated system that adheres strictly to AI governance requirements.

## Quick Start (2 commands)

### Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate | Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Default is LLM_PROVIDER=mock — runs end-to-end with no API key.
# For live generation, set LLM_PROVIDER + the matching key in .env (see Stubs & Mocks below).
python seed.py
uvicorn main:app --reload
```

### Frontend (New terminal)
```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Architecture Overview
The system uses a Next.js (Pages router) frontend communicating with a FastAPI Python backend. The backend persists all data to SQLite via SQLAlchemy. The core architectural principle is that every capability writes to the immutable audit log first.

## The 4 Capabilities
1. **Lead Ingestion & Qualification Engine:** Rule-based scoring with 8 dimensions (+1 to +3 points). Score >= 6 is qualified. Immediate audit logging of outcomes.
2. **LLM Email Generation:** Secure generation logging full prompts and outputs.
3. **Ad Creative & Human Approval Gate:** Creatives require explicit human review before launching.
4. **Meta Ads MCP Stub:** Complete Meta Ads payload construction mimicking a real API request before mocking success.

## Stubs & Mocks (Honest Disclosure)
Per the test rules, everything stubbed, mocked, or faked is listed here explicitly. Nothing below is presented elsewhere as a real integration.

| Component | Status | Detail |
|---|---|---|
| **LLM (email + creative copy)** | Real-capable, **mock by default** | Ships with `LLM_PROVIDER=mock` so a clean clone runs end-to-end with no API key. In mock mode `call_llm()` returns deterministic templated text and the audit trail records the model as `mock-llm` (or `mock-llm-fallback` if a real provider is configured but the key is missing). Set `LLM_PROVIDER=gemini\|anthropic\|openai` + the matching key for live calls — real provider clients are implemented in `services/llm.py`. |
| **Ad image generation** | **Stub** | No image model is called. A static stock photo is chosen by property type and logged honestly as model `static-stock-asset-stub` (`stub: true` in the audit metadata). Production path: swap in a real text-to-image call and log the actual model + asset. |
| **Meta Ads campaign** | **Documented stub** | The full Meta Marketing API payload is constructed and logged to the immutable audit trail before a mock success response is returned. No network call is made. See `services/meta_stub.py`. The transport is a plain function, not an actual MCP server — production would route this through the Meta Ads MCP server (only `_mock_meta_submission()` changes). |
| **Email sending** | Not implemented | Emails are generated and stored, not delivered. Deliverability infra (SendGrid, SPF/DKIM/DMARC) is full-scope, out of test scope. |
| **Analytics trend chart** | Real data, zero-filled | The 7-day lead trend uses real per-day counts, zero-filled for empty days. No synthetic counts. |

## Audit Log Design — Tamper-Evident Hash Chain
Every significant action produces an append-only row in the `audit_log` table, written only through `audit_service.log_event()` (no UPDATE/DELETE exists anywhere in the code).

Immutability here is **verifiable, not just promised**. Each row is sealed into a SHA-256 hash chain:

```
entry_hash = sha256(row_content + prev_hash)   # plus a monotonic `seq`
```

- `GET /audit/verify` recomputes the entire chain and returns `valid: true` with the head hash, or pinpoints the first broken `seq` if any historical row was edited, deleted, or reordered.
- The **Verify Chain Integrity** button on the Audit page surfaces this in the UI — a one-click proof for the demo. (Try it, then edit a row directly in the DB and re-run: it flips to "TAMPERING DETECTED".)

**Production hardening (documented, not built here):** INSERT-only Postgres role so even a buggy code path can't mutate the table; `seq` from a DB sequence to remove the concurrency race; periodic anchoring of the head hash to write-once storage (e.g. S3 Object Lock).

## Meta Ads — MCP Tool-Call Stub
The Meta Ads integration is a **documented stub** that models the real **MCP (Model Context Protocol) tool-call contract**. On launch, the platform builds a JSON-RPC `tools/call` envelope targeting the `meta-ads-mcp` server's `create_campaign` tool, logs that intent to the immutable audit trail, then records the returned `CallToolResult`. No live MCP server is run and no Meta API request is made — see `services/meta_stub.py`. The architectural point: the platform never calls Meta directly; it issues a governed MCP tool call, and that boundary is where the approval gate and audit logging sit. To go live, swap `_mock_meta_submission()` for an MCP client `session.call_tool("create_campaign", arguments)` — the envelope and audit logging are unchanged.

## Assumptions & Scoring Logic
- **Qualification Logic (8 Dimensions)**:
  - **Preferred Area (`location`)**: Filled = `+1`
  - **Property Type (`property_type`)**: Filled = `+1`
  - **Need to sell current home first (`needs_to_sell`)**: No = `+2` | Yes = `+1`
  - **Purpose (`purpose`)**: Either filled ("own use" / "investment") = `+1`
  - **Target Budget (`budget`)**: Any budget entered = `+1`
  - **Timeline urgency (`timeline_months`)**: < 3 months = `+3` | 3–6 months = `+2` | 6+ months = `+1`
  - **Bank financing info (`needs_financing`)**: Filled = `+1`
  - **Best contact time (`contact_time`)**: Filled = `+1`
  
  Leads scoring **&ge; 6** are marked as **Qualified**, while those scoring **&lt; 6** are marked as **Not Qualified**.
- **Configurability**: In production, these qualification rules and threshold scores are fully configurable by the consultants and the marketing team (confirmed via Q5).
- **Meta Ad Account**: The Meta Ad account IDs are mock strings and should be substituted for the actual Meta Ads account details.
- **Inbound Lead Channels**: Leads originate from Real Estate Portals (e.g. Idealista, Imovirtual), Landing Page forms, Meta Lead Ads, and WhatsApp. For the test, we simulate web form submissions and raw portal email parsing.

## Production Differences
- SQLite will be replaced by PostgreSQL.
- PII handling will be updated to allow "soft nulling" of lead details while maintaining the audit log history.
- The Meta Ads Stub will be replaced with an active API call.
- Authentication/Authorization rules will restrict who can hit the `PATCH /creatives/{id}/review` endpoint.

## Environment Variables
- `DATABASE_URL`: Path to DB (defaults to SQLite)
- `LLM_PROVIDER`: `mock` (default, no key needed) | `gemini` | `anthropic` | `openai`
- `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`: key for the matching provider (only needed when not in mock mode)
- `LLM_MODEL`: model name for the selected provider

