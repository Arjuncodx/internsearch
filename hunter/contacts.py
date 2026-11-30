"""Find a real, deliverable hiring email. Never guesses name patterns (guesses bounce
and hurt the sending account). Only uses addresses published by the company."""
import re
from functools import lru_cache

import requests

from .common import log

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
GOOD = ["career", "job", "hr", "talent", "recruit", "hiring", "people", "intern", "campus", "work"]
BAD = ["noreply", "no-reply", "donotreply", "support", "sales", "privacy", "abuse", "legal", "billing",
       "press", "media", "security", "grievance", "invest", "example", "sentry", "wixpress", "domain.com"]
PATHS = ["", "/careers", "/careers/", "/jobs", "/contact", "/contact-us", "/about", "/join-us"]
UA = {"User-Agent": "Mozilla/5.0 (hunter personal job search)"}


def valid_syntax(addr):
    return bool(addr) and EMAIL.fullmatch(addr) is not None and not any(b in addr.lower() for b in BAD)


@lru_cache(maxsize=512)
def has_mx(domain):
    try:
        import dns.resolver
        return len(dns.resolver.resolve(domain, "MX", lifetime=8)) > 0
    except Exception:
        return False


def deliverable(addr):
    return valid_syntax(addr) and has_mx(addr.split("@")[1].lower())


@lru_cache(maxsize=256)
def from_website(domain):
    if not domain:
        return ""
    found = {}
    for path in PATHS:
        try:
            r = requests.get(f"https://{domain}{path}", headers=UA, timeout=15)
        except requests.RequestException:
            continue
        if r.status_code != 200 or "text/html" not in r.headers.get("content-type", ""):
            continue
        for e in EMAIL.findall(r.text):
            e = e.lower().rstrip(".")
            if e.split("@")[1].endswith(domain) and valid_syntax(e):
                found[e] = max(found.get(e, 0), sum(g in e.split("@")[0] for g in GOOD) * 10 + (5 if "career" in path else 0))
    if not found:
        return ""
    best = max(found, key=found.get)
    if found[best] == 0:  # only generic info@/hello@: usable but low priority
        log.info("only generic email on %s: %s", domain, best)
    return best if deliverable(best) else ""


def find(job):
    if job.get("contact_email") and deliverable(job["contact_email"]):
        return job["contact_email"]
    try:
        return from_website(job.get("domain") or "")
    except Exception as e:
        log.warning("contact lookup failed for %s: %s", job.get("domain"), e)
        return ""
