"""Local web app:  python -m hunter web   ->  http://127.0.0.1:8000

A JSON API over data/hunter.db plus the built React UI (web/dist). Runs only on this machine.
"""
import collections
import logging
import os
import threading
import time
from datetime import datetime

from fastapi import Body, FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import filtering, llm, pipeline
from .sources import boards
from .common import CONFIG, MASTER, ROOT, env, log, now_ist
from .db import connect, meta_get, meta_set

DIST = ROOT / "web" / "dist"
RESUME = ROOT / "profile" / "resumes" / "resume_main.pdf"
OPEN = ("scored", "queued", "ready", "manual")
USER_STATUSES = ("", "saved", "applied", "interview", "offer", "rejected", "hidden")
COLS = ("id, source, company, title, location, url, posted_at, found_at, score, reason, pay, rounds, contact_email, "
        "domain, region, status, kind, competition, comp_why, company_type, work_mode, summary, applicants, "
        "user_status, user_note")

app = FastAPI(title="InternSearch", docs_url="/api/docs")


# ---------------------------------------------------------------- live search runner
class Runner:
    def __init__(self):
        self.lock = threading.Lock()
        self.running = False
        self.stage = "idle"
        self.started = self.finished = ""
        self.error = ""
        self.lines = collections.deque(maxlen=200)

    def emit(self, record):
        self.lines.append(f"{time.strftime('%H:%M:%S')} {record.getMessage()}")

    def start(self, sources, max_score):
        with self.lock:
            if self.running:
                return False
            self.running, self.error, self.stage = True, "", "starting"
            self.started, self.finished = now_ist().isoformat(), ""
            self.lines.clear()
        threading.Thread(target=self._run, args=(sources, max_score), daemon=True).start()
        return True

    def _run(self, sources, max_score):
        con = connect()
        llm.reset_run()
        llm.use_db(con)
        try:
            pipeline.RUN_DEADLINE = time.time() + 40 * 60  # module default is set at import time
            pipeline.SCORE_PER_RUN = max_score
            last = meta_get(con, "last_jsearch", "")
            # JSearch free tier is 200 calls/month (6 per search): run it at most every 20 hours
            if env("RAPIDAPI_KEY") and (not last or (now_ist() - datetime.fromisoformat(last)).total_seconds() > 20 * 3600):
                os.environ["HUNTER_FORCE_ALL"] = "1"
                meta_set(con, "last_jsearch", now_ist().isoformat())
            else:
                os.environ.pop("HUNTER_FORCE_ALL", None)
            self.stage = "finding jobs"
            pipeline.discover(con, sources or None)
            self.stage = "AI checking + scoring"
            pipeline.score(con)
            meta_set(con, "last_search", now_ist().isoformat())
            self.stage = "done"
        except Exception as e:  # shown in the UI, run stays usable
            log.exception("search failed")
            self.error, self.stage = str(e), "failed"
        finally:
            con.close()
            self.running, self.finished = False, now_ist().isoformat()


RUNNER = Runner()


class _Tap(logging.Handler):
    def emit(self, record):
        RUNNER.emit(record)


log.addHandler(_Tap(level=logging.INFO))


def _rows(sql, args=()):
    con = connect()
    try:
        return [dict(r) for r in con.execute(sql, args).fetchall()]
    finally:
        con.close()


# ---------------------------------------------------------------- API
@app.get("/api/jobs")
def jobs(min_score: int = 0, include_hidden: bool = False, include_abroad: bool = False):
    """Every open job that passed the rule filter and the AI check. The UI filters/sorts client-side."""
    rows = _rows(f"SELECT {COLS} FROM jobs WHERE status IN ({','.join('?' * len(OPEN))}) AND COALESCE(score,0) >= ? "
                 f"ORDER BY score DESC, found_at DESC", (*OPEN, min_score))
    for r in rows:
        r["company"] = _pretty(r["company"])
        r["kind"] = r["kind"] or filtering.job_kind(r["title"])
        r["competition"] = r["competition"] or "medium"
        r["posted"] = filtering.posted_label(r["posted_at"])
        r["origin"] = _origin(r["source"], r["url"])
    if not include_hidden:
        rows = [r for r in rows if r["user_status"] != "hidden"]
    if not include_abroad:  # India / remote only
        rows = [r for r in rows if r["region"] != "abroad" or r["work_mode"] == "remote"]
    return rows


_NAMES = {}


def _pretty(company):
    """Board slugs ('hevodata') -> the name from startups.txt ('Hevo Data')."""
    c = (company or "").strip()
    if not c or c != c.lower() or " " in c:
        return c
    if not _NAMES:
        for line in (ROOT / "startups.txt").read_text(encoding="utf-8").splitlines():
            if line.strip() and not line.startswith("#"):
                for v in boards._variants(line.strip()):
                    _NAMES.setdefault(v, line.strip())
    return _NAMES.get(c, c.capitalize())


def _origin(source, url):
    s, u = (source or "").lower(), (url or "").lower()
    for b in filtering.BOARD_SOURCES:
        if b in s:
            return "Company careers page"
    for p in filtering.MASS_PORTALS:
        if p in u or p in s:
            return p.capitalize()
    if s.startswith("jsearch"):
        return "Google Jobs"
    return (source or "web").split(":")[0].capitalize()


