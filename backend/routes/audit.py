from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db, AuditLog
from services.audit_service import compute_entry_hash, GENESIS_HASH

router = APIRouter(prefix="/audit", tags=["audit"])

@router.get("/")
def get_audit_log(db: Session = Depends(get_db), limit: int = 100):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit).all()

# NOTE: declared before "/{entity_id}" so the literal path is not captured as a param.
@router.get("/verify")
def verify_audit_chain(db: Session = Depends(get_db)):
    """
    Recompute the SHA-256 hash chain over the entire audit log in insertion order.
    Returns valid=False and points at the first broken link if any historical row
    has been modified, deleted, or reordered. This is the proof that the log is
    genuinely append-only — not just an application-layer promise.
    """
    rows = db.query(AuditLog).order_by(AuditLog.seq.asc()).all()
    prev_hash = GENESIS_HASH
    for row in rows:
        expected = compute_entry_hash(row, prev_hash)
        if row.prev_hash != prev_hash or row.entry_hash != expected:
            return {
                "valid": False,
                "total_entries": len(rows),
                "verified_entries": row.seq - 1,
                "broken_at_seq": row.seq,
                "broken_entry_id": row.id,
                "reason": "prev_hash mismatch" if row.prev_hash != prev_hash else "content hash mismatch",
            }
        prev_hash = row.entry_hash
    return {
        "valid": True,
        "total_entries": len(rows),
        "verified_entries": len(rows),
        "head_hash": prev_hash if rows else GENESIS_HASH,
    }

@router.get("/{entity_id}")
def get_audit_for_entity(entity_id: str, db: Session = Depends(get_db)):
    return db.query(AuditLog).filter(AuditLog.entity_id == entity_id).order_by(AuditLog.timestamp.desc()).all()
