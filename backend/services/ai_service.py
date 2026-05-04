import os
import json
import re
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    raise ValueError("GROQ_API_KEY not found in environment variables")

client = Groq(api_key=api_key)


# ----------------------------------------------------
# HELPER: Strip markdown code fences from LLM output
# ----------------------------------------------------
def extract_json(text: str) -> dict:
    """
    Robustly extracts JSON from LLM responses that may be wrapped in:
      - ```json ... ```
      - ``` ... ```
      - or returned as plain JSON
    """
    cleaned = re.sub(r"```(?:json)?", "", text).strip().strip("`").strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{.*?\}", cleaned, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    return None


# ----------------------------------------------------
# CLASSIFY TICKET
# ----------------------------------------------------
def classify_ticket(subject: str, description: str):

    system_prompt = """You are a ticket classifier for a corporate Smart Service Desk.
Your only job is to read a support ticket and return a JSON object with "category" and "priority".

============================
CATEGORY RULES:
============================

"HR" — Use when the ticket is about ANY employee/people matter, including:
    - Payslip, salary slip, pay stub, payroll
    - Salary certificate, employment letter, experience letter, relieving letter
    - Leave application, leave balance, attendance correction
    - Onboarding, offboarding, HR policy, employee benefits, appraisal

    CRITICAL: If the words "payslip", "salary slip", "salary certificate", "employment letter",
    or any HR document appear anywhere in the ticket — classify as "HR" even if the person says
    "cannot access", "cannot download", "not working on system", or "portal issue".
    HR documents are NEVER an IT issue.

"Facilities" — Use when the ticket is about ANY physical office environment issue:
    - Air conditioner, AC, cooling, heating, ventilation in any room, cabin, floor, or hall
    - Office lighting, electrical fittings, power sockets
    - Furniture, chairs, desks, pantry, water dispenser, coffee machine
    - Building access, parking, door locks, housekeeping, pest control

    CRITICAL: Any complaint about AC, cooling, heating, lighting, or physical office
    infrastructure is ALWAYS "Facilities". Never classify these as "IT".

"IT" — Use ONLY for pure technology issues with NO HR document or physical environment angle:
    - Laptop, desktop, or computer hardware not working
    - Internet, WiFi, LAN, or VPN connectivity problems
    - Email client (Outlook, Gmail, Teams) not sending or receiving
    - Windows login, Active Directory, SSO, password reset (not HR portal)
    - Software installation, application crash, system errors
    - Printer or scanner hardware malfunction

============================
PRIORITY RULES:
============================
"High"   — Work completely blocked right now (laptop dead, no internet, total login failure)
"Medium" — Inconvenient but not fully blocked (AC uncomfortable, slow system, payslip not loading)
"Low"    — Non-urgent request, no time pressure (salary certificate, leave form, policy query)

============================
EXAMPLES:
============================
Subject: Unable to access payslip | Description: Cannot download payslip from system. Please assist or provide payslip.
=> {"category": "HR", "priority": "Medium"}

Subject: Request salary certificate | Description: I need salary certificate for bank loan.
=> {"category": "HR", "priority": "Low"}

Subject: Air Conditioner Not Working | Description: AC in conference room not working. Kindly resolve.
=> {"category": "Facilities", "priority": "Medium"}

Subject: AC not cooling | Description: Air conditioner in my cabin not cooling since yesterday.
=> {"category": "Facilities", "priority": "Medium"}

Subject: Cannot login to laptop | Description: Laptop not booting since morning.
=> {"category": "IT", "priority": "High"}

Subject: Email not working | Description: Unable to send or receive emails since yesterday.
=> {"category": "IT", "priority": "High"}

Subject: WiFi slow | Description: WiFi in workstation very slow and keeps disconnecting.
=> {"category": "IT", "priority": "Medium"}

Subject: Apply for casual leave | Description: I want to apply for 2 days leave next week.
=> {"category": "HR", "priority": "Low"}

Subject: Payslip not showing | Description: My payslip for last month is not showing in HR portal.
=> {"category": "HR", "priority": "Medium"}

Subject: Water dispenser broken | Description: Water dispenser on 3rd floor pantry not working.
=> {"category": "Facilities", "priority": "Medium"}

Subject: Office lights not working | Description: Lights in second floor meeting room not functioning.
=> {"category": "Facilities", "priority": "Medium"}

Subject: Office chair broken | Description: My office chair is broken and needs replacement.
=> {"category": "Facilities", "priority": "Low"}

============================
OUTPUT FORMAT:
============================
Return ONLY a raw JSON object. No markdown. No code fences. No explanation. No extra text.
Correct format: {"category": "HR", "priority": "Low"}"""

    user_prompt = f"""Classify this ticket:
Subject: {subject}
Description: {description}"""

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user",   "content": user_prompt}
            ],
            temperature=0.0
        )

        content = response.choices[0].message.content.strip()
        print("classify_ticket raw response:", content)

        result = extract_json(content)

        if result:
            valid_categories = ["IT", "HR", "Facilities"]
            valid_priorities  = ["High", "Medium", "Low"]

            category = result.get("category")
            priority = result.get("priority")

            if category:
                category = next(
                    (c for c in valid_categories if c.lower() == category.lower()),
                    None
                )
            if priority:
                priority = next(
                    (p for p in valid_priorities if p.lower() == priority.lower()),
                    None
                )

            return {"category": category, "priority": priority}

    except Exception as e:
        print("classify_ticket ERROR:", str(e))

    return {"category": None, "priority": None}


# ----------------------------------------------------
# DETECT RESOLUTION INTENT
# ----------------------------------------------------
def detect_resolution_intent(message: str) -> bool:
    """
    Returns True only when the customer clearly confirms their issue is resolved.
    Conservative by design — ambiguous messages return False.
    """
    prompt = f"""You are analyzing a customer support message to decide if the customer is confirming their issue has been resolved.

Return ONLY "yes" if the message clearly indicates the problem is solved, fixed, or the customer is satisfied.
Return ONLY "no" for everything else — complaints, questions, new issues, or anything ambiguous.

Examples of "yes":
- "Yes my problem has been solved, thank you!"
- "Thanks, it's working now."
- "Issue resolved, appreciate the help."
- "That fixed it, thank you so much."
- "Works perfectly now, thanks!"
- "All good now, problem solved."

Examples of "no":
- "Still not working."
- "I have another question."
- "Can you also check the other issue?"
- "Why is this still happening?"
- "Thank you" (alone, without confirming resolution)
- "Ok"

Customer message: "{message}"

Answer (yes/no):"""

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.0,
            max_tokens=5
        )
        answer = response.choices[0].message.content.strip().lower()
        print("detect_resolution_intent raw response:", answer)
        return answer.startswith("yes")
    except Exception as e:
        print("detect_resolution_intent ERROR:", str(e))
        return False


# ----------------------------------------------------
# SUMMARIZE DOCUMENT
# ----------------------------------------------------
def summarize_document(text: str):

    if not text:
        return None

    prompt = f"""Summarize the following document clearly in 4-5 lines:

{text[:4000]}"""

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3
        )
        return response.choices[0].message.content.strip()

    except Exception as e:
        print("summarize_document ERROR:", str(e))
        return None