@app.get("/api/jobs/{job_id}")
def job(job_id: str):
    r = _rows(f"SELECT {COLS}, description, note FROM jobs WHERE id=?", (job_id,))
    if not r:
        raise HTTPException(404, "job not found")
    r[0]["company"] = _pretty(r[0]["company"])
    return r[0]


@app.post("/api/jobs/{job_id}/status")
def set_status(job_id: str, body: dict = Body(...)):
    st = body.get("user_status", "")
    if st not in USER_STATUSES:
        raise HTTPException(400, f"user_status must be one of {USER_STATUSES}")
    con = connect()
    try:
        con.execute("UPDATE jobs SET user_status=?, user_note=COALESCE(?, user_note) WHERE id=?",
                    (st, body.get("note"), job_id))
        con.commit()
    finally:
        con.close()
    return {"ok": True}


@app.get("/api/blocked")
def blocked(limit: int = 300):
    """Jobs the strict filter removed (fees, scams, courses, unpaid, CGPA cutoff) - for transparency."""
    return _rows("""SELECT id, company, title, url, note, source FROM jobs WHERE status='rejected' AND (
                    note LIKE '%pay%' OR note LIKE '%scam%' OR note LIKE '%course%' OR note LIKE '%unpaid%'
                    OR note LIKE '%CGPA%' OR note LIKE '%throughout%') ORDER BY found_at DESC LIMIT ?""", (limit,))


@app.get("/api/stats")
def stats():
    con = connect()
    try:
        q = lambda sql, a=(): con.execute(sql, a).fetchone()[0]
        reasons = collections.Counter()
        for r in con.execute("SELECT note FROM jobs WHERE status='rejected'"):
            n = (r["note"] or "").lower()
            key = ("fee / paid program" if "pay" in n else "scam signs" if "scam" in n else
                   "course / training" if "course" in n else "unpaid" if "unpaid" in n else
                   "CGPA / % cutoff" if ("cgpa" in n or "throughout" in n) else
                   "needs 3+ yrs" if "years" in n else "not your role" if "role" in n or "title" in n else "other")
            reasons[key] += 1
        sources = collections.Counter(_origin(r["source"], r["url"]) for r in
                                      con.execute(f"SELECT source, url FROM jobs WHERE status IN ({','.join('?' * len(OPEN))})", OPEN))
        return {"total_seen": q("SELECT COUNT(*) FROM jobs"),
                "open": q(f"SELECT COUNT(*) FROM jobs WHERE status IN ({','.join('?' * len(OPEN))})", OPEN),
                "unscored": q("SELECT COUNT(*) FROM jobs WHERE status='new'"),
                "rejected": q("SELECT COUNT(*) FROM jobs WHERE status='rejected'"),
                "applied": q("SELECT COUNT(*) FROM jobs WHERE user_status='applied'"),
                "saved": q("SELECT COUNT(*) FROM jobs WHERE user_status='saved'"),
                "reject_reasons": dict(reasons.most_common()),
                "sources": dict(sources.most_common()),
                "companies_tracked": sum(len(v or []) for k, v in _companies().items() if k != "cold"),
                "last_search": meta_get(con, "last_search", "")}
    finally:
        con.close()


def _companies():
    from .common import COMPANIES
    return COMPANIES


@app.post("/api/search")
def search(body: dict = Body(default={})):
    sources = body.get("sources") or []
    max_score = int(body.get("max_score") or env("HUNTER_MAX_SCORE", "60"))
    if not RUNNER.start(sources, max(1, min(300, max_score))):
        return JSONResponse({"ok": False, "message": "a search is already running"}, status_code=409)
    return {"ok": True}


@app.get("/api/search/status")
def search_status():
    return {"running": RUNNER.running, "stage": RUNNER.stage, "started": RUNNER.started,
            "finished": RUNNER.finished, "error": RUNNER.error, "log": list(RUNNER.lines)[-60:]}


@app.get("/api/profile")
def profile():
    keys = {k: bool(env(k)) for k in ("GEMINI_API_KEY", "RAPIDAPI_KEY", "ADZUNA_APP_ID", "GMAIL_APP_PASSWORD",
                                      "TELEGRAM_BOT_TOKEN")}
    keys["AI"] = bool(llm.provider()) or bool(env("HUNTER_FAKE"))
    keys["provider"] = llm.provider()
    return {"name": MASTER["name"], "headline": MASTER.get("headline", ""), "academics": MASTER.get("academics", {}),
            "skills": {k: v["items"] for k, v in MASTER["skills"].items()},
            "projects": [p["title"] for p in MASTER.get("projects", [])],
            "keys": keys, "resume": RESUME.exists(), "min_score": CONFIG["min_score"]}


@app.get("/api/resume")
def resume():
    if not RESUME.exists():
        raise HTTPException(404, "no resume at profile/resumes/resume_main.pdf")
    return FileResponse(RESUME, media_type="application/pdf", filename=f"{MASTER['name'].replace(' ', '_')}_Resume.pdf")


# ---------------------------------------------------------------- UI
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/{path:path}", include_in_schema=False)
def ui(path: str):
    f = DIST / path
    if path and f.is_file() and DIST in f.resolve().parents:
        return FileResponse(f)
    if (DIST / "index.html").exists():
        return FileResponse(DIST / "index.html")
    return JSONResponse({"message": "UI not built yet: cd web && npm install && npm run build"})


def serve(host="127.0.0.1", port=8000):
    import uvicorn
    uvicorn.run(app, host=host, port=port, log_level="warning")
