import re

from .common import CONFIG, MASTER
from .llm import ask_json

SCORING_VERSION = 4  # bump when scoring rules change: older scores are redone by pipeline.score()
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
 "company_type": one of "ai_company" | "startup" | "product_midsize" | "big_it_services" | "big_tech" | "conglomerate" | "other" (ai_company = AI/ML/data is the core product; startup = roughly under 500 people / funded young company),
 "not_a_job": true for courses, trainings, bootcamps, paid programs, or any listing that charges the candidate,
 "fee_required": true if the candidate must pay ANY money (registration/training/kit/certificate/deposit) at any stage,
 "cgpa_cutoff": the minimum CGPA out of 10 stated in the posting as a number, else null (convert a % cutoff by dividing by 10),
 "applicants": number of applicants if the text states it, else null,
 "work_mode": "remote" | "hybrid" | "onsite",
 "summary": "2 short lines: what you'd actually do + the main tech, plain English"}}"""
    res = ask_json(prompt, 0.1)
    s = max(0, min(100, int(res.get("score") or 0)))
    reason = (res.get("reason") or "")[:200]
    ctype = str(res.get("company_type") or "other").strip().lower()
    if ctype not in COMPANY_TYPES:
        ctype = "other"
    if _is_big_it(job["company"]):
        ctype = "big_it_services"
    cap = 100  # ceiling after boosts: the pipeline adds boosts, then applies this
    if not res.get("level_ok", True):
        cap = min(cap, 40)
    if res.get("onsite_abroad") and not res.get("sponsorship"):
        cap = min(cap, 55)
        reason += " (onsite abroad, no sponsorship)"
    if res.get("unpaid"):
        cap = min(cap, 50)
        reason += " (unpaid)"
    if res.get("middleman"):
        cap = min(cap, 60)
        reason += " (agency/job board)"
    if res.get("suspicious"):
        cap = min(cap, 20)
        reason += " (possible scam)"
    reject = ""
    if res.get("not_a_job"):
        cap, reason, reject = 0, "course/paid program, not a job", "course/paid program (AI check)"
    if res.get("fee_required"):
        cap, reject = 0, "asks candidate to pay (AI check)"
    if res.get("suspicious"):
        reject = reject or "possible scam (AI check)"
    if res.get("unpaid"):
        reject = reject or "unpaid (AI check)"
    try:
        cg = float(res.get("cgpa_cutoff")) if res.get("cgpa_cutoff") not in (None, "", "null") else None
    except (TypeError, ValueError):
        cg = None
    mine = float((MASTER.get("academics") or {}).get("cgpa") or 10)
    if cg is not None and 5 <= cg <= 10 and cg > mine + 0.05:
        reject = reject or f"needs CGPA {cg:g}+ (AI check)"
    try:
        applicants = int(res.get("applicants")) if res.get("applicants") not in (None, "", "null") else None
    except (TypeError, ValueError):
        applicants = None
    reason += f" [{ctype}]"
    return {"score": min(s, cap), "cap": cap, "company_adjust": _company_adjust(ctype), "reason": reason,
            "pay": res.get("pay") or "not listed",
            "rounds": res.get("rounds") or "not listed",
            "contact_email": (res.get("contact_email") or "").strip().lower(),
            "domain": (res.get("domain") or "").strip().lower().removeprefix("www."),
            "reject": reject, "company_type": ctype, "applicants": applicants,
            "work_mode": str(res.get("work_mode") or "").lower(),
            "summary": (res.get("summary") or "")[:400],
            "middleman": bool(res.get("middleman"))}
