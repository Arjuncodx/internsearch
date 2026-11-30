"""Public job-board APIs: Greenhouse, Lever, Ashby. No scraping, no login."""
import re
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


def workable(slug):
    r = requests.post(f"https://apply.workable.com/api/v3/accounts/{slug}/jobs", json={}, headers=UA, timeout=30)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    out = []
    for j in r.json().get("results", []):
        loc = j.get("location") or {}
        where = ", ".join(x for x in (loc.get("city"), loc.get("region"), loc.get("country")) if x)
        if j.get("remote"):
            where = f"{where} (Remote)" if where else "Remote"
        desc = " ".join(str(x) for x in (j.get("department") or []) + [j.get("type") or "", j.get("workplace") or ""])
        out.append(_job("workable", slug, j.get("title"), where,
                        f"https://apply.workable.com/{slug}/j/{j.get('shortcode')}/", desc, j.get("published")))
    return out


FETCHERS = {"greenhouse": greenhouse, "lever": lever, "ashby": ashby, "workable": workable}


# ---------------------------------------------------------------- find-boards
_DROP = {"ai", "labs", "technologies", "technology"}


def _variants(name):
    """Slug guesses: 'Observe.AI' -> observeai, observe-ai, observe."""
    toks = re.findall(r"[a-z0-9]+", name.lower())
    core = [t for t in toks if t not in _DROP] or toks
    return list(dict.fromkeys(v for v in ("".join(toks), "-".join(toks), "".join(core), "-".join(core)) if v))


def _append_slugs(path, new):
    """Add slugs under their board in companies.yaml, keeping comments and order."""
    lines = path.read_text(encoding="utf-8").splitlines()
    for board, slugs in new.items():
        if not slugs:
            continue
        head = next((i for i, l in enumerate(lines) if l.strip() == f"{board}:"), None)
        if head is None:  # new section, placed before the cold-email comment block
            at = next((i for i, l in enumerate(lines) if l.startswith("# Cold-email")), len(lines))
            lines[at:at] = [f"{board}:"] + [f"  - {s}" for s in slugs] + [""]
            continue
        end = head + 1
        while end < len(lines) and lines[end].startswith("  - "):
            end += 1
        lines[end:end] = [f"  - {s}" for s in slugs]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def find_boards(names_file, companies_file):
    """Try slug variants of each company on every board; add the ones with real jobs to companies.yaml."""
    names = [l.strip() for l in open(names_file, encoding="utf-8") if l.strip() and not l.startswith("#")]
    known = {b: set(COMPANIES.get(b) or []) for b in FETCHERS}
    new = {b: [] for b in FETCHERS}
    found, missing = [], []
    for name in names:
        hit = None
        for slug in _variants(name):
            for board, fn in FETCHERS.items():
                if slug in known[board] or slug in new[board]:
                    hit = (board, slug, "already listed")
                    break
                try:
                    res = fn(slug)
                except Exception:
                    res = None
                if res:
                    hit = (board, slug, f"{len(res)} jobs")
                    new[board].append(slug)
                    break
            if hit:
                break
        if hit:
            found.append(f"{name} -> {hit[0]}/{hit[1]} ({hit[2]})")
        else:
            missing.append(name)
    _append_slugs(companies_file, new)
    print("FOUND:")
    print("\n".join(f"  {x}" for x in found) or "  none")
    print("NOT FOUND:", ", ".join(missing) or "none")
    print("Added:", {b: s for b, s in new.items() if s})
    return new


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
