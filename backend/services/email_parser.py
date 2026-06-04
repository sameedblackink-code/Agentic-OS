import re
import json
from services.llm import call_llm

def regex_parse_email(subject: str, body: str) -> dict:
    """
    Fallback regex-based parser when LLM is unavailable or fails.
    Extracts name, email, phone, budget, location, property_type, and other qualification fields.
    """
    # Defaults
    data = {
        "name": "Inbound Lead",
        "email": "pending@example.com",
        "phone": None,
        "budget": 0.0,
        "property_type": "apartment",
        "location": None,
        "timeline_months": None,
        "needs_to_sell": None,
        "purpose": None,
        "needs_financing": None,
        "contact_time": None
    }

    # Combine subject and body for easier searching
    text = f"Subject: {subject}\nBody: {body}"
    text_lower = text.lower()

    # 1. Email extraction
    email_match = re.search(r'[\w\.-]+@[\w\.-]+\.\w+', text)
    if email_match:
        data["email"] = email_match.group(0)

    # 2. Phone extraction (typical Portuguese numbers starting with 9, 2, or international prefixes)
    phone_match = re.search(r'(?:\+351|00351)?\s*[921][0-9\s-]{8,12}', text)
    if phone_match:
        data["phone"] = phone_match.group(0).strip().replace(" ", "").replace("-", "")
    else:
        # Generic international phone match
        phone_match_gen = re.search(r'\+[0-9]{2,4}[0-9\s-]{7,12}', text)
        if phone_match_gen:
            data["phone"] = phone_match_gen.group(0).strip().replace(" ", "").replace("-", "")

    # 3. Budget extraction (e.g. 350.000€, 350 000, 350000, 350k)
    budget_patterns = [
        r'(?:budget|orçamento|valor|preço|price)[^\d]*(\d+(?:[\s\.]\d{3})*)',
        r'(\d+(?:[\s\.]\d{3})*)\s*(?:€|eur|euros|k\b)',
        r'(?:€|eur)\s*(\d+(?:[\s\.]\d{3})*)'
    ]
    for pattern in budget_patterns:
        match = re.search(pattern, text_lower)
        if match:
            num_str = match.group(1).replace(".", "").replace(" ", "")
            try:
                val = float(num_str)
                if val < 1000 and "k" in text_lower:  # e.g. 350k -> 350000
                    val *= 1000
                if val > 1000:
                    data["budget"] = val
                    break
            except ValueError:
                continue

    # 4. Property type
    if "villa" in text_lower or "moradia" in text_lower or "casa" in text_lower:
        data["property_type"] = "villa"
    elif "commercial" in text_lower or "loja" in text_lower or "escritório" in text_lower or "office" in text_lower:
        data["property_type"] = "commercial"
    else:
        data["property_type"] = "apartment"

    # 5. Name extraction (e.g., "Nome: Carlos Silva", "Name: John Doe")
    name_match = re.search(r'(?:nome|name|client|cliente)\s*:\s*([^\n\r]+)', text, re.IGNORECASE)
    if name_match:
        data["name"] = name_match.group(1).strip()
    else:
        # Fallback to email prefix title-cased
        if email_match:
            prefix = email_match.group(0).split('@')[0]
            data["name"] = prefix.replace(".", " ").title()

    # 6. Location
    locations = ["alfama", "chiado", "cascais", "lisboa", "lisbon", "porto", "sintra", "coimbra", "algarve", "estoril", "avenida da liberdade"]
    found_locs = []
    for loc in locations:
        if loc in text_lower:
            found_locs.append(loc.title())
    if found_locs:
        data["location"] = " - ".join(found_locs)

    # 7. Timeline months
    if any(x in text_lower for x in ["imediato", "immediate", "asap", "urgente", "urgent", "1 mês", "2 meses", "1 month", "2 months"]):
        data["timeline_months"] = 2
    elif any(x in text_lower for x in ["3 meses", "6 meses", "3 months", "6 months", "brevemente"]):
        data["timeline_months"] = 5
    elif any(x in text_lower for x in ["fim do ano", "year", "12 meses", "12 months"]):
        data["timeline_months"] = 12

    # 8. Needs to sell first
    if any(x in text_lower for x in ["não preciso vender", "no need to sell", "não preciso de vender"]):
        data["needs_to_sell"] = False
    elif any(x in text_lower for x in ["preciso vender", "need to sell", "vender primeiro"]):
        data["needs_to_sell"] = True

    # 9. Purpose (own use / investment)
    if any(x in text_lower for x in ["investimento", "invest", "buy-to-let", "alugar"]):
        data["purpose"] = "investment"
    elif any(x in text_lower for x in ["morar", "habitação", "own use", "live in"]):
        data["purpose"] = "own use"

    # 10. Needs financing
    if any(x in text_lower for x in ["financiamento", "crédito", "banco", "loan", "mortgage", "precisar de empréstimo"]):
        data["needs_financing"] = True
    elif any(x in text_lower for x in ["próprio", "cash", "sem financiamento", "no loan"]):
        data["needs_financing"] = False

    # 11. Contact time
    if any(x in text_lower for x in ["manhã", "morning"]):
        data["contact_time"] = "morning"
    elif any(x in text_lower for x in ["tarde", "afternoon"]):
        data["contact_time"] = "afternoon"
    elif any(x in text_lower for x in ["noite", "evening", "fim do dia"]):
        data["contact_time"] = "evening"

    return data

