import uuid
from datetime import datetime
from sqlalchemy.orm import Session
from database import AuditLog

# Audit action_type constants — never use raw strings
class AuditAction:
    # Lead lifecycle
    LEAD_CREATED = "lead.created"
    LEAD_QUALIFIED = "lead.qualified"
    LEAD_NOT_QUALIFIED = "lead.not_qualified"
    
    # Email generation (AI Governance)
    EMAIL_GENERATION_REQUESTED = "email.generation.requested"
    EMAIL_GENERATION_COMPLETED = "email.generation.completed"
    EMAIL_GENERATION_FAILED = "email.generation.failed"
    
    # Creative generation (AI Governance)
    CREATIVE_GENERATION_REQUESTED = "creative.generation.requested"
    CREATIVE_GENERATION_COMPLETED = "creative.generation.completed"
    CREATIVE_GENERATION_FAILED = "creative.generation.failed"
    
    # Human approval gate
    CREATIVE_APPROVED = "creative.approved"
    CREATIVE_REJECTED = "creative.rejected"
    
    # Meta Ads (Immutable ad account audit)
    META_CAMPAIGN_ATTEMPTED = "meta.campaign.attempted"
    META_CAMPAIGN_PAYLOAD_LOGGED = "meta.campaign.payload_logged"
    META_CAMPAIGN_SUBMITTED = "meta.campaign.submitted"

def log_event(
    db: Session,
    actor: str,
    action_type: str,
    entity_type: str,
    entity_id: str,
    llm_model: str = None,
    prompt_snapshot: str = None,
    output_snapshot: str = None,
    metadata_json: str = None,
    ip_address: str = None
) -> AuditLog:
    """
    Write an immutable audit event. This function NEVER updates existing rows.
    Every call creates a new row. This is the only permitted write to audit_log.
    """
    entry = AuditLog(
        id=str(uuid.uuid4()),
        timestamp=datetime.utcnow(),
        actor=actor,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        llm_model=llm_model,
        prompt_snapshot=prompt_snapshot,
        output_snapshot=output_snapshot,
        metadata_json=metadata_json,
        ip_address=ip_address
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
