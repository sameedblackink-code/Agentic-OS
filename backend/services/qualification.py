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
    has_phone: bool = False,
    location: str = None
) -> QualificationResult:
    """
    Rule-based qualification engine.
    Rules are explicit and documented — in production, these would be
    stored in a config table the client controls, not hardcoded.
    """
    score = 0
    reasons = []

    # Budget scoring (most important signal)
    if budget >= 300_000:
        score += 3
        reasons.append("High-value budget (>=€300k)")
    elif budget >= 150_000:
        score += 2
        reasons.append("Mid-range budget (€150k–€300k)")
    else:
        score += 1
        reasons.append("Budget below threshold (<€150k)")

    # Property type (must have one selected)
    valid_types = {"apartment", "villa", "commercial"}
    if property_type and property_type.lower() in valid_types:
        score += 1
        reasons.append(f"Valid property type: {property_type}")
    else:
        reasons.append("No valid property type selected")

    # Timeline (urgency signal)
    if timeline_months is not None:
        if timeline_months <= 3:
            score += 2
            reasons.append("Urgent timeline (<=3 months)")
        elif timeline_months <= 6:
            score += 1
            reasons.append("Active timeline (<=6 months)")

    # Contact completeness
    if has_phone:
        score += 1
        reasons.append("Phone number provided")

    # Location specificity
    if location and len(location.strip()) > 2:
        score += 1
        reasons.append("Specific location provided")

    # Qualification threshold — document this assumption in ADR
    threshold = 4
    status = "qualified" if score >= threshold else "not_qualified"

    return QualificationResult(
        status=status,
        score=score,
        reason=" | ".join(reasons)
    )
