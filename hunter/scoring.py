import re

from .common import CONFIG, MASTER
from .llm import ask_json

SCORING_VERSION = 3  # bump when scoring rules change: older scores are redone by pipeline.score()
COMPANY_TYPES = ("ai_company", "startup", "product_midsize", "big_it_services", "big_tech", "conglomerate", "other")


def _is_big_it(company):
    """Whole-word match against company_preference.big_it_names (so 'ey' doesn't hit 'Moneyview')."""
    name = (company or "").lower()
    for n in (CONFIG.get("company_preference") or {}).get("big_it_names") or []:
        if re.search(r"(?<![a-z0-9])" + re.escape(str(n).lower()) + r"(?![a-z0-9])", name):
            return True
    return False


def _company_adjust(ctype):
    pref = CONFIG.get("company_preference") or {}
    return {**(pref.get("boost") or {}), **(pref.get("penalty") or {})}.get(ctype, 0)


def profile_text():
    lines = [MASTER["headline"], "Skills: " + "; ".join(
        f"{v['label']}: {', '.join(v['items'])}" for v in MASTER["skills"].values())]
    for p in MASTER["projects"]:
        lines.append(f"Project: {p['title']} ({p['stack']}) - " + " ".join(b["text"] for b in p["bullets"]))
    for e in MASTER["experience"]:
        lines.append(f"Experience: {e['role']} at {e['company']} - " + " ".join(b["text"] for b in e["bullets"]))
    return "\n".join(lines)


def score(job):
    prompt = f"""TASK: SCORE
You screen jobs for a candidate. Candidate is a student seeking an internship or fresher/entry role.
CANDIDATE:
{profile_text()}

JOB
COMPANY: {job['company']}
TITLE: {job['title']}
LOCATION: {job['location']}
DESCRIPTION:
{job['description'][:6000]}

Return JSON:
{{"score": 0-100 (how well the candidate fits AND has a real chance; internships/fresher roles that match skills = high; roles needing 3+ years or a skill the candidate clearly lacks = low),
 "reason": "one short line",
 "level_ok": true if open to students/freshers/0-2 years,
 "pay": "stipend or salary ONLY if the description states it (e.g. 'Rs 20,000/month' or '6-8 LPA'), else 'not listed'",
 "rounds": "interview rounds/process ONLY if stated, else 'not listed'",
 "contact_email": "an email address for applications ONLY if written in the description, else ''",
 "domain": "the company's own website domain if stated or certain (e.g. 'zoho.com'), else ''",
 "onsite_abroad": true if the job requires working on-site outside India,
 "sponsorship": true if it mentions visa sponsorship, relocation support, or that international candidates can apply,
 "unpaid": true if the posting says unpaid / no stipend / volunteer,
 "middleman": true if the "company" looks like a job board, staffing/recruitment agency, or reseller rather than the actual employer (e.g. names like "The Elite Job", "Jobs Hub", a vague company with no product),
 "suspicious": true for scam signs (pay far too high for an intern, asks for fees, no real company info, Telegram/WhatsApp-only contact),
 "company_type": one of "ai_company" | "startup" | "product_midsize" | "big_it_services" | "big_tech" | "conglomerate" | "other" (ai_company = AI/ML/data is the core product; startup = roughly under 500 people / funded young company)}}"""
    res = ask_json(prompt, 0.1)
    s = int(res.get("score") or 0)
    reason = (res.get("reason") or "")[:200]
    ctype = str(res.get("company_type") or "other").strip().lower()
    if ctype not in COMPANY_TYPES:
        ctype = "other"
    if _is_big_it(job["company"]):
        ctype = "big_it_services"
    s = max(0, min(100, s + _company_adjust(ctype)))  # preference first, so the caps below stay ceilings
    if not res.get("level_ok", True):
        s = min(s, 40)
    if res.get("onsite_abroad") and not res.get("sponsorship"):
        s = min(s, 55)
        reason += " (onsite abroad, no sponsorship)"
    if res.get("unpaid"):
        s = min(s, 50)
        reason += " (unpaid)"
    if res.get("middleman"):
        s = min(s, 60)
        reason += " (agency/job board)"
    if res.get("suspicious"):
        s = min(s, 20)
        reason += " (possible scam)"
    reason += f" [{ctype}]"
    return {"score": s, "reason": reason, "pay": res.get("pay") or "not listed",
            "rounds": res.get("rounds") or "not listed",
            "contact_email": (res.get("contact_email") or "").strip().lower(),
            "domain": (res.get("domain") or "").strip().lower().removeprefix("www.")}
