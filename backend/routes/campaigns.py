import uuid, json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from database import get_db, AdCampaign, AdCreative, Lead
from services.audit_service import log_event, AuditAction
from services.meta_stub import build_meta_campaign_payload, build_mcp_tool_call, submit_campaign

router = APIRouter(prefix="/campaigns", tags=["campaigns"])

class CampaignLaunchRequest(BaseModel):
    creative_id: str
    daily_budget_eur: float = 20.0
    reviewer: str = "consultant"

@router.post("/launch", status_code=201)
def launch_campaign(payload: CampaignLaunchRequest, db: Session = Depends(get_db)):
    # Validate creative exists and is approved
    creative = db.query(AdCreative).filter(AdCreative.id == payload.creative_id).first()
    if not creative:
        raise HTTPException(status_code=404, detail="Creative not found")
    if creative.status != "approved":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot launch campaign — creative status is '{creative.status}'. Must be 'approved'."
        )

    lead = db.query(Lead).filter(Lead.id == creative.lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Associated lead not found")

    campaign_id = str(uuid.uuid4())
    campaign_name = f"AgenticOS — {lead.property_type.title()} — {lead.location or 'Lisbon'} — {campaign_id[:8]}"

    # Build the full Meta payload
    meta_payload = build_meta_campaign_payload(
        creative_headline=creative.headline,
        creative_body=creative.body_copy,
        creative_cta=creative.call_to_action,
        budget_eur=payload.daily_budget_eur,
        property_type=lead.property_type,
        location=lead.location,
        campaign_name=campaign_name
    )

    # Build the MCP tool-call envelope the platform would dispatch to meta-ads-mcp.
    mcp_tool_call = build_mcp_tool_call(meta_payload)

    # LOG THE INTENDED CALL BEFORE SUBMISSION — immutable record of intent.
    log_event(
        db=db,
        actor=payload.reviewer,
        action_type=AuditAction.META_CAMPAIGN_PAYLOAD_LOGGED,
        entity_type="campaign",
        entity_id=campaign_id,
        metadata_json=json.dumps({
            "mcp_tool_call": mcp_tool_call,   # JSON-RPC tools/call envelope (intent)
            "meta_payload": meta_payload,     # the tool arguments / Meta API shape
            "creative_id": payload.creative_id,
            "lead_id": creative.lead_id,
            "stub_mode": True
        })
    )

    # Submit (stub in test, real MCP call in production)
    submission_result = submit_campaign(meta_payload)

    # Persist the campaign record
    campaign = AdCampaign(
        id=campaign_id,
        creative_id=payload.creative_id,
        lead_id=creative.lead_id,
        campaign_name=campaign_name,
        budget_eur=payload.daily_budget_eur,
        targeting_json=json.dumps(meta_payload["adset"]["targeting"]),
        meta_payload_json=json.dumps(meta_payload),
        status="stub_submitted",
        meta_campaign_id=submission_result.get("mock_campaign_id")
    )
    db.add(campaign)
    db.commit()

    # Log the submission outcome
    log_event(
        db=db,
        actor=payload.reviewer,
        action_type=AuditAction.META_CAMPAIGN_SUBMITTED,
        entity_type="campaign",
        entity_id=campaign_id,
        metadata_json=json.dumps({
            "submission_result": submission_result,
            "campaign_name": campaign_name,
            "stub_mode": True
        })
    )

    return {
        "id": campaign_id,
        "campaign_name": campaign_name,
        "status": "stub_submitted",
        "stub_mode": True,
        "meta_response": submission_result,
        "audit_logged": True
    }
