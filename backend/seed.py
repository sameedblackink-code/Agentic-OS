import uuid
from database import SessionLocal, create_tables, Lead
from datetime import datetime

create_tables()
db = SessionLocal()

sample_leads = [
    {
        "id": str(uuid.uuid4()),
        "name": "Maria Santos",
        "email": "maria.santos@example.com",
        "phone": "+351912345678",
        "budget": 350000.0,
        "property_type": "apartment",
        "location": "Lisbon — Alfama",
        "timeline_months": 3,
        "needs_to_sell": False,
        "purpose": "investment",
        "needs_financing": False,
        "contact_time": "afternoon"
    },
    {
        "id": str(uuid.uuid4()),
        "name": "João Ferreira",
        "email": "joao.ferreira@example.com",
        "phone": "+351967891234",
        "budget": 120000.0,
        "property_type": "apartment",
        "location": "Porto",
        "timeline_months": 12,
        "needs_to_sell": True,
        "purpose": "own use",
        "needs_financing": True,
        "contact_time": "morning"
    },
    {
        "id": str(uuid.uuid4()),
        "name": "Ana Costa",
        "email": "ana.costa@example.com",
        "phone": "+351934567890",
        "budget": 750000.0,
        "property_type": "villa",
        "location": "Cascais",
        "timeline_months": 6,
        "needs_to_sell": False,
        "purpose": "own use",
        "needs_financing": True,
        "contact_time": "evening"
    },
]

from services.qualification import qualify_lead

for lead_data in sample_leads:
    result = qualify_lead(
        budget=lead_data["budget"],
        property_type=lead_data["property_type"],
        timeline_months=lead_data.get("timeline_months"),
        location=lead_data.get("location"),
        needs_to_sell=lead_data.get("needs_to_sell"),
        purpose=lead_data.get("purpose"),
        needs_financing=lead_data.get("needs_financing"),
        contact_time=lead_data.get("contact_time")
    )
    lead_data["qualification_status"] = result.status
    lead_data["qualification_score"] = result.score
    lead_data["qualification_reason"] = result.reason
    
    lead = Lead(**lead_data)
    db.add(lead)

db.commit()
print(f"Seeded {len(sample_leads)} leads successfully with qualification scores.")
db.close()

