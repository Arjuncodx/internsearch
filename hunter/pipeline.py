import json
import math
import random
import time
from datetime import date

from . import contacts, filtering, mailer, pack, report, scoring
from .common import COMPANIES, CONFIG, DATA, OUT, ROOT, env, fake_mode, job_id, log, now_ist, parse_date, today_str
from .db import meta_get, meta_set, upsert_job
from .llm import LLMBudgetExceeded, LLMBusy, ask_json
from .sources import adzuna, alerts, boards, remote

SCORE_PER_RUN = int(env("HUNTER_MAX_SCORE", "50"))
PACKS_PER_RUN = int(env("HUNTER_MAX_PACKS", "12"))
COLD_PACKS_PER_RUN = 5
RUN_DEADLINE = time.time() + 25 * 60  # score() and build_packs() start no new job after this


def _past_deadline(stage):
    if time.time() < RUN_DEADLINE:
        return False
    log.warning("run deadline (25 min) reached, %s stops here", stage)
    return True


# ---------------------------------------------------------------- expire
def expire_old(con):
    """Open jobs whose posting is older than freshness.max_age_days become 'expired' (left out of DIGEST and WhatsApp).
    The cold-email track is retired: any cold job still open is closed."""
    con.execute("UPDATE jobs SET status='closed' WHERE track='cold' AND status!='closed'")
    n = 0
    for r in con.execute("SELECT id, posted_at FROM jobs WHERE status IN ('new','scored','queued','ready','manual')").fetchall():
        old, why = filtering.too_old(r["posted_at"])
        if old and why.startswith("older"):
            con.execute("UPDATE jobs SET status='expired', note=? WHERE id=?", (why, r["id"]))
            n += 1
    con.commit()
    if n:
        log.info("expired %d jobs older than %s days", n, (CONFIG.get("freshness") or {}).get("max_age_days", 7))
    return n


def refilter_existing(con):
    """Run today's rule filter on open jobs, so new rules also apply to jobs found before they existed.
    Rule-rejected jobs that today's rules accept (e.g. a place name added) are reopened."""
    for r in con.execute("SELECT * FROM jobs WHERE status='rejected' AND (note LIKE 'located outside%' OR "
                         "note LIKE 'remote, but%' OR note='role not in target list')").fetchall():
        j = dict(r)
        j["title"], j["description"] = j.get("title") or "", j.get("description") or ""
        if filtering.check(j)[0]:
            con.execute("UPDATE jobs SET status='new', note='' WHERE id=?", (j["id"],))
    for co in bad_companies(con):
        for r in con.execute("SELECT id, company FROM jobs WHERE status IN ('new','scored','queued','ready','manual')").fetchall():
            if _co(r["company"]) == co:
                con.execute("UPDATE jobs SET status='rejected', note='same company: charged fees / course / scam before' WHERE id=?", (r["id"],))
    notes = {}
    for r in con.execute("SELECT * FROM jobs WHERE status IN ('new','scored','queued','ready','manual')").fetchall():
        j = dict(r)
        j["title"], j["description"] = j.get("title") or "", j.get("description") or ""
        ok, why = filtering.check(j)
        if not ok:
            con.execute("UPDATE jobs SET status='rejected', note=? WHERE id=?", (why, j["id"]))
            notes[why] = notes.get(why, 0) + 1
            log.info("re-filter rejected %s | %s: %s", j["company"], j["title"][:70], why)
    con.commit()
    if notes:
        log.info("re-filter: rejected %d existing jobs (%s)", sum(notes.values()),
                 ", ".join(f"{k}: {v}" for k, v in notes.items()))
    return sum(notes.values())


# ---------------------------------------------------------------- fee-charging companies
_FRAUD_NOTE = ("pay", "scam", "course")


def _co(company):
    return filtering.norm_key(company, "").split("|")[0]


def bad_companies(con):
    """Companies with any posting rejected for fees / scam / course: every posting from them is blocked."""
    out = set()
    for r in con.execute("SELECT company, note FROM jobs WHERE status='rejected'"):
        n = (r["note"] or "").lower()
        if any(w in n for w in _FRAUD_NOTE) and _co(r["company"]):
            out.add(_co(r["company"]))
    return out


