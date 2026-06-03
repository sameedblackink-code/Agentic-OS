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
    },
]

for lead_data in sample_leads:
    lead = Lead(**lead_data)
    db.add(lead)

db.commit()
print(f"Seeded {len(sample_leads)} leads successfully.")
db.close()
