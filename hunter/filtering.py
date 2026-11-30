"""Cheap rule filter before spending LLM calls. Location never rejects; it only adds a boost."""
import re

from .common import CONFIG, age_days

EXP = re.compile(r"(\d+)\s*\+?\s*(?:-|to)?\s*\d*\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:\w+\s+){0,3}experience", re.I)
COUNT_LISTING = re.compile(r"\b\d+\s+.*\b(jobs|vacancies|openings)\b", re.I)
MONTH_YEAR = re.compile(r"\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b", re.I)


def listing_page(company, title):
    """True for aggregator listing pages ('2 LLM Developer Internship Jobs and Vacancies - 9 October 2026')."""
    c, t = (company or "").strip().lower(), title or ""
    if c in ("", "unknown", "n/a", "confidential") and re.search(r"jobs|vacancies", t, re.I):
        return True
    return bool(COUNT_LISTING.search(t) or MONTH_YEAR.search(t))


def title_ok(title):
    t = f" {title.lower()} "
    roles = CONFIG["roles"]
    if any(x in t for x in roles["exclude"]):
        return False, "senior/excluded title"
    if not any(x in t for x in roles["include"]):
        return False, "role not in target list"
    return True, ""


def experience_ok(text):
    for m in EXP.finditer(text or ""):
        if int(m.group(1)) >= 3:
            return False, f"needs {m.group(1)}+ years"
    return True, ""


def region(location):
    loc = (location or "").lower()
    lc = CONFIG["locations"]
    if any(w in loc for w in lc["tamil_nadu_words"]):
        return "tamil_nadu"
    if any(w in loc for w in lc["india_words"]):
        return "india"
    if any(w in loc for w in lc["remote_words"]):
        return "remote"
    return "abroad" if loc.strip() else "unknown"


def location_boost(location):
    b = CONFIG["locations"]["boost"]
    r = region(location)
    return {"tamil_nadu": b["tamil_nadu"] + b["india"], "india": b["india"], "remote": b["remote"]}.get(r, 0)


def too_old(posted_at):
    """(True, note) if the posting is older than freshness.max_age_days. Unknown dates follow freshness.unknown_date."""
    fc = CONFIG.get("freshness") or {}
    age = age_days(posted_at)
    if age is None:
        return (fc.get("unknown_date") == "reject"), "posting date unknown"
    n = fc.get("max_age_days", 7)
    return age > n, f"older than {n} days"


def freshness_boost(posted_at):
    """+5 if posted within freshness.boost_days, 0 otherwise or if the date is unknown."""
    age = age_days(posted_at)
    return 5 if age is not None and age <= (CONFIG.get("freshness") or {}).get("boost_days", 2) else 0


def posted_label(posted_at):
    age = age_days(posted_at)
    return "unknown" if age is None else f"{int(age)}d ago"


def check(job):
    old, why = too_old(job.get("posted_at"))
    if old:
        return False, why
    if listing_page(job.get("company"), job.get("title")):
        return False, "listing page, not a job"
    for fn, arg in ((title_ok, job["title"]), (experience_ok, job["description"][:4000])):
        ok, why = fn(arg)
        if not ok:
            return False, why
    return True, ""


def norm_key(company, title):
    """Same job posted on several sites -> same key."""
    c = re.sub(r"\b(pvt|private|ltd|limited|inc|llc|technologies|technology|solutions|labs|india)\b", "", (company or "").lower())
    t = re.sub(r"\(.*?\)|-.*$", "", (title or "").lower())
    return re.sub(r"[^a-z0-9]", "", c) + "|" + re.sub(r"[^a-z0-9]", "", t)
