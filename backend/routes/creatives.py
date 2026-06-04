import uuid, os, json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db, AdCreative, Lead
from services.audit_service import log_event, AuditAction
from services.llm import call_llm
from datetime import datetime
from pydantic import BaseModel

router = APIRouter(prefix="/creatives", tags=["creatives"])

@router.get("/")
def list_creatives(db: Session = Depends(get_db)):
    results = db.query(AdCreative, Lead.name.label("lead_name"))\
                .outerjoin(Lead, AdCreative.lead_id == Lead.id)\
                .order_by(AdCreative.created_at.desc())\
                .all()
    out = []
    for creative, lead_name in results:
        out.append({
            "id": creative.id,
            "lead_id": creative.lead_id,
            "lead_name": lead_name or "Unknown Lead",
            "headline": creative.headline,
            "body_copy": creative.body_copy,
            "call_to_action": creative.call_to_action,
            "image_url": creative.image_url,
            "status": creative.status,
            "created_at": creative.created_at.isoformat() if creative.created_at else None
        })
    return out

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

    # ── IMAGE "GENERATION" (STUBBED) ───────────────────────────────
    # NOTE: This is a documented stub. No image model is called. We select a
    # static stock photo by property type and log it honestly as a stub, so the
    # audit trail never claims an AI image model produced the asset.
    # Production path: replace the static lookup below with a real text-to-image
    # call (e.g. Imagen / DALL·E) and log the actual model name + returned asset.
    IMAGE_STUB_MODEL = "static-stock-asset-stub"
    image_prompt = f"Professional real estate photograph of a modern {lead.property_type} in {lead.location or 'Lisbon, Portugal'}, beautiful architectural styling, high-end warm sunny lighting, 8k resolution."

    # Log the image request — labelled as a stub
    log_event(
        db=db, actor="system",
        action_type=AuditAction.CREATIVE_IMAGE_REQUESTED,
        entity_type="creative", entity_id=creative_id,
        llm_model=IMAGE_STUB_MODEL,
        prompt_snapshot=image_prompt,
        metadata_json=json.dumps({"lead_id": lead_id, "stub": True})
    )

    # Dynamic selection of high quality asset
    prop_type = lead.property_type.lower() if lead.property_type else ""
    if "villa" in prop_type:
        image_url = "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80"
    elif "apartment" in prop_type:
        image_url = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80"
    elif "commercial" in prop_type:
        image_url = "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80"
    else:
        image_url = "https://images.unsplash.com/photo-1509840144524-880d329a4317?auto=format&fit=crop&w=800&q=80"

    # Log the image completion — labelled as a stub (static stock asset, not generated)
    log_event(
        db=db, actor="system",
        action_type=AuditAction.CREATIVE_IMAGE_COMPLETED,
        entity_type="creative", entity_id=creative_id,
        llm_model=IMAGE_STUB_MODEL,
        prompt_snapshot=image_prompt,
        output_snapshot=image_url,
        metadata_json=json.dumps({"lead_id": lead_id, "image_url": image_url, "stub": True})
    )

    creative = AdCreative(
        id=creative_id, lead_id=lead_id,
        headline=creative_data.get("headline", "Your Lisbon Property Awaits"),
        body_copy=creative_data.get("body_copy", "Contact us for exclusive listings."),
        call_to_action=creative_data.get("call_to_action", "Learn More"),
        image_url=image_url,
        image_prompt=image_prompt,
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
        "image_url": creative.image_url,
        "image_prompt": creative.image_prompt,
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
    # Join lead to get location for dynamic ad preview
    lead = db.query(Lead).filter(Lead.id == creative.lead_id).first()
    return {
        "id": creative.id,
        "lead_id": creative.lead_id,
        "headline": creative.headline,
        "body_copy": creative.body_copy,
        "call_to_action": creative.call_to_action,
        "image_url": creative.image_url,
        "image_prompt": creative.image_prompt,
        "llm_model": creative.llm_model,
        "prompt_used": creative.prompt_used,
        "status": creative.status,
        "approved_by": creative.approved_by,
        "approved_at": creative.approved_at,
        "created_at": creative.created_at,
        "lead_location": lead.location if lead else None,
    }
