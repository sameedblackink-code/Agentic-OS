from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db, AuditLog

router = APIRouter(prefix="/audit", tags=["audit"])

@router.get("/")
def get_audit_log(db: Session = Depends(get_db), limit: int = 100):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit).all()

@router.get("/{entity_id}")
def get_audit_for_entity(entity_id: str, db: Session = Depends(get_db)):
    return db.query(AuditLog).filter(AuditLog.entity_id == entity_id).order_by(AuditLog.timestamp.desc()).all()