def block_company(con, company, why):
    n = 0
    for r in con.execute("SELECT id, company FROM jobs WHERE status NOT IN ('rejected','expired')").fetchall():
        if _co(r["company"]) == _co(company):
            con.execute("UPDATE jobs SET status='rejected', note=? WHERE id=?", (f"same company: {why}", r["id"]))
            n += 1
    if n:
        log.info("blocked %d more postings from %s (%s)", n, company, why)


# ---------------------------------------------------------------- discover
def discover(con, sources=None):
    expire_old(con)  # start of every run
    refilter_existing(con)
    fetchers = {"boards": boards.fetch_all, "adzuna": adzuna.fetch_all,
                "remote": remote.fetch_all, "alerts": alerts.fetch_all}
    found = []
    for name, fn in fetchers.items():
        if sources and name not in sources:
            continue
        try:
            got = fn()
            log.info("source %s: %d", name, len(got))
            found += got
        except Exception as e:
            log.warning("source %s failed: %s", name, e)
    known = {r["nkey"] for r in con.execute("SELECT nkey FROM jobs WHERE nkey!=''")}
    blocked = bad_companies(con)
    new = rejected = 0
    for j in found:
        j["nkey"] = filtering.norm_key(j["company"], j["title"])
        if j["nkey"] in known:
            continue  # same job seen on another site
        j["region"] = filtering.region(j["location"])
        if upsert_job(con, j):
            known.add(j["nkey"])
            ok, why = filtering.check(j)
            if ok and _co(j["company"]) in blocked:
                ok, why = False, "same company: charged fees / course / scam before"
            if not ok:
                con.execute("UPDATE jobs SET status='rejected', note=? WHERE id=?", (why, j["id"]))
                rejected += 1
            else:
                new += 1
    # cold-email track: one pseudo-job per company domain, once
    for c in COMPANIES.get("cold") or []:
        jid = job_id(f"cold:{c['domain']}")
        upsert_job(con, {"id": jid, "source": "cold", "company": c["name"], "title": "Data Science / ML Intern (enquiry)",
                         "location": c.get("location", ""), "url": f"https://{c['domain']}", "description": c.get("about", ""),
                         "posted_at": "", "found_at": now_ist().isoformat(), "track": "cold", "domain": c["domain"],
                         "nkey": f"cold|{c['domain']}", "region": filtering.region(c.get("location", ""))})
    con.commit()
    log.info("discover: %d raw, %d new passing filter, %d rejected", len(found), new, rejected)
    return new