async def parse_lead_email(subject: str, body: str) -> dict:
    """
    Parses a portal email notification to extract lead data using LLM with regex fallback.
    """
    prompt = f"""You are a data extraction assistant for a Portuguese real estate boutique agency.
Your task is to extract lead information from the following email notification received from a real estate portal (like Idealista, Imovirtual, etc.).

Email Subject: {subject}
Email Body:
{body}

Extract the following fields from the email text and return them strictly as a JSON object with these keys and formats:
- name: (string) Full name of the lead. If not found, guess or use "Inbound Lead".
- email: (string) Email address of the lead.
- phone: (string or null) Phone number of the lead, if present.
- budget: (float) Target budget in Euros. Look for numbers like 350.000€, 350k, 350000, etc. If not found, estimate or default to 0.
- property_type: (string) Type of property. Must be one of: "apartment", "villa", "commercial". Default to "apartment" if not specified.
- location: (string or null) Specific area or city (e.g., "Lisbon - Alfama", "Cascais", "Porto").
- timeline_months: (integer or null) Timeline in months to proceed. Look for hints like "next 3 months", "soon", "1 year". If they want to proceed immediately or < 3 months, return 2. If 3-6 months, return 5. If 6+ months, return 12. If not specified, return null.
- needs_to_sell: (boolean or null) True if they need to sell their current property first, False if they do not, null if not mentioned.
- purpose: (string or null) Either "own use", "investment", or null. Look for hints like "para morar", "para investimento", "buying for myself", "buy-to-let".
- needs_financing: (boolean or null) True if they require bank financing / mortgage, False if they are cash buyers, null if not mentioned.
- contact_time: (string or null) Best time to contact, e.g. "morning", "afternoon", "evening", or null.

Return ONLY the raw JSON object. Do not include markdown code block formatting (like ```json), explanations, or any extra text.
"""
    system_prompt = "You extract lead data from Portuguese real estate portal emails. Return strictly valid JSON."

    try:
        res = await call_llm(prompt=prompt, system_prompt=system_prompt, max_tokens=600)
        output = res["output"]

        # Clean up any potential markdown code blocks
        output_clean = output.strip()
        if output_clean.startswith("```"):
            output_clean = re.sub(r'^```(?:json)?\n', '', output_clean)
            output_clean = re.sub(r'\n```$', '', output_clean)
        
        parsed_data = json.loads(output_clean.strip())
        
        # Ensure all required fields exist and are of correct type
        # Fallback to regex values if keys are missing or invalid
        regex_data = regex_parse_email(subject, body)
        for key, default_val in regex_data.items():
            if key not in parsed_data:
                parsed_data[key] = default_val
        
        # Validate property_type
        if parsed_data.get("property_type") not in ["apartment", "villa", "commercial"]:
            parsed_data["property_type"] = regex_data["property_type"]

        return parsed_data
    except Exception as e:
        print(f"Error in LLM email parsing: {e}. Falling back to regex parsing.")
        return regex_parse_email(subject, body)
