from sqlalchemy import create_engine, Column, String, Integer, Float, Text, DateTime, Boolean
from sqlalchemy.orm import declarative_base
from sqlalchemy.orm import sessionmaker
from datetime import datetime
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./agentic.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ──────────────────────────────────────────────
# LEADS TABLE
# ──────────────────────────────────────────────
class Lead(Base):
    __tablename__ = "leads"
    id = Column(String, primary_key=True)           # UUID
    name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    phone = Column(String, nullable=True)
    budget = Column(Float, nullable=False)           # EUR
    property_type = Column(String, nullable=False)  # apartment/villa/commercial
    location = Column(String, nullable=True)
    timeline_months = Column(Integer, nullable=True)
    needs_to_sell = Column(Boolean, nullable=True)
    purpose = Column(String, nullable=True)
    needs_financing = Column(Boolean, nullable=True)
    contact_time = Column(String, nullable=True)
    qualification_status = Column(String, default="pending")  # qualified/not_qualified/pending
    qualification_score = Column(Integer, default=0)
    qualification_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

# ──────────────────────────────────────────────
# GENERATED EMAILS TABLE
# ──────────────────────────────────────────────
class GeneratedEmail(Base):
    __tablename__ = "generated_emails"
    id = Column(String, primary_key=True)
    lead_id = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    llm_model = Column(String, nullable=False)
    prompt_used = Column(Text, nullable=False)       # Full prompt logged — EU AI Act
    status = Column(String, default="generated")    # generated/sent/failed
    created_at = Column(DateTime, default=datetime.utcnow)

# ──────────────────────────────────────────────
# AD CREATIVES TABLE
# ──────────────────────────────────────────────
class AdCreative(Base):
    __tablename__ = "ad_creatives"
    id = Column(String, primary_key=True)
    lead_id = Column(String, nullable=False)
    headline = Column(String, nullable=False)
    body_copy = Column(Text, nullable=False)
    call_to_action = Column(String, nullable=True)
    image_url = Column(String, nullable=True)
    image_prompt = Column(Text, nullable=True)
    llm_model = Column(String, nullable=False)
    prompt_used = Column(Text, nullable=False)       # Full prompt logged — EU AI Act
    status = Column(String, default="pending_approval")  # pending_approval/approved/rejected
    approved_by = Column(String, nullable=True)     # Actor who approved
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

# ──────────────────────────────────────────────
# META AD CAMPAIGNS TABLE
# ──────────────────────────────────────────────
class AdCampaign(Base):
    __tablename__ = "ad_campaigns"
    id = Column(String, primary_key=True)
    creative_id = Column(String, nullable=False)
    lead_id = Column(String, nullable=False)
    campaign_name = Column(String, nullable=False)
    budget_eur = Column(Float, nullable=False)
    targeting_json = Column(Text, nullable=False)   # JSON string of targeting params
    meta_payload_json = Column(Text, nullable=False) # Full payload logged — audit requirement
    status = Column(String, default="stub_submitted") # stub_submitted/live/failed
    meta_campaign_id = Column(String, nullable=True) # Null in stub mode
    created_at = Column(DateTime, default=datetime.utcnow)

# ──────────────────────────────────────────────
# AUDIT LOG TABLE — IMMUTABLE, APPEND-ONLY
# ──────────────────────────────────────────────
class AuditLog(Base):
    __tablename__ = "audit_log"
    id = Column(String, primary_key=True)           # UUID
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    actor = Column(String, nullable=False)          # "system" or user identifier
    action_type = Column(String, nullable=False)    # See action_type reference below
    entity_type = Column(String, nullable=False)    # "lead" | "email" | "creative" | "campaign"
    entity_id = Column(String, nullable=False)      # ID of the affected record
    # AI Governance fields — populated for every LLM call
    llm_model = Column(String, nullable=True)
    prompt_snapshot = Column(Text, nullable=True)   # Full prompt text
    output_snapshot = Column(Text, nullable=True)   # Full LLM output text
    # Meta/additional context
    metadata_json = Column(Text, nullable=True)     # Any extra structured context
    ip_address = Column(String, nullable=True)      # For future auth layer
    # ── Tamper-evidence (hash chain) ──────────────────────────────
    # seq        : monotonic insertion order (chain position)
    # prev_hash  : entry_hash of the previous row (GENESIS for the first)
    # entry_hash : sha256 over this row's content + prev_hash
    # Any edit/delete/reorder of a past row breaks every subsequent hash,
    # which /audit/verify detects. This makes append-only verifiable, not just promised.
    seq = Column(Integer, nullable=False, index=True)
    prev_hash = Column(String, nullable=False)
    entry_hash = Column(String, nullable=False, index=True)

def create_tables():
    Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