# ---------------------------------------------------------------- score
def score(con):
    """Score 'new' jobs, then re-score older-version scores (highest first), all within HUNTER_MAX_SCORE.
    HUNTER_RESCORE_FIRST=1 puts the re-scores first."""
    def new_jobs(limit):
        return con.execute("SELECT * FROM jobs WHERE status='new' ORDER BY found_at DESC LIMIT ?", (limit,)).fetchall()

    def old_version(limit):
        return con.execute("""SELECT * FROM jobs WHERE status IN ('scored','queued','ready','manual')
                              AND COALESCE(score_version,1) < ? ORDER BY score DESC LIMIT ?""",
                           (scoring.SCORING_VERSION, limit)).fetchall()

    if env("HUNTER_RESCORE_FIRST") == "1":
        first = old_version(SCORE_PER_RUN)
        then = new_jobs(SCORE_PER_RUN - len(first)) if SCORE_PER_RUN - len(first) > 0 else []
    else:
        first = new_jobs(SCORE_PER_RUN)
        then = old_version(SCORE_PER_RUN - len(first)) if SCORE_PER_RUN - len(first) > 0 else []
    n = rescored = 0
    for j in list(first) + list(then):
        if _past_deadline("scoring"):
            break
        again = j["status"] != "new"
        try:
            s = scoring.score(dict(j))
        except LLMBudgetExceeded:
            break
        except Exception as e:
            log.warning("score failed %s: %s", j["id"], e)
            continue
        if j["track"] == "cold":  # hand-picked companies: no boosts, between min_score and 80
            total = min(80, max(s["score"], CONFIG["min_score"]))
        else:  # location + freshness + company type together add at most +10; final score at most 95
            boost = min(10, filtering.location_boost(j["location"]) + filtering.freshness_boost(j["posted_at"])
                        + s.get("company_adjust", 0))
            total = max(0, min(95, s["score"] + boost, s.get("cap", 100)))
        comp, comp_why = filtering.competition(dict(j), s.get("company_type", ""), s.get("applicants"))
        if s.get("middleman") and comp == "low":
            comp = "medium"
        con.execute("""UPDATE jobs SET kind=?, competition=?, comp_why=?, company_type=?, work_mode=?, summary=?, applicants=?
                       WHERE id=?""",
                    (filtering.job_kind(j["title"], j["description"]), comp, comp_why, s.get("company_type", ""),
                     s.get("work_mode") or filtering.work_mode(j["location"], j["description"]), s.get("summary", ""),
                     s.get("applicants"), j["id"]))
        if s.get("reject"):  # strict: fee / scam / course / unpaid / CGPA cutoff never reach the feed
            con.execute("UPDATE jobs SET status='rejected', note=?, score=?, reason=?, score_version=?, scored_at=? WHERE id=?",
                        (s["reject"], total, s["reason"], scoring.SCORING_VERSION, now_ist().isoformat(), j["id"]))
            log.info("AI rejected %s | %s: %s", j["company"], j["title"][:60], s["reject"])
            if any(w in s["reject"].lower() for w in _FRAUD_NOTE):
                block_company(con, j["company"], s["reject"])
            n += 1
            continue
        if again:  # keep the job's place in the flow; only drop it if it no longer qualifies
            status = "scored" if total < CONFIG["min_score"] else j["status"]
            log.info("rescored %s | %s: %s -> %s (%s)", j["company"], j["title"][:60], j["score"], total, s["reason"])
            rescored += 1
        else:
            status = "queued" if total >= CONFIG["min_score"] else "scored"
        con.execute("""UPDATE jobs SET score=?, reason=?, pay=?, rounds=?, status=?, score_version=?, scored_at=?,
                       contact_email=COALESCE(NULLIF(contact_email,''),?), domain=COALESCE(NULLIF(domain,''),?) WHERE id=?""",
                    (total, s["reason"], s["pay"], s["rounds"], status, scoring.SCORING_VERSION, now_ist().isoformat(),
                     s["contact_email"], s["domain"], j["id"]))
        n += 1
    con.commit()
    log.info("scored %d (%d re-scored)", n, rescored)


# ---------------------------------------------------------------- packs
_SKIP_LOGGED = set()
RESUMES = ROOT / "profile" / "resumes"


def resume_file(acc):
    """The fixed resume this account always attaches (profile/resumes/resume_<id>.pdf), or None if missing."""
    f = RESUMES / f"resume_{acc['id']}.pdf"
    return f if f.exists() else None


def _resume_accounts():
    """Accounts that have their own resume file. Accounts without one never get jobs."""
    accs = []
    for a in CONFIG["accounts"]:
        if resume_file(a):
            accs.append(a)
        elif a["id"] + ":resume" not in _SKIP_LOGGED:
            _SKIP_LOGGED.add(a["id"] + ":resume")
            log.info("account %s skipped: no profile/resumes/resume_%s.pdf", a["id"], a["id"])
    return accs


def _usable_accounts():
    """Accounts with a resume file whose app-password secret exists (logs each skipped account once per run)."""
    usable = []
    for a in _resume_accounts():
        if mailer.password(a):
            usable.append(a)
        elif a["id"] not in _SKIP_LOGGED:
            _SKIP_LOGGED.add(a["id"])
            log.info("account %s skipped: no password", a["id"])
    return usable


def _assign_account(con, score_):
    tier = "top" if score_ >= CONFIG["top_score"] else "normal"
    usable = _usable_accounts()
    pool = usable or _resume_accounts()  # no passwords at all (local/dry run): any account with a resume file
    if not pool:
        raise RuntimeError("no account has a resume file in profile/resumes/")
    accs = ([a for a in pool if a["tier"] == tier]
            or [a for a in pool if a["tier"] == "normal"]  # top tier has no password -> least-loaded normal account
            or pool)
    # least-loaded account of the tier among ready+sent jobs
    load = {a["id"]: con.execute("SELECT COUNT(*) n FROM jobs WHERE account=? AND status IN ('ready','sent')",
                                 (a["id"],)).fetchone()["n"] for a in accs}
    return min(accs, key=lambda a: load[a["id"]])


