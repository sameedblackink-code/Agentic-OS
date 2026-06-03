import uuid, os, json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db, AdCreative, Lead
from services.audit_service import log_event, AuditAction
from services.llm import call_llm
from datetime import datetime
from pydantic import BaseModel

router = APIRouter(prefix="/creatives", tags=["creatives"])

@router.post("/generate/{lead_id}", status_code=201)
async def generate_creative(lead_id: str, db: Session = Depends(get_db)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if lead.qualification_status != "qualified":
        raise HTTPException(status_code=400, detail="Creative can only be generated for qualified leads")

    prompt = f"""You are an expert real estate advertising copywriter in Lisbon, Portugal.

Create a Facebook/Meta ad creative for the following qualified buyer lead:
- Property Interest: {lead.property_type}
- Budget: €{lead.budget:,.0f}
- Location: {lead.location or 'Lisbon'}
- Timeline: {f"{lead.timeline_months} months" if lead.timeline_months else "flexible"}

Create a compelling ad that would attract similar buyers.
Output ONLY a JSON object with these exact keys:
- "headline": short punchy headline (max 40 chars)
- "body_copy": main ad text (max 120 chars)
- "call_to_action": CTA button text (max 20 chars, e.g. "Book a Viewing")

No explanation, just the JSON.
"""

    creative_id = str(uuid.uuid4())

    log_event(
        db=db, actor="system",
        action_type=AuditAction.CREATIVE_GENERATION_REQUESTED,
        entity_type="creative", entity_id=creative_id,
        llm_model=os.getenv("LLM_MODEL", "claude-sonnet-4-20250514"),
        prompt_snapshot=prompt,
        metadata_json=json.dumps({"lead_id": lead_id})
    )

    try:
        result = await call_llm(prompt=prompt)
        output_text = result["output"]

        import re
        json_match = re.search(r'\{.*\}', output_text, re.DOTALL)
        if json_match:
            creative_data = json.loads(json_match.group())
        else:
            creative_data = {
                "headline": "Find Your Dream Home in Lisbon",
                "body_copy": f"Exclusive {lead.property_type}s in {lead.location or 'Lisbon'}. Book your private viewing today.",
                "call_to_action": "Book a Viewing"
            }
    except Exception as e:
        log_event(
            db=db, actor="system",
            action_type=AuditAction.CREATIVE_GENERATION_FAILED,
            entity_type="creative", entity_id=creative_id,
            metadata_json=json.dumps({"error": str(e)})
        )
        raise HTTPException(status_code=500, detail=f"LLM call failed: {str(e)}")

    creative = AdCreative(
        id=creative_id, lead_id=lead_id,
        headline=creative_data.get("headline", "Your Lisbon Property Awaits"),
        body_copy=creative_data.get("body_copy", "Contact us for exclusive listings."),
        call_to_action=creative_data.get("call_to_action", "Learn More"),
        llm_model=result["model"],
        prompt_used=prompt,
        status="pending_approval"
    )
    db.add(creative)
    db.commit()

    log_event(
        db=db, actor="system",
        action_type=AuditAction.CREATIVE_GENERATION_COMPLETED,
        entity_type="creative", entity_id=creative_id,
        llm_model=result["model"],
        prompt_snapshot=prompt,
        output_snapshot=json.dumps(creative_data),
        metadata_json=json.dumps({"lead_id": lead_id, "status": "pending_approval"})
    )

    return {
        "id": creative_id,
        "headline": creative.headline,
        "body_copy": creative.body_copy,
        "call_to_action": creative.call_to_action,
        "status": creative.status,
        "lead_id": lead_id
    }

# ── HUMAN APPROVAL GATE ─────────────────────────────────────────

class ApprovalPayload(BaseModel):
    action: str      # "approve" or "reject"
    reviewer: str    # Who is approving
    notes: str = ""

@router.patch("/{creative_id}/review")
def review_creative(
    creative_id: str,
    payload: ApprovalPayload,
    db: Session = Depends(get_db)
):
    creative = db.query(AdCreative).filter(AdCreative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=404, detail="Creative not found")
    if creative.status != "pending_approval":
        raise HTTPException(status_code=400, detail=f"Creative is already {creative.status}")
    if payload.action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'")

    new_status = "approved" if payload.action == "approve" else "rejected"
    action_type = AuditAction.CREATIVE_APPROVED if payload.action == "approve" else AuditAction.CREATIVE_REJECTED

    creative.status = new_status
    creative.approved_by = payload.reviewer
    creative.approved_at = datetime.utcnow()
    db.commit()

    log_event(
        db=db,
        actor=payload.reviewer,
        action_type=action_type,
        entity_type="creative",
        entity_id=creative_id,
        metadata_json=json.dumps({
            "action": payload.action,
            "reviewer": payload.reviewer,
            "notes": payload.notes,
            "creative_status": new_status
        })
    )

    return {"id": creative_id, "status": new_status, "reviewed_by": payload.reviewer}

@router.get("/{creative_id}")
def get_creative(creative_id: str, db: Session = Depends(get_db)):
    creative = db.query(AdCreative).filter(AdCreative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=404, detail="Creative not found")
    return creative
