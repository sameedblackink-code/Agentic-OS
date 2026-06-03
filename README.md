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
# Fill in ANTHROPIC_API_KEY in .env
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
1. **Lead Ingestion & Qualification Engine:** Rule-based scoring with immediate audit logging of outcomes.
2. **LLM Email Generation:** Secure generation logging full prompts and outputs.
3. **Ad Creative & Human Approval Gate:** Creatives require explicit human review before launching.
4. **Meta Ads MCP Stub:** Complete Meta Ads payload construction mimicking a real API request before mocking success.

## Audit Log Design
Every significant action produces an immutable row in the `audit_log` table. 
The audit log enforces append-only at the application layer in this test (via the `audit_service.py` functions). In a production PostgreSQL environment, this would be enforced at the database role level via an INSERT-only role with no UPDATE/DELETE permissions to guarantee compliance.

## Meta Ads Stub Documentation
The Meta Ads integration is a documented stub. The full campaign payload is constructed and logged to the immutable audit trail before mock submission. This guarantees the intent is recorded faithfully before any third-party requests execute. To migrate to production, the `_mock_meta_submission()` call in `services/meta_stub.py` would simply be swapped for a real MCP network request.

## Assumptions Made
- Qualification thresholds are configurable assumptions. In production, these would be stored in a config table controlled by the client.
- The Meta Ad account IDs are mock strings and should be substituted for the actual Meta Ads account details.

## Production Differences
- SQLite will be replaced by PostgreSQL.
- PII handling will be updated to allow "soft nulling" of lead details while maintaining the audit log history.
- The Meta Ads Stub will be replaced with an active API call.
- Authentication/Authorization rules will restrict who can hit the `PATCH /creatives/{id}/review` endpoint.

## Environment Variables
- `DATABASE_URL`: Path to DB (Defaults to sqlite)
- `LLM_PROVIDER`: `anthropic` or `openai`
- `ANTHROPIC_API_KEY`: API Key for Claude

