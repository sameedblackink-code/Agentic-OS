import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
from database import get_db, Lead
from services.qualification import qualify_lead
from services.audit_service import log_event, AuditAction
import json

router = APIRouter(prefix="/leads", tags=["leads"])

class LeadCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    budget: float
    property_type: str
    location: Optional[str] = None
    timeline_months: Optional[int] = None
    needs_to_sell: Optional[bool] = None
    purpose: Optional[str] = None
    needs_financing: Optional[bool] = None
    contact_time: Optional[str] = None

class LeadResponse(BaseModel):
    id: str
    name: str
    email: str
    budget: float
    property_type: str
    qualification_status: str
    qualification_score: int
    qualification_reason: str
    created_at: str

    class Config:
        from_attributes = True

@router.post("/", response_model=LeadResponse, status_code=201)
def create_lead(payload: LeadCreate, db: Session = Depends(get_db)):
    lead_id = str(uuid.uuid4())

    # Run qualification engine
    result = qualify_lead(
        budget=payload.budget,
        property_type=payload.property_type,
        timeline_months=payload.timeline_months,
        location=payload.location,
        needs_to_sell=payload.needs_to_sell,
        purpose=payload.purpose,
        needs_financing=payload.needs_financing,
        contact_time=payload.contact_time
    )

    # Persist lead
    lead = Lead(
        id=lead_id,
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        budget=payload.budget,
        property_type=payload.property_type,
        location=payload.location,
        timeline_months=payload.timeline_months,
        needs_to_sell=payload.needs_to_sell,
        purpose=payload.purpose,
        needs_financing=payload.needs_financing,
        contact_time=payload.contact_time,
        qualification_status=result.status,
        qualification_score=result.score,
        qualification_reason=result.reason
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    # Write audit event — this MUST happen after every significant action
    action = AuditAction.LEAD_QUALIFIED if result.status == "qualified" else AuditAction.LEAD_NOT_QUALIFIED
    log_event(
        db=db,
        actor="system",
        action_type=action,
        entity_type="lead",
        entity_id=lead_id,
        metadata_json=json.dumps({
            "score": result.score,
            "threshold": 6,
            "reason": result.reason,
            "budget": payload.budget,
            "property_type": payload.property_type
        })
    )

    return LeadResponse(
        id=lead.id,
        name=lead.name,
        email=lead.email,
        budget=lead.budget,
        property_type=lead.property_type,
        qualification_status=lead.qualification_status,
        qualification_score=lead.qualification_score,
        qualification_reason=lead.qualification_reason,
        created_at=str(lead.created_at)
    )

@router.get("/{lead_id}")
def get_lead(lead_id: str, db: Session = Depends(get_db)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead

@router.get("/")
def list_leads(db: Session = Depends(get_db)):
    return db.query(Lead).order_by(Lead.created_at.desc()).all()

from database import GeneratedEmail

@router.post("/{lead_id}/generate-email")
async def generate_email(lead_id: str, db: Session = Depends(get_db)):
    from services.llm import call_llm

    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if lead.qualification_status != "qualified":
        raise HTTPException(status_code=400, detail="Email can only be generated for qualified leads")

    # Build the prompt
    prompt = f"""You are a real estate consultant assistant for a boutique Lisbon property consultancy.

Write a personalised outreach email for the following lead:
- Name: {lead.name}
- Property Interest: {lead.property_type}
- Budget: €{lead.budget:,.0f}
- Preferred Location: {lead.location or 'Lisbon area'}
- Timeline: {f"{lead.timeline_months} months" if lead.timeline_months else "flexible"}

Requirements:
- Professional but warm tone
- Reference specific details about their property search
- Include a clear call to action to schedule a consultation
- Keep it under 200 words
- Output format: JSON with keys "subject" and "body"
- Output ONLY the JSON, no explanation
"""

    # Log the request BEFORE the LLM call
    import os
    email_id = str(uuid.uuid4())
    log_event(
        db=db,
        actor="system",
        action_type=AuditAction.EMAIL_GENERATION_REQUESTED,
        entity_type="email",
        entity_id=email_id,
        llm_model=os.getenv("LLM_MODEL", "claude-sonnet-4-20250514"),
        prompt_snapshot=prompt,
        metadata_json=json.dumps({"lead_id": lead_id})
    )

    # Call the LLM
    try:
        result = await call_llm(prompt=prompt)
        output_text = result["output"]

        # Parse JSON from LLM output
        import re
        json_match = re.search(r'\{.*\}', output_text, re.DOTALL)
        if json_match:
            email_data = json.loads(json_match.group())
        else:
            email_data = {"subject": "Your Property Search in Lisbon", "body": output_text}

        subject = email_data.get("subject", "Your Property Search in Lisbon")
        body = email_data.get("body", output_text)

    except Exception as e:
        log_event(
            db=db, actor="system",
            action_type=AuditAction.EMAIL_GENERATION_FAILED,
            entity_type="email", entity_id=email_id,
            metadata_json=json.dumps({"error": str(e)})
        )
        raise HTTPException(status_code=500, detail=f"LLM call failed: {str(e)}")

    # Persist the generated email
    email = GeneratedEmail(
        id=email_id, lead_id=lead_id,
        subject=subject, body=body,
        llm_model=result["model"],
        prompt_used=prompt
    )
    db.add(email)
    db.commit()

    # Log completion WITH full output
    log_event(
        db=db, actor="system",
        action_type=AuditAction.EMAIL_GENERATION_COMPLETED,
        entity_type="email", entity_id=email_id,
        llm_model=result["model"],
        prompt_snapshot=prompt,
        output_snapshot=body,
        metadata_json=json.dumps({"lead_id": lead_id, "subject": subject})
    )

    return {"id": email_id, "subject": subject, "body": body, "lead_id": lead_id}


class EmailPayload(BaseModel):
    subject: str
    body: str

@router.post("/parse-email", response_model=LeadResponse, status_code=201)
async def parse_email_route(payload: EmailPayload, db: Session = Depends(get_db)):
    from services.email_parser import parse_lead_email

    # Parse raw email
    extracted_data = await parse_lead_email(payload.subject, payload.body)

    # Run qualification
    result = qualify_lead(
        budget=extracted_data["budget"],
        property_type=extracted_data["property_type"],
        timeline_months=extracted_data["timeline_months"],
        location=extracted_data["location"],
        needs_to_sell=extracted_data["needs_to_sell"],
        purpose=extracted_data["purpose"],
        needs_financing=extracted_data["needs_financing"],
        contact_time=extracted_data["contact_time"]
    )

    lead_id = str(uuid.uuid4())

    # Create Lead
    lead = Lead(
        id=lead_id,
        name=extracted_data["name"],
        email=extracted_data["email"],
        phone=extracted_data["phone"],
        budget=extracted_data["budget"],
        property_type=extracted_data["property_type"],
        location=extracted_data["location"],
        timeline_months=extracted_data["timeline_months"],
        needs_to_sell=extracted_data["needs_to_sell"],
        purpose=extracted_data["purpose"],
        needs_financing=extracted_data["needs_financing"],
        contact_time=extracted_data["contact_time"],
        qualification_status=result.status,
        qualification_score=result.score,
        qualification_reason=result.reason
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    # Log audit event
    action = AuditAction.LEAD_QUALIFIED if result.status == "qualified" else AuditAction.LEAD_NOT_QUALIFIED
    log_event(
        db=db,
        actor="email_parsing_agent",
        action_type=action,
        entity_type="lead",
        entity_id=lead_id,
        metadata_json=json.dumps({
            "source": "email_parsed",
            "subject": payload.subject,
            "score": result.score,
            "threshold": 6,
            "reason": result.reason,
            "budget": extracted_data["budget"],
            "property_type": extracted_data["property_type"]
        })
    )

    return LeadResponse(
        id=lead.id,
        name=lead.name,
        email=lead.email,
        budget=lead.budget,
        property_type=lead.property_type,
        qualification_status=lead.qualification_status,
        qualification_score=lead.qualification_score,
        qualification_reason=lead.qualification_reason,
        created_at=str(lead.created_at)
    )


