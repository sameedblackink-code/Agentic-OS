import uuid
import json
import hashlib
from datetime import datetime
from sqlalchemy.orm import Session
from database import AuditLog

# Hash chain anchor — the prev_hash of the very first audit row.
GENESIS_HASH = "0" * 64


def compute_entry_hash(entry: AuditLog, prev_hash: str) -> str:
    """
    Deterministic SHA-256 over the row's content fields plus the previous row's
    hash. Field order and serialisation are fixed so the hash is reproducible by
    anyone holding the data — this is what /audit/verify recomputes to detect any
    tampering with a historical record.
    """
    payload = {
        "seq": entry.seq,
        "id": entry.id,
        "timestamp": entry.timestamp.isoformat() if entry.timestamp else None,
        "actor": entry.actor,
        "action_type": entry.action_type,
        "entity_type": entry.entity_type,
        "entity_id": entry.entity_id,
        "llm_model": entry.llm_model,
        "prompt_snapshot": entry.prompt_snapshot,
        "output_snapshot": entry.output_snapshot,
        "metadata_json": entry.metadata_json,
        "ip_address": entry.ip_address,
        "prev_hash": prev_hash,
    }
    serialised = json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(serialised.encode("utf-8")).hexdigest()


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
    
    # Image generation (AI Governance)
    CREATIVE_IMAGE_REQUESTED = "creative.image.requested"
    CREATIVE_IMAGE_COMPLETED = "creative.image.completed"
    CREATIVE_IMAGE_FAILED = "creative.image.failed"
    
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
    Every call creates a new row, linked to the previous one by a SHA-256 hash
    chain. This is the only permitted write to audit_log.
    """
    # Link this entry to the current head of the chain.
    last = db.query(AuditLog).order_by(AuditLog.seq.desc()).first()
    prev_hash = last.entry_hash if last else GENESIS_HASH
    next_seq = (last.seq + 1) if last else 1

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
        ip_address=ip_address,
        seq=next_seq,
        prev_hash=prev_hash,
    )
    # Seal the entry: its hash covers all content above + the previous hash.
    entry.entry_hash = compute_entry_hash(entry, prev_hash)

    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
