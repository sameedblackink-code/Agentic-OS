"""
Meta Ads MCP Stub

DOCUMENTATION:
This service constructs the exact payload that would be sent to the Meta Marketing
API via an MCP (Model Context Protocol) server in production.

In this test implementation:
- The payload is fully constructed as it would be in production
- The payload is logged to the immutable audit trail
- A mock success response is returned

Production replacement path:
  Replace `_mock_meta_submission()` with a real MCP server call.
  The surrounding architecture (payload construction, pre-logging,
  post-logging, approval gate check) does NOT change.

Meta Ads API Reference:
  https://developers.facebook.com/docs/marketing-api/reference/adcampaign-group
"""
import uuid

META_AD_ACCOUNT_ID = "act_STUB_123456789"  # Replace with real account ID in production
META_API_VERSION = "v21.0"                 # Current API version

def build_meta_campaign_payload(
    creative_headline: str,
    creative_body: str,
    creative_cta: str,
    budget_eur: float,
    property_type: str,
    location: str,
    campaign_name: str
) -> dict:
    """
    Constructs the full Meta Ads campaign payload.
    This exact structure is what would be sent to the Meta Marketing API.
    """
    return {
        "ad_account_id": META_AD_ACCOUNT_ID,
        "api_version": META_API_VERSION,
        "campaign": {
            "name": campaign_name,
            "objective": "LEAD_GENERATION",
            "status": "PAUSED",           # Always PAUSED — human must activate in Meta UI
            "special_ad_categories": [],
        },
        "adset": {
            "name": f"{campaign_name} — AdSet",
            "daily_budget": int(budget_eur * 100),  # Meta uses cents
            "billing_event": "IMPRESSIONS",
            "optimization_goal": "LEAD_GENERATION",
            "targeting": {
                "geo_locations": {
                    "cities": [{"key": "537127", "name": location or "Lisbon", "country": "PT"}]
                },
                "age_min": 28,
                "age_max": 65,
                "interests": [
                    {"id": "6003168615720", "name": "Real estate"},
                    {"id": "6002914010150", "name": "Property investment"}
                ]
            }
        },
        "ad": {
            "name": f"{campaign_name} — Ad",
            "creative": {
                "title": creative_headline,
                "body": creative_body,
                "call_to_action": {"type": "LEARN_MORE", "value": {"link": "https://example.com"}},
                "link_description": creative_cta
            }
        }
    }

def _mock_meta_submission(payload: dict) -> dict:
    """
    STUB: Simulates a successful Meta API response.
    In production: replace with actual MCP server call.
    """
    return {
        "stub_mode": True,
        "success": True,
        "mock_campaign_id": f"MOCK_{uuid.uuid4().hex[:12].upper()}",
        "mock_adset_id": f"MOCK_{uuid.uuid4().hex[:12].upper()}",
        "mock_ad_id": f"MOCK_{uuid.uuid4().hex[:12].upper()}",
        "note": "Stub response. No actual Meta API call was made.",
        "payload_logged": True
    }

def submit_campaign(payload: dict) -> dict:
    """Entry point for campaign submission. Swap _mock_meta_submission for real call."""
    return _mock_meta_submission(payload)