def _reassign_ready(con):
    """Move 'ready' jobs off accounts that have no password, so they can still be sent."""
    usable = {a["id"] for a in _usable_accounts()}
    if not usable:
        return
    for j in con.execute("SELECT id, score, account FROM jobs WHERE status='ready'").fetchall():
        if j["account"] not in usable:
            acc = _assign_account(con, j["score"] or 0)
            con.execute("UPDATE jobs SET account=? WHERE id=?", (acc["id"], j["id"]))
            log.info("job %s moved from account %s to %s", j["id"], j["account"], acc["id"])
    con.commit()


def write_pack_files(j, p, acc, pdf_rel):
    d = ROOT / "packs" / today_str() / f"{j['id']}"
    d.mkdir(parents=True, exist_ok=True)
    md = [f"# {j['company']} - {j['title']}", "",
          f"- **Score:** {j['score']}  |  **Location:** {j['location'] or '?'}  |  **Pay:** {j['pay']}  |  **Rounds:** {j['rounds']}",
          f"- **Apply link:** {j['url']}", f"- **Contact:** {j['contact_email'] or 'none found - apply via link'}",
          f"- **Send from:** {acc['email']}", f"- **Why you fit:** {p['angle']}", f"- **Resume PDF:** `{pdf_rel}` (attached as <Name>_Resume.pdf)", "",
          "## Email", f"**Subject:** {p['subject']}", "", "```", p["email"], "```", "",
          "## Portal cover note", "```", p["cover_note"], "```", "", "## Interview prep"]
    for qa in p["interview"]:
        md += [f"**Q: {qa['q']}**", "", qa["a"], ""]
    if p["gaps"]:
        md += ["## Gaps (don't claim these; learn or prepare an honest answer)", ", ".join(p["gaps"])]
    if p["problems"]:
        md += ["", "## Guard warnings (review before sending)", *[f"- {x}" for x in p["problems"]]]
    (d / "README.md").write_text("\n".join(md), encoding="utf-8")
    return d.relative_to(ROOT).as_posix()


def build_packs(con):
    if not CONFIG.get("packs_enabled", True):
        log.info("packs paused")
        return
    rows = con.execute("SELECT * FROM jobs WHERE status='queued' ORDER BY score DESC, found_at DESC").fetchall()
    tried = cold = 0
    for row in rows:
        if tried >= PACKS_PER_RUN or _past_deadline("pack building"):
            break
        j = dict(row)
        if j["track"] == "cold":
            if cold >= COLD_PACKS_PER_RUN:
                continue  # at most 5 new cold packs per run; the rest wait in 'queued'
            cold += 1
        tried += 1
        try:
            if not j["contact_email"] or not contacts.deliverable(j["contact_email"]):
                j["contact_email"] = "" if fake_mode() else contacts.find(j)
            if j["track"] == "cold":
                log.info("cold contact %s (%s) -> %s", j["company"], j["domain"], j["contact_email"] or "none found")
            if fake_mode() and not j["contact_email"] and j["source"] != "alert":
                j["contact_email"] = "careers@example.com"
            acc = _assign_account(con, j["score"])
            p = pack.make(j, kind=j["track"])
        except LLMBudgetExceeded:
            break
        except LLMBusy:
            log.info("pack deferred (models busy), will retry next run: %s %s", j["company"], j["title"])
            continue  # status stays 'queued'
        except Exception as e:
            log.warning("pack failed %s: %s", j["id"], e)
            continue
        pack_dir = write_pack_files(j, p, acc, resume_file(acc).relative_to(ROOT).as_posix())
        (OUT / "packs").mkdir(parents=True, exist_ok=True)
        (OUT / "packs" / f"{j['id']}.json").write_text(json.dumps(p, indent=1), encoding="utf-8")
        status = "ready" if j["contact_email"] and not p["problems"] else "manual"
        con.execute("UPDATE jobs SET status=?, contact_email=?, account=?, pack_dir=?, angle=?, gaps=?, packed_at=? WHERE id=?",
                    (status, j["contact_email"], acc["id"], pack_dir, p["angle"], json.dumps(p["gaps"]),
                     now_ist().isoformat(), j["id"]))
        con.commit()
        log.info("pack %s %s -> %s", j["company"], j["title"], status)


