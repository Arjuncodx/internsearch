from .common import MASTER
from .llm import ask_json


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
 "sponsorship": true if it mentions visa sponsorship, relocation support, or that international candidates can apply}}"""
    res = ask_json(prompt, 0.1)
    s = int(res.get("score") or 0)
    reason = (res.get("reason") or "")[:200]
    if not res.get("level_ok", True):
        s = min(s, 40)
    if res.get("onsite_abroad") and not res.get("sponsorship"):
        s = min(s, 55)
        reason += " (onsite abroad, no sponsorship)"
    return {"score": s, "reason": reason, "pay": res.get("pay") or "not listed",
            "rounds": res.get("rounds") or "not listed",
            "contact_email": (res.get("contact_email") or "").strip().lower(),
            "domain": (res.get("domain") or "").strip().lower().removeprefix("www.")}
