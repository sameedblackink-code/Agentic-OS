from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db, Lead, AdCreative, AuditLog
from datetime import datetime, timedelta

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/dashboard")
def get_dashboard_metrics(db: Session = Depends(get_db)):
    # Lead Metrics
    total_leads = db.query(Lead).count()
    qualified_leads = db.query(Lead).filter(Lead.qualification_status == "qualified").count()
    pending_leads = db.query(Lead).filter(Lead.qualification_status == "pending").count()

    # Creative Metrics
    total_creatives = db.query(AdCreative).count()
    pending_creatives = db.query(AdCreative).filter(AdCreative.status == "pending_approval").count()
    approved_creatives = db.query(AdCreative).filter(AdCreative.status == "approved").count()

    # Property Type Breakdown
    property_breakdown = db.query(
        Lead.property_type, 
        func.count(Lead.id).label('count')
    ).group_by(Lead.property_type).all()
    
    pie_data = [{"name": item.property_type, "value": item.count} for item in property_breakdown]

    # Leads over the last 7 days (mock time series)
    # Since it's a prototype, all might be created today, but we can just group by date string
    date_grouped = db.query(
        func.date(Lead.created_at).label('date'),
        func.count(Lead.id).label('count')
    ).group_by(func.date(Lead.created_at)).all()
    
    # Real lead counts per day, zero-filled across the last 7 days so the chart
    # has a continuous axis. No synthetic counts — empty days are shown as 0.
    counts_by_date = {str(item.date): item.count for item in date_grouped}
    today = datetime.utcnow().date()
    line_data = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        key = d.strftime("%Y-%m-%d")
        line_data.append({"date": key, "Leads": counts_by_date.get(key, 0)})

    # Recent Audit Logs
    recent_audits = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(5).all()
    recent_activities = [{
        "action": item.action_type,
        "actor": item.actor,
        "entity": item.entity_type,
        "time": item.timestamp.isoformat()
    } for item in recent_audits]

    return {
        "metrics": {
            "total_leads": total_leads,
            "qualified_leads": qualified_leads,
            "pending_creatives": pending_creatives,
            "approved_creatives": approved_creatives
        },
        "charts": {
            "property_types": pie_data,
            "leads_trend": line_data
        },
        "recent_activity": recent_activities
    }
