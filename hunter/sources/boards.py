"""Public job-board APIs: Greenhouse, Lever, Ashby. No scraping, no login."""
from datetime import datetime, timezone

import requests

from ..common import COMPANIES, job_id, log, now_ist, strip_html, to_iso

UA = {"User-Agent": "hunter-job-agent/1.0 (personal job search)"}


def _get(url, params=None):
    r = requests.get(url, params=params, headers=UA, timeout=30)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def _job(source, company, title, location, url, desc, posted):
    return {"id": job_id(url), "source": source, "company": company, "title": title or "",
            "location": location or "", "url": url, "description": strip_html(desc)[:8000],
            "posted_at": to_iso(posted), "found_at": now_ist().isoformat()}


def greenhouse(slug):
    data = _get(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs", {"content": "true"})
    if data is None:
        return None
    company = slug
    out = []
    for j in data.get("jobs", []):
        company = j.get("company_name") or company
        out.append(_job("greenhouse", company, j.get("title"), (j.get("location") or {}).get("name"),
                        j.get("absolute_url"), j.get("content"), j.get("first_published") or j.get("updated_at")))
    return out


def lever(slug):
    data = _get(f"https://api.lever.co/v0/postings/{slug}", {"mode": "json"})
    if data is None:
        return None
    out = []
    for j in data:
        cats = j.get("categories") or {}
        loc = cats.get("location") or ", ".join(cats.get("allLocations") or [])
        posted = ""
        if j.get("createdAt"):
            posted = datetime.fromtimestamp(j["createdAt"] / 1000, timezone.utc).isoformat()
        desc = (j.get("descriptionPlain") or "") + "\n" + "\n".join(
            strip_html(l.get("content", "")) for l in j.get("lists") or [])
        out.append(_job("lever", slug, j.get("text"), loc, j.get("hostedUrl"), desc, posted))
    return out


def ashby(slug):
    data = _get(f"https://api.ashbyhq.com/posting-api/job-board/{slug}", {"includeCompensation": "true"})
    if data is None:
        return None
    out = []
    for j in data.get("jobs", []):
        loc = j.get("location") or ""
        if j.get("isRemote"):
            loc = f"{loc} (Remote)"
        desc = j.get("descriptionPlain") or j.get("descriptionHtml") or ""
        comp = (j.get("compensation") or {}).get("compensationTierSummary")
        if comp:
            desc += f"\nCompensation: {comp}"
        out.append(_job("ashby", slug, j.get("title"), loc, j.get("jobUrl"), desc, j.get("publishedAt")))
    return out


FETCHERS = {"greenhouse": greenhouse, "lever": lever, "ashby": ashby}


def fetch_all(report_missing=False):
    jobs, missing = [], []
    for board, fn in FETCHERS.items():
        for slug in COMPANIES.get(board) or []:
            try:
                res = fn(slug)
            except Exception as e:  # one bad board must not stop the run
                log.warning("%s/%s failed: %s", board, slug, e)
                continue
            if res is None:
                missing.append(f"{board}/{slug}")
                continue
            jobs.extend(res)
    if missing:
        log.info("Board slugs not found: %s", ", ".join(missing))
    return (jobs, missing) if report_missing else jobs
