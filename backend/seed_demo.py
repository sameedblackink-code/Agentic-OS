"""
Demo seeder — populates a realistic, client-ready pipeline.

Unlike seed.py (which only creates leads), this drives the REAL API endpoints via
FastAPI's TestClient, so everything you see on the dashboard and in the audit trail
is exactly what the running app produces — and the audit hash chain stays valid
(GET /audit/verify will return valid: true after running this).

Runs in mock-LLM mode, so NO API key is required. Email/creative copy will be the
deterministic mock text; set LLM_PROVIDER + a real key in .env and re-run if you
want live AI-generated copy in the demo data.

Usage:
    cd backend
    python seed_demo.py          # wipes agentic.db and rebuilds a full demo pipeline
"""
import os
import sys

# Windows consoles default to cp1252 and choke on the symbols below — force UTF-8.
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

# Force deterministic, key-free generation BEFORE the app imports.
os.environ.setdefault("LLM_PROVIDER", "mock")
os.environ.setdefault("DATABASE_URL", "sqlite:///./agentic.db")

# Fresh start so counts are clean and the chain begins at genesis.
if os.path.exists("agentic.db"):
    os.remove("agentic.db")

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402  (triggers create_tables())

client = TestClient(main.app)

# ── Leads: 5 qualified (varied profiles) + 2 not-qualified ────────────────────
LEADS = [
    {
        "name": "Maria Santos", "email": "maria.santos@gmail.com", "phone": "+351912345678",
        "budget": 350000, "property_type": "apartment", "location": "Lisbon — Alfama",
        "timeline_months": 2, "needs_to_sell": False, "purpose": "investment",
        "needs_financing": False, "contact_time": "afternoon",
    },
    {
        "name": "Ana Costa", "email": "ana.costa@outlook.com", "phone": "+351934567890",
        "budget": 750000, "property_type": "villa", "location": "Cascais",
        "timeline_months": 6, "needs_to_sell": False, "purpose": "own use",
        "needs_financing": True, "contact_time": "evening",
    },
    {
        "name": "Carlos Mendes", "email": "carlos.mendes@gmail.com", "phone": "+351961112233",
        "budget": 480000, "property_type": "apartment", "location": "Lisbon — Chiado",
        "timeline_months": 1, "needs_to_sell": False, "purpose": "own use",
        "needs_financing": False, "contact_time": "morning",
    },
    {
        "name": "Sofia Rodrigues", "email": "sofia.rodrigues@empresa.pt", "phone": "+351966778899",
        "budget": 900000, "property_type": "commercial", "location": "Lisbon — Avenida da Liberdade",
        "timeline_months": 4, "needs_to_sell": False, "purpose": "investment",
        "needs_financing": False, "contact_time": "afternoon",
    },
    {
        "name": "João Ferreira", "email": "joao.ferreira@gmail.com", "phone": "+351967891234",
        "budget": 260000, "property_type": "apartment", "location": "Porto",
        "timeline_months": 5, "needs_to_sell": True, "purpose": "own use",
        "needs_financing": True, "contact_time": "morning",
    },
    {
        "name": "Pedro Alves", "email": "pedro.alves@gmail.com", "phone": None,
        "budget": 200000, "property_type": "apartment", "location": None,
        "timeline_months": 18, "needs_to_sell": None, "purpose": None,
        "needs_financing": None, "contact_time": None,
    },
    {
        "name": "Teresa Lima", "email": "teresa.lima@gmail.com", "phone": None,
        "budget": 95000, "property_type": "apartment", "location": None,
        "timeline_months": None, "needs_to_sell": None, "purpose": None,
        "needs_financing": None, "contact_time": None,
    },
]


def main_seed():
    created = []
    print("Creating leads…")
    for payload in LEADS:
        r = client.post("/leads/", json=payload)
        r.raise_for_status()
        lead = r.json()
        created.append(lead)
        print(f"  • {lead['name']:<16} score {lead['qualification_score']:>2}  →  {lead['qualification_status']}")

    qualified = [l for l in created if l["qualification_status"] == "qualified"]

    # Generate outreach emails for the first four qualified leads.
    print("\nGenerating outreach emails (qualified leads)…")
    for lead in qualified[:4]:
        r = client.post(f"/leads/{lead['id']}/generate-email")
        r.raise_for_status()
        print(f"  • email drafted for {lead['name']}")

    # Generate ad creatives for four qualified leads, then mix the review outcomes.
    print("\nGenerating ad creatives + applying human review…")
    creatives = []
    for lead in qualified[:4]:
        r = client.post(f"/creatives/generate/{lead['id']}")
        r.raise_for_status()
        creatives.append((lead, r.json()))
        print(f"  • creative generated for {lead['name']} (pending_approval)")

    # Review outcomes: approve 2, reject 1, leave 1 pending.
    decisions = [
        ("approve", "marketing_lead", "On-brand, budget-appropriate. Approved for launch."),
        ("approve", "marketing_lead", "Strong headline. Approved."),
        ("reject", "marketing_lead", "Tone too aggressive for a boutique brand — regenerate."),
        # 4th left untouched → stays pending_approval
    ]
    approved = []
    for (lead, creative), decision in zip(creatives, decisions):
        action, reviewer, notes = decision
        r = client.patch(f"/creatives/{creative['id']}/review",
                         json={"action": action, "reviewer": reviewer, "notes": notes})
        r.raise_for_status()
        print(f"  • {lead['name']}: creative {r.json()['status'].upper()} by {reviewer}")
        if action == "approve":
            approved.append((lead, creative))
    if len(creatives) > len(decisions):
        leftover_lead, _ = creatives[-1]
        print(f"  • {leftover_lead['name']}: creative left PENDING (awaiting review)")

    # Launch Meta campaigns (via MCP stub) for approved creatives only.
    print("\nLaunching Meta campaigns via MCP stub (approved creatives)…")
    for lead, creative in approved:
        r = client.post("/campaigns/launch",
                       json={"creative_id": creative["id"], "daily_budget_eur": 25.0,
                             "reviewer": "marketing_lead"})
        r.raise_for_status()
        camp = r.json()
        print(f"  • {lead['name']}: campaign {camp['meta_response']['mock_campaign_id']} (PAUSED)")

    # Sanity: confirm the audit chain is intact.
    v = client.get("/audit/verify").json()
    audit_count = len(client.get("/audit/?limit=1000").json())

    print("\n" + "=" * 56)
    print("DEMO DATA READY")
    print("=" * 56)
    print(f"  Leads:            {len(created)}  ({len(qualified)} qualified, {len(created) - len(qualified)} not qualified)")
    print(f"  Creatives:        {len(creatives)}  ({len(approved)} approved, 1 rejected, 1 pending)")
    print(f"  Campaigns:        {len(approved)}  (Meta MCP stub, paused)")
    print(f"  Audit entries:    {audit_count}")
    print(f"  Chain integrity:  {'VALID ✓' if v.get('valid') else 'BROKEN ✗'}  ({v.get('verified_entries')}/{v.get('total_entries')})")
    print("=" * 56)
    print("Start the app:  uvicorn main:app --reload   (then open the frontend)")


if __name__ == "__main__":
    main_seed()
