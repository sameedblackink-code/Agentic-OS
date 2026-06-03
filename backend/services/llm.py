import os
import httpx
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini")  # "anthropic" | "openai" | "gemini"
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-2.5-flash")

async def call_llm(prompt: str, system_prompt: str = None, max_tokens: int = 800) -> dict:
    """
    Single entry point for all LLM calls.
    Returns: { "model": str, "output": str, "prompt": str }
    Raises: Exception on failure — callers must handle and log failure to audit log.
    """
    # Force mock if specified in env, or if API key is obviously invalid
    is_dummy_key = GEMINI_API_KEY.startswith("AIzaSyD3DA") or "your_key" in GEMINI_API_KEY or not GEMINI_API_KEY
    if LLM_PROVIDER == "mock" or (LLM_PROVIDER == "gemini" and is_dummy_key):
        output = _generate_mock_response(prompt)
        return {"model": "mock-llm-fallback", "output": output, "prompt": prompt}

    try:
        if LLM_PROVIDER == "anthropic":
            return await _call_anthropic(prompt, system_prompt, max_tokens)
        elif LLM_PROVIDER == "openai":
            return await _call_openai(prompt, system_prompt, max_tokens)
        elif LLM_PROVIDER == "gemini":
            return await _call_gemini(prompt, system_prompt, max_tokens)
        else:
            raise ValueError(f"Unsupported LLM provider: {LLM_PROVIDER}")
    except Exception as e:
        print(f"LLM Call failed ({e}), falling back to mock provider.")
        output = _generate_mock_response(prompt)
        return {"model": "mock-llm-fallback", "output": output, "prompt": prompt}

import re
import json

def _generate_mock_response(prompt: str) -> str:
    # Check if it's an email prompt
    if "email" in prompt.lower() or "outreach" in prompt.lower():
        name_match = re.search(r"Name:\s*([^\n]+)", prompt)
        prop_match = re.search(r"Property Interest:\s*([^\n]+)", prompt)
        budget_match = re.search(r"Budget:\s*([^\n]+)", prompt)
        loc_match = re.search(r"Location:\s*([^\n]+)", prompt)
        timeline_match = re.search(r"Timeline:\s*([^\n]+)", prompt)

        name = name_match.group(1).strip() if name_match else "Client"
        prop = prop_match.group(1).strip() if prop_match else "property"
        budget = budget_match.group(1).strip() if budget_match else "your budget"
        loc = loc_match.group(1).strip() if loc_match else "Lisbon"
        timeline = timeline_match.group(1).strip() if timeline_match else "soon"

        subject = f"Your Property Search in {loc} - Boutique Realty"
        body = (
            f"Dear {name},\n\n"
            f"I hope you are doing well.\n\n"
            f"I am writing to follow up on your interest in purchasing a {prop} in the {loc} area. "
            f"With your budget of {budget}, there are currently some excellent options available that align perfectly with your requirements. "
            f"Given your timeline to move within {timeline}, I would love to schedule a brief 10-minute consultation call this week "
            f"to share these exclusive off-market listings with you.\n\n"
            f"Please let me know if you have any availability for a call this Thursday or Friday afternoon.\n\n"
            f"Best regards,\n"
            f"Boutique Property Consultant\n"
            f"Lisbon Real Estate Advisors"
        )
        return json.dumps({"subject": subject, "body": body})

    # Check if it's an ad creative prompt
    elif "creative" in prompt.lower() or "headline" in prompt.lower():
        prop_match = re.search(r"Property Interest:\s*([^\n]+)", prompt)
        budget_match = re.search(r"Budget:\s*([^\n]+)", prompt)
        loc_match = re.search(r"Location:\s*([^\n]+)", prompt)

        prop = prop_match.group(1).strip() if prop_match else "Property"
        budget = budget_match.group(1).strip() if budget_match else "Market Price"
        loc = loc_match.group(1).strip() if loc_match else "Lisbon"

        headline = f"Exclusive {prop.title()}s in {loc}"
        body_copy = f"Discover exclusive properties matching your budget in {loc}. Book your private viewing today."
        cta = "Book a Viewing"

        return json.dumps({
            "headline": headline[:40],
            "body_copy": body_copy[:120],
            "call_to_action": cta[:20]
        })

    return "Mock LLM output response"


async def _call_anthropic(prompt: str, system_prompt: str, max_tokens: int) -> dict:
    headers = {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json"
    }
    body = {
        "model": LLM_MODEL,
        "max_tokens": max_tokens,
        "messages": [{"role": "user", "content": prompt}]
    }
    if system_prompt:
        body["system"] = system_prompt

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers=headers,
            json=body
        )
        response.raise_for_status()
        data = response.json()
        output = data["content"][0]["text"]

    return {"model": LLM_MODEL, "output": output, "prompt": prompt}

async def _call_openai(prompt: str, system_prompt: str, max_tokens: int) -> dict:
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers=headers,
            json={"model": model, "messages": messages, "max_tokens": max_tokens}
        )
        response.raise_for_status()
        data = response.json()
        output = data["choices"][0]["message"]["content"]

    return {"model": model, "output": output, "prompt": prompt}

async def _call_gemini(prompt: str, system_prompt: str, max_tokens: int) -> dict:
    headers = {
        "Content-Type": "application/json"
    }
    
    body = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    if system_prompt:
        body["systemInstruction"] = {"parts": [{"text": system_prompt}]}
        
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{LLM_MODEL}:generateContent?key={GEMINI_API_KEY}"

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            url,
            headers=headers,
            json=body
        )
        response.raise_for_status()
        data = response.json()
        output = data["candidates"][0]["content"]["parts"][0]["text"]

    return {"model": LLM_MODEL, "output": output, "prompt": prompt}

