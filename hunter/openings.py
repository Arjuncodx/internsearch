"""Every opening on every watched company's careers page or job board, not only the ones in your roles.

The careers crawler calls record() each time it reads a company:
  - openings seen for the first time get first_seen;
  - openings seen again get last_seen (= verified live at that time) and their details refreshed;
  - openings that were open but are no longer listed get closed_at;
  - an unchanged page ("304 / same hash") re-verifies every open opening without re-reading it.
If the page can't be read, nothing changes: the openings keep their old last_seen, so the website can show
"not verified since <date>" instead of pretending they are live."""
import re

from .common import now_ist

SCHEMA = """
CREATE TABLE IF NOT EXISTS openings (
  id TEXT PRIMARY KEY,               -- same id as the jobs table uses for this posting
  company_key TEXT, company TEXT, title TEXT, location TEXT, url TEXT, department TEXT,
  description TEXT, work_mode TEXT, kind TEXT, posted_at TEXT,
  first_seen TEXT, last_seen TEXT, closed_at TEXT DEFAULT '', updated_at TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS openings_company ON openings(company_key, closed_at);
CREATE INDEX IF NOT EXISTS openings_seen ON openings(first_seen);
"""


def setup(con):
    con.executescript(SCHEMA)


def _mode(j):
    loc = f"{j.get('location') or ''} {j.get('work_mode') or ''}".lower()
    if re.search(r"remote|work from home|anywhere", loc):
        return "remote"
    return "hybrid" if "hybrid" in loc else "onsite"


def record(con, company_key, company, jobs, unchanged=False):
    """Store one company's current openings. Returns (new, closed)."""
    setup(con)
    now = now_ist().isoformat()
    if unchanged:
        con.execute("UPDATE openings SET last_seen=? WHERE company_key=? AND closed_at=''", (now, company_key))
        return 0, 0
    from .filtering import job_kind
    seen, new = set(), 0
    old = {r["id"]: r for r in con.execute("SELECT id, title, location, description, closed_at FROM openings WHERE company_key=?",
                                           (company_key,))}
    for j in jobs or []:
        jid = j.get("id")
        if not jid or jid in seen:
            continue
        seen.add(jid)
        desc = (j.get("description") or "")[:6000]
        row = (j.get("company") or company, j.get("title") or "", j.get("location") or "", j.get("url") or "",
               j.get("department") or "", desc, _mode(j), job_kind(j.get("title") or "", desc), j.get("posted_at") or "")
        o = old.get(jid)
        if o is None:
            # the same opening already stored under another company record (one board listed twice): it keeps
            # its first source; this sighting only confirms it is still open
            cur = con.execute("""INSERT INTO openings (id, company_key, company, title, location, url, department, description,
                           work_mode, kind, posted_at, first_seen, last_seen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                           ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen, closed_at=''""",
                              (jid, company_key, *row, now, now))
            new += 1 if cur.rowcount and not con.execute("SELECT 1 FROM openings WHERE id=? AND company_key!=?",
                                                         (jid, company_key)).fetchone() else 0
        else:
            changed = (o["title"], o["location"]) != (row[1], row[2]) or (desc and desc != (o["description"] or ""))
            con.execute("""UPDATE openings SET company=?, title=?, location=?, url=?, department=?,
                           description=CASE WHEN ?='' THEN description ELSE ? END, work_mode=?, kind=?,
                           posted_at=CASE WHEN ?='' THEN posted_at ELSE ? END, last_seen=?, closed_at='',
                           updated_at=CASE WHEN ? THEN ? ELSE updated_at END WHERE id=?""",
                        (row[0], row[1], row[2], row[3], row[4], desc, desc, row[6], row[7], row[8], row[8], now,
                         1 if changed and o["closed_at"] == "" else 0, now, jid))
    gone = [i for i, o in old.items() if o["closed_at"] == "" and i not in seen]
    for i in gone:
        con.execute("UPDATE openings SET closed_at=? WHERE id=?", (now, i))
    return new, len(gone)


def for_company(con, company_key, include_closed=False):
    setup(con)
    q = "SELECT * FROM openings WHERE company_key=?" + ("" if include_closed else " AND closed_at=''")
    return [dict(r) for r in con.execute(q + " ORDER BY first_seen DESC", (company_key,))]
