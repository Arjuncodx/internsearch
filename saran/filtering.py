"""Cheap rule filter before spending LLM calls. Location never rejects; it only adds a boost."""
import re

from .common import CONFIG

EXP = re.compile(r"(\d+)\s*\+?\s*(?:-|to)?\s*\d*\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:\w+\s+){0,3}experience", re.I)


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


def check(job):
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