# ---------------------------------------------------------------- send
def _cap(con, acc):
    start = meta_get(con, "start_date") or today_str()
    meta_set(con, "start_date", start)
    days = (date.fromisoformat(today_str()) - date.fromisoformat(start)).days
    return acc["warmup_cap"] if days < CONFIG["warmup_days"] else acc["daily_cap"]


def _sent_today(con, acc_id):
    return con.execute("SELECT COUNT(*) n FROM emails WHERE account=? AND day=?", (acc_id, today_str())).fetchone()["n"]


def send(con):
    mode = mailer.sending_mode()
    if mode == "dry_run":
        log.info("dry_run: not sending anything")
        return
    h = now_ist().hour
    lo, hi = CONFIG["send_window_hours"]
    if not lo <= h < hi:
        return
    runs_left = max(1, hi - h)
    _reassign_ready(con)
    for acc in _usable_accounts():
        cap = CONFIG["preview_per_day"] if mode == "preview" else _cap(con, acc)
        left = cap - _sent_today(con, acc["id"])
        quota = math.ceil(left / runs_left) if left > 0 else 0
        rows = con.execute("SELECT * FROM jobs WHERE status='ready' AND account=? ORDER BY score DESC LIMIT ?",
                           (acc["id"], quota)).fetchall()
        for j in rows:
            p = json.loads((OUT / "packs" / f"{j['id']}.json").read_text())
            pdf = resume_file(acc)  # the same fixed resume for every email from this account
            try:
                mid = mailer.send(acc, j["contact_email"], p["subject"], p["email"], pdf)
            except mailer.SendingLocked as e:
                log.info("send locked: %s", e)
                return
            except Exception as e:
                log.warning("send failed %s: %s", j["id"], e)
                continue
            log.info("sent (%s) %s -> %s | %s", mode, acc["email"],
                     f"REVIEW_TO (for {j['contact_email']})" if mode == "preview" else j["contact_email"], p["subject"])
            con.execute("""INSERT INTO emails(job_id,account,to_addr,subject,body,resume_file,kind,preview,sent_at,day,message_id)
                           VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                        (j["id"], acc["id"], j["contact_email"], p["subject"], p["email"], str(pdf), "initial",
                         int(mode == "preview"), now_ist().isoformat(), today_str(), mid))
            if mode == "live":
                con.execute("UPDATE jobs SET status='sent' WHERE id=?", (j["id"],))
            else:
                con.execute("UPDATE jobs SET status='manual', note='previewed' WHERE id=?", (j["id"],))
            con.commit()
            time.sleep(random.uniform(40, 110))  # human-like spacing


def followups(con):
    if mailer.sending_mode() != "live":
        return
    rows = con.execute("""SELECT e.*, j.company, j.title FROM emails e JOIN jobs j ON j.id=e.job_id
                          WHERE e.kind='initial' AND e.preview=0 AND j.status='sent'
                          AND julianday(?) - julianday(e.day) >= ?
                          AND NOT EXISTS (SELECT 1 FROM emails f WHERE f.job_id=e.job_id AND f.kind='followup')""",
                       (today_str(), CONFIG["followup_after_days"])).fetchall()
    for e in rows[:10]:
        acc = mailer.account(e["account"])
        body = (f"Hi,\n\nFollowing up on my note about the {e['title']} role. I'm still very interested and happy to do a "
                f"short call or a test task if that helps.\n\nThanks,\nArjun")
        try:
            mid = mailer.send(acc, e["to_addr"], "Re: " + e["subject"], body, reply_to_msgid=e["message_id"])
        except Exception as ex:
            log.warning("followup failed: %s", ex)
            continue
        con.execute("""INSERT INTO emails(job_id,account,to_addr,subject,body,kind,sent_at,day,message_id)
                       VALUES(?,?,?,?,?,'followup',?,?,?)""",
                    (e["job_id"], e["account"], e["to_addr"], "Re: " + e["subject"], body, now_ist().isoformat(), today_str(), mid))
        con.commit()


# ---------------------------------------------------------------- replies
def check_replies(con):
    addr_to_job = {r["to_addr"]: r["job_id"] for r in con.execute("SELECT to_addr, job_id FROM emails WHERE preview=0")}
    if not addr_to_job:
        return
    for acc in CONFIG["accounts"]:
        try:
            msgs = mailer.fetch_replies(acc, set(addr_to_job))
        except Exception as e:
            log.warning("IMAP %s failed: %s", acc["id"], e)
            continue
        for m in msgs:
            if con.execute("SELECT 1 FROM replies WHERE msg_key=?", (m["key"],)).fetchone():
                continue
            if m["bounce"]:
                bad = next((a for a in addr_to_job if a in m["snippet"].lower()), None)
                if bad:
                    con.execute("UPDATE jobs SET status='bounced' WHERE id=?", (addr_to_job[bad],))
                con.execute("INSERT OR IGNORE INTO replies(job_id,account,from_addr,received_at,subject,snippet,summary,kind,msg_key) VALUES(?,?,?,?,?,?,?,?,?)",
                            (addr_to_job.get(bad), acc["id"], m["from"], now_ist().isoformat(), m["subject"], "", "bounced", "bounce", m["key"]))
                continue
            res = ask_json(f"""TASK: REPLY
A recruiter replied to a job application. Classify and summarise.
Return JSON {{"kind": "interview|positive|question|rejection|auto-reply|unsubscribe|other",
"summary": "one line: what they want and any date/time", "rounds": "interview rounds if mentioned else 'not mentioned'"}}
SUBJECT: {m['subject']}
BODY: {m['snippet']}""", 0.0)
            jid = addr_to_job.get(m["from"])
            con.execute("INSERT OR IGNORE INTO replies(job_id,account,from_addr,received_at,subject,snippet,summary,kind,msg_key) VALUES(?,?,?,?,?,?,?,?,?)",
                        (jid, acc["id"], m["from"], now_ist().isoformat(), m["subject"], m["snippet"][:500],
                         res.get("summary", ""), res.get("kind", "other"), m["key"]))
            if jid:
                st = "closed" if res.get("kind") in ("rejection", "unsubscribe") else "replied"
                con.execute("UPDATE jobs SET status=? WHERE id=?", (st, jid))
                if res.get("rounds") and res["rounds"] != "not mentioned":
                    con.execute("UPDATE jobs SET rounds=? WHERE id=?", (res["rounds"], jid))
            con.commit()


# ---------------------------------------------------------------- report
def daily_report(con, force=False):
    mode = mailer.sending_mode()
    report.digest(con, mode)
    report.export_csv(con)
    rcfg = CONFIG.get("report") or {}
    now = now_ist()
    runs = int(meta_get(con, f"runs_{today_str()}") or 0) + 1
    meta_set(con, f"runs_{today_str()}", runs)

    # short Telegram update every ~2 h, only with items new since the last update (nothing sent if none)
    last = parse_date(meta_get(con, "last_update_at"))
    every_min = rcfg.get("update_every_hours", 2) * 60 - 10
    if last is None or (now - last).total_seconds() / 60 >= every_min:
        since = last.isoformat() if last else now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        update = report.build_update(con, since, CONFIG["min_score"])
        if update:
            report.telegram(update)
        else:
            log.info("no new items since %s, no update sent", since[:16])
        meta_set(con, "last_update_at", now.isoformat())

    # full daily summary once, on the first run at/after daily_summary_hour (--report-now forces it)
    summary_hour = rcfg.get("daily_summary_hour", CONFIG.get("report_hour", 22))
    if not force and (now.hour < summary_hour or meta_get(con, "reported") == today_str()):
        return None
    text = report.build_text(con, mode, runs)
    (OUT).mkdir(exist_ok=True)
    (OUT / f"whatsapp_{today_str()}.txt").write_text(text, encoding="utf-8")
    report.telegram(text)   # each one sends only if its secrets exist
    report.whatsapp(text)
    meta_set(con, "reported", today_str())
    return text
