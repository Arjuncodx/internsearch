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


# ---------------------------------------------------------------- strict fake / paid-program filter
# Anything that asks the candidate for money, or is a course dressed up as an internship, is dropped.
FEE = re.compile(
    r"(registration|enrol?l?ment|training|course|program(?:me)?|joining|processing|certificat(?:e|ion)|kit|security|"
    r"refundable|admission|onboarding|application|interview|placement)\s+(fee|fees|charges?|deposit|amount)"
    r"|\b(pay|deposit|invest)\s+(?:a\s+|the\s+)?(?:nominal\s+|one[- ]time\s+|small\s+)?(?:fee|amount|rs\.?|inr|₹)"
    r"|\b(?:rs\.?|inr|₹)\s?\d[\d,]*\s*(?:/-)?\s*(?:as|towards|for)\s+(?:the\s+)?(?:registration|training|course|certificate|kit)"
    r"|fee\s+(?:of|is)\s+(?:rs\.?|inr|₹)|paid\s+(?:internship|training)\s+program|internship\s+fee|pay\s+(?:to|for)\s+(?:join|the\s+internship)",
    re.I)
COURSE_TITLE = re.compile(
    r"\b(course|bootcamp|boot camp|masterclass|workshop|certification program|training program(?:me)?|"
    r"summer training|winter training|industrial training|live project training|webinar|cohort|fellowship program)\b", re.I)
SCAM = re.compile(
    r"(whatsapp|telegram)\s+(only|us\s+on|at\s+\+?\d)|earn\s+(?:up\s*to\s+)?(?:rs\.?|₹)\s?\d[\d,]*\s*(?:per|/)\s*day"
    r"|no\s+interview\s+required|guaranteed\s+(?:job|placement)|100%\s+(?:job|placement)\s+(?:guarantee|assistance)"
    r"|data\s+entry\s+work\s+from\s+home|part[- ]time\s+online\s+job|daily\s+payout|captcha\s+typing|form\s+filling\s+job", re.I)
UNPAID = re.compile(r"\bunpaid\b|\bno\s+stipend\b|\bwithout\s+stipend\b|\bstipend\s*:\s*(?:nil|none|0)\b|\bvolunteer(?:ing)?\s+(?:role|position|opportunity)\b", re.I)


def scam_check(job):
    """(False, why) for fee-charging / course / scam / unpaid listings. Rules only; Gemini double-checks later."""
    title, desc = job.get("title") or "", (job.get("description") or "")[:8000]
    if COURSE_TITLE.search(title):
        return False, "course/training, not a job"
    for src in (title, desc):
        for m in FEE.finditer(src):
            before = src[max(0, m.start() - 40):m.start()].lower()
            if re.search(r"\b(no|not|never|zero|without|free of|don't|do not|nor)\b[^.]*$", before):
                continue  # "we never charge a registration fee"
            return False, f"asks candidate to pay ('{m.group(0)[:40]}')"
    m = SCAM.search(desc)
    if m:
        return False, f"scam sign ('{m.group(0)[:40]}')"
    if UNPAID.search(title) or UNPAID.search(desc):
        return False, "unpaid"
    return True, ""


# ---------------------------------------------------------------- academic cutoff (candidate CGPA vs posting)
CGPA_REQ = re.compile(r"(?:cgpa|gpa|cpi)\D{0,25}?(\d{1,2}(?:\.\d{1,2})?)\s*(?:/\s*10|out of 10|and above|\+|or above|or more)?"
                      r"|(\d{1,2}(?:\.\d{1,2})?)\s*(?:/\s*10\s*)?(?:cgpa|gpa|cpi)", re.I)
PCT_REQ = re.compile(r"(\d{2})\s*%\s*(?:and above|or above|or more|\+)?\s*(?:marks\s+)?(?:throughout|in all|aggregate|across|in\s+(?:10th|ssc|x)\b.*?(?:graduation|degree|b\.?\s?e|b\.?\s?tech))", re.I)


def academic_ok(text):
    """False if the posting states a CGPA/percentage cutoff above the candidate's (MASTER academics)."""
    from .common import MASTER
    ac = MASTER.get("academics") or {}
    cg = float(ac.get("cgpa") or 10)
    for m in CGPA_REQ.finditer(text or ""):
        v = float(m.group(1) or m.group(2))
        if 5 <= v <= 10 and v > cg + 0.05:
            return False, f"needs CGPA {v:g}+ (you have {cg:g})"
    for m in PCT_REQ.finditer(text or ""):
        v = int(m.group(1))
        if 50 <= v <= 95 and v > cg * 10:  # CGPA -> % (Anna University: x10)
            return False, f"needs {v}% throughout"
    return True, ""


# ---------------------------------------------------------------- labels for the web app
INTERN = re.compile(r"\bintern(ship)?s?\b|\btrainee\b|\bapprentice", re.I)
FRESHER = re.compile(r"\b(fresher|graduate|entry[- ]level|junior|associate|new grad|campus|0\s*-\s*[12]\s*(?:years|yrs))\b", re.I)
BOARD_SOURCES = ("greenhouse", "lever", "ashby", "workable", "smartrecruiters", "recruitee")
MASS_PORTALS = ("linkedin", "naukri", "indeed", "internshala", "glassdoor", "foundit", "monster", "shine")


