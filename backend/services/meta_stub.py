"""
Meta Ads — MCP tool-call stub
=============================

HONEST DISCLOSURE: This is a STUB. No network call is made to Meta and no real
MCP server process is running. What this module DOES do — and what makes it a
faithful MCP stub rather than an arbitrary mock — is model the exact Model
Context Protocol (MCP) tool-call envelope that the Agentic OS would emit to a
`meta-ads-mcp` server, and the `CallToolResult` it would receive back.

Why MCP here (architectural intent):
  The Agentic OS / AI Broker talks to the ad account through an MCP server that
  exposes a small set of governed tools (`create_campaign`, `get_insights`, …).
  The MCP boundary is where the human-approval gate and the audit log sit: the
  platform NEVER calls Meta's REST API directly — it issues an MCP `tools/call`,
  which is logged immutably before and after execution.

What is real vs stubbed:
  - REAL:    the MCP request envelope (JSON-RPC 2.0, `method: "tools/call"`),
             the tool input schema, and the Meta Marketing API payload shape.
  - STUBBED: `_mock_meta_submission()` returns a synthetic CallToolResult instead
             of dispatching to a live `meta-ads-mcp` server.

Production replacement path (single seam):
  Replace `_mock_meta_submission()` with an MCP client `session.call_tool(...)`
  against the real `meta-ads-mcp` server. Envelope construction, the approval
  gate, and pre/post audit logging do NOT change.

References:
  MCP tools spec:  https://modelcontextprotocol.io/docs/concepts/tools
  Meta Marketing:  https://developers.facebook.com/docs/marketing-api/reference/adcampaign-group
"""
import uuid

META_AD_ACCOUNT_ID = "act_STUB_123456789"  # Replace with real account ID in production
META_API_VERSION = "v21.0"                 # Current API version

# The MCP server + tool the platform targets. In production this server is a
# separate process registered with the AI Broker; here we only model its contract.
MCP_SERVER_NAME = "meta-ads-mcp"
MCP_TOOL_NAME = "create_campaign"

# JSON Schema advertised by the MCP tool — what the server says it accepts.
MCP_TOOL_INPUT_SCHEMA = {
    "type": "object",
    "required": ["ad_account_id", "campaign", "adset", "ad"],
    "properties": {
        "ad_account_id": {"type": "string", "description": "Meta ad account, e.g. act_123"},
        "campaign": {"type": "object"},
        "adset": {"type": "object"},
        "ad": {"type": "object"},
    },
}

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

def build_mcp_tool_call(payload: dict) -> dict:
    """
    Wrap the Meta campaign payload in the MCP `tools/call` request envelope
    (JSON-RPC 2.0) that the platform would send to the `meta-ads-mcp` server.
    This is the exact structure logged to the audit trail as the 'intended call'.
    """
    return {
        "jsonrpc": "2.0",
        "id": str(uuid.uuid4()),
        "method": "tools/call",
        "params": {
            "server": MCP_SERVER_NAME,
            "name": MCP_TOOL_NAME,
            "arguments": payload,
        },
    }

def _mock_meta_submission(tool_call: dict) -> dict:
    """
    STUB: Returns a synthetic MCP `CallToolResult` instead of dispatching to a
    live `meta-ads-mcp` server. In production: replace with a real MCP client
    `session.call_tool(MCP_TOOL_NAME, arguments)` call.
    """
    campaign_id = f"MOCK_{uuid.uuid4().hex[:12].upper()}"
    adset_id = f"MOCK_{uuid.uuid4().hex[:12].upper()}"
    ad_id = f"MOCK_{uuid.uuid4().hex[:12].upper()}"

    # MCP CallToolResult shape (content blocks + isError).
    mcp_tool_result = {
        "isError": False,
        "content": [
            {
                "type": "text",
                "text": (
                    f"[STUB] {MCP_SERVER_NAME}.{MCP_TOOL_NAME} accepted. "
                    f"campaign={campaign_id} adset={adset_id} ad={ad_id} status=PAUSED"
                ),
            }
        ],
    }

    return {
        "stub_mode": True,
        "success": True,
        "mcp_server": MCP_SERVER_NAME,
        "mcp_tool": MCP_TOOL_NAME,
        "mcp_request_id": tool_call.get("id"),
        "mcp_tool_call": tool_call,
        "mcp_tool_result": mcp_tool_result,
        # Flat convenience fields (kept for the UI / existing callers).
        "mock_campaign_id": campaign_id,
        "mock_adset_id": adset_id,
        "mock_ad_id": ad_id,
        "note": "Stub MCP result. No live meta-ads-mcp server was called; no Meta API request was made.",
        "payload_logged": True,
    }

def submit_campaign(payload: dict) -> dict:
    """
    Entry point for campaign submission. Builds the MCP tool-call envelope and
    dispatches it. Swap `_mock_meta_submission` for a real MCP client call in
    production — the envelope and the caller's audit logging stay identical.
    """
    tool_call = build_mcp_tool_call(payload)
    return _mock_meta_submission(tool_call)
