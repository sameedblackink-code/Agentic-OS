from dataclasses import dataclass
from typing import Tuple

@dataclass
class QualificationResult:
    status: str         # "qualified" | "not_qualified"
    score: int
    reason: str

def qualify_lead(
    budget: float,
    property_type: str,
    timeline_months: int = None,
    location: str = None,
    needs_to_sell: bool = None,
    purpose: str = None,
    needs_financing: bool = None,
    contact_time: str = None
) -> QualificationResult:
    """
    Rule-based qualification engine.
    Rules are based on client requirements.
    In production, thresholds and scores would be configurable.
    """
    score = 0
    reasons = []

    # Location
    if location and str(location).strip():
        score += 1
        reasons.append("Location provided")

    # Property type
    if property_type and str(property_type).strip():
        score += 1
        reasons.append("Property type provided")

    # Needs to sell
    if needs_to_sell is False:
        score += 2
        reasons.append("Does not need to sell first")
    elif needs_to_sell is True:
        score += 1
        reasons.append("Needs to sell first")

    # Purpose
    if purpose and str(purpose).strip():
        score += 1
        reasons.append("Purpose provided")

    # Budget (Any amount = +1)
    if budget is not None:
        score += 1
        reasons.append("Budget provided")

    # Timeline
    if timeline_months is not None:
        if timeline_months < 3:
            score += 3
            reasons.append("Urgent timeline (<3 months)")
        elif timeline_months <= 6:
            score += 2
            reasons.append("Active timeline (3-6 months)")
        else:
            score += 1
            reasons.append("Long-term timeline (6+ months)")

    # Needs financing
    if needs_financing is not None:
        score += 1
        reasons.append("Financing info provided")

    # Contact time
    if contact_time and str(contact_time).strip():
        score += 1
        reasons.append("Contact time provided")

    # Qualification threshold (Assumed 6 based on requirements)
    threshold = 6
    status = "qualified" if score >= threshold else "not_qualified"

    return QualificationResult(
        status=status,
        score=score,
        reason=" | ".join(reasons)
    )