def job_kind(title, desc=""):
    if INTERN.search(title or ""):
        return "internship"
    if FRESHER.search(title or "") or FRESHER.search((desc or "")[:3000]):
        return "fresher"
    return "job"


def work_mode(location, desc=""):
    t = f"{location} {(desc or '')[:3000]}".lower()
    if "hybrid" in t:
        return "hybrid"
    if re.search(r"\bremote\b|work from home|\bwfh\b", t):
        return "remote"
    return "onsite"


APPLICANTS = re.compile(r"(?:over\s+)?(\d[\d,]*)\+?\s+applicants|(\d[\d,]*)\+?\s+(?:people\s+)?(?:have\s+)?applied", re.I)


def competition(job, company_type="", applicants=None):
    """(low|medium|high, why). Lower = fewer people likely competing. Heuristic, not a promise."""
    src = (job.get("source") or "").lower()
    text = f"{job.get('description') or ''}"[:6000]
    if applicants is None:
        m = APPLICANTS.search(text)
        applicants = int((m.group(1) or m.group(2)).replace(",", "")) if m else None
    if applicants is not None:
        lvl = "low" if applicants < 50 else "medium" if applicants < 150 else "high"
        return lvl, f"{applicants} applicants listed"
    pts, why = 0, []
    if any(b in src for b in BOARD_SOURCES):
        pts -= 2; why.append("posted only on the company's own careers page")
    if any(p in src or p in (job.get("url") or "").lower() for p in MASS_PORTALS):
        pts += 2; why.append("on a mass job portal")
    ct = (company_type or "").lower()
    if ct in ("startup", "ai_company"):
        pts -= 1; why.append("small company")
    elif ct in ("big_tech", "big_it_services", "conglomerate"):
        pts += 2; why.append("big brand")
    age = age_days(job.get("posted_at"))
    if age is not None and age <= 3:
        pts -= 1; why.append("posted in the last 3 days")
    elif age is not None and age > 14:
        pts += 1; why.append("open for 2+ weeks")
    if region(job.get("location")) == "remote" and "india" not in (job.get("location") or "").lower():
        pts += 2; why.append("worldwide remote")
    lvl = "low" if pts <= -2 else "medium" if pts <= 1 else "high"
    return lvl, "; ".join(why) or "no strong signal"


TITLE_YEARS = re.compile(r"(\d+)\s*(?:-|to)\s*\d+\s*(?:yrs?|years?)|(\d+)\s*\+\s*(?:yrs?|years?)", re.I)


OPEN_REMOTE = ["worldwide", "global", "anywhere", "apac", "asia pacific", "asia", "international", "full time", "full-time",
               "part time", "fully", "work", "from", "home", "first", "only", "friendly", "hybrid", "office", "ok", "time zone",
               "timezone", "ist", "flexible", "contract", "and", "or", "in", "the"]


def location_ok(location):
    """India-only mode: keep India, unknown and open-worldwide remote; drop abroad + other-country remote."""
    lc = CONFIG["locations"]
    if not lc.get("india_only"):
        return True, ""
    r = region(location)
    if r == "abroad":
        return False, "located outside India"
    if r == "remote":
        loc = f" {(location or '').lower()} "
        if any(w in loc for w in lc["india_words"]):
            return True, ""
        if any(w in loc for w in lc.get("foreign_words") or []):
            return False, "remote, but only for another country"
        rest = re.sub(r"[^a-z ]", " ", loc)
        for w in lc["remote_words"] + OPEN_REMOTE:
            rest = rest.replace(w, " ")
        if rest.strip():  # "Zürich (Remote)": a place that isn't India
            return False, "remote, but only for another country"
    return True, ""


def check(job):
    old, why = too_old(job.get("posted_at"))
    if old:
        return False, why
    ok, why = location_ok(job.get("location"))
    if not ok:
        return False, why
    m = TITLE_YEARS.search(job.get("title") or "")
    if m and int(m.group(1) or m.group(2)) >= 3:
        return False, f"needs {m.group(1) or m.group(2)}+ years"
    if listing_page(job.get("company"), job.get("title")):
        return False, "listing page, not a job"
    for fn, arg in ((title_ok, job["title"]), (scam_check, job), (experience_ok, job["description"][:4000]),
                    (academic_ok, job["description"][:8000])):
        ok, why = fn(arg)
        if not ok:
            return False, why
    return True, ""


def norm_key(company, title):
    """Same job posted on several sites -> same key."""
    c = re.sub(r"\b(pvt|private|ltd|limited|inc|llc|technologies|technology|solutions|labs|india)\b", "", (company or "").lower())
    t = re.sub(r"\(.*?\)|-.*$", "", (title or "").lower())
    return re.sub(r"[^a-z0-9]", "", c) + "|" + re.sub(r"[^a-z0-9]", "", t)
