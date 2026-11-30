"""Daily outputs: WhatsApp message (CallMeBot), DIGEST.md (renders on GitHub), log.csv,
and the skill-gap radar (what employers keep asking for that you don't show yet)."""
import csv
import json
from collections import Counter
from urllib.parse import quote

import requests

from .common import CONFIG, DATA, ROOT, env, log, now_ist, today_str
from .filtering import posted_label, region


def sender(acc_id):
    """Sending email address for an account id (shown in reports instead of the id)."""
    return next((a["email"] for a in CONFIG["accounts"] if a["id"] == acc_id), acc_id or "?")


def whatsapp(text):
    phone, key = env("CALLMEBOT_PHONE"), env("CALLMEBOT_APIKEY")
    if not (phone and key):
        log.info("CallMeBot secrets missing, WhatsApp skipped")
        return False
    chunks, cur = [], ""
    for line in text.split("\n"):  # keep messages under ~1500 chars
        if len(cur) + len(line) > 1400:
            chunks.append(cur)
            cur = ""
        cur += line + "\n"
    chunks.append(cur)
    ok = True
    for c in chunks:
        try:
            r = requests.get(f"https://api.callmebot.com/whatsapp.php?phone={quote(phone)}&text={quote(c)}&apikey={quote(key)}",
                             timeout=30)
            ok &= r.status_code == 200
        except requests.RequestException as e:
            log.warning("WhatsApp send failed: %s", e)
            ok = False
    return ok


def telegram(text):
    """Send the report through a Telegram bot (plain text, chunks under 4000 chars). The token is never logged."""
    token, chat = env("TELEGRAM_BOT_TOKEN"), env("TELEGRAM_CHAT_ID")
    if not (token and chat):
        log.info("Telegram secrets missing, Telegram skipped")
        return False
    chunks, cur = [], ""
    for line in text.split("\n"):
        while len(line) > 3900:  # a single very long line
            chunks.append(line[:3900])
            line = line[3900:]
        if len(cur) + len(line) + 1 > 3900:
            chunks.append(cur)
            cur = ""
        cur += line + "\n"
    if cur.strip():
        chunks.append(cur)
    sent = 0
    for c in chunks:
        try:
            r = requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                              json={"chat_id": chat, "text": c, "disable_web_page_preview": True}, timeout=30)
            if r.status_code == 200 and r.json().get("ok"):
                sent += 1
            else:
                desc = ""
                try:
                    desc = r.json().get("description", "")
                except ValueError:
                    desc = r.text[:200]
                log.warning("Telegram send failed: %s %s", r.status_code, str(desc).replace(token, "***"))
        except requests.RequestException as e:
            log.warning("Telegram send failed: %s", str(e).replace(token, "***"))
    if sent:
        log.info("Telegram report sent (%d of %d messages)", sent, len(chunks))
    return sent == len(chunks)


def skill_radar(con, top=10):
    c = Counter()
    for r in con.execute("SELECT gaps FROM jobs WHERE gaps IS NOT NULL AND gaps != '' "
                         "AND status IN ('ready','manual','sent','replied')"):
        for g in json.loads(r["gaps"]):
            c[g.strip().lower()] += 1
    return c.most_common(top)


def build_update(con, since, min_score=70):
    """Short update with ONLY what is new since `since` (ISO time), in this order:
    REPLIES, APPLIED (emailed), APPLY MANUALLY (no email found). Returns '' when all three are empty."""
    replies = con.execute("""SELECT r.*, j.company, j.title FROM replies r LEFT JOIN jobs j ON j.id=r.job_id
                             WHERE r.received_at>? ORDER BY r.received_at""", (since,)).fetchall()
    applied = con.execute("""SELECT e.account, j.company, j.title, j.location, j.pay FROM emails e
                             JOIN jobs j ON j.id=e.job_id
                             WHERE e.sent_at>? AND e.kind='initial' AND COALESCE(e.preview,0)=0
                             AND COALESCE(j.track,'')!='cold' ORDER BY e.sent_at""", (since,)).fetchall()
    manual = con.execute("""SELECT * FROM jobs WHERE status='manual' AND COALESCE(track,'')!='cold'
                            AND COALESCE(packed_at,'')>? ORDER BY score DESC""", (since,)).fetchall()
    if not (replies or applied or manual):
        return ""
    L = [f"HUNTER update - {now_ist():%d %b %H:%M}"]
    if replies:
        L.append("\nREPLIES")
        L += [f"- {r['company'] or r['from_addr']} ({r['title'] or ''}): {r['kind']} - {r['summary']}" for r in replies]
    if applied:
        L.append("\nAPPLIED (emailed)")
        L += [f"- {e['company']} | {e['title']} | {e['location'] or '?'} | {e['pay'] or '?'} | via {sender(e['account'])}"
              for e in applied]
    if manual:
        L.append("\nAPPLY MANUALLY (no email found)")
        L += [f"- {j['score']} | {j['company']} | {j['title']} | {j['pay'] or '?'} | {j['url']}" for j in manual]
    return "\n".join(L)


def build_text(con, mode, runs=None):
    day = today_str()
    nocold = "COALESCE(track,'')!='cold'"  # the cold-email track is retired: never listed
    sent = con.execute("""SELECT j.*, e.account AS acc FROM emails e JOIN jobs j ON j.id=e.job_id
                          WHERE e.day=? AND e.kind='initial' AND COALESCE(e.preview,0)=0
                          AND COALESCE(j.track,'')!='cold'""", (day,)).fetchall()
    replies = con.execute("SELECT r.*, j.company, j.title FROM replies r LEFT JOIN jobs j ON j.id=r.job_id "
                          "WHERE substr(r.received_at,1,10)=?", (day,)).fetchall()
    ready = con.execute(f"SELECT * FROM jobs WHERE status='ready' AND {nocold} ORDER BY score DESC LIMIT 15").fetchall()
    manual = con.execute(f"SELECT * FROM jobs WHERE status='manual' AND {nocold} ORDER BY score DESC LIMIT 10").fetchall()
    found = con.execute(f"SELECT COUNT(*) n FROM jobs WHERE substr(found_at,1,10)=? AND {nocold}", (day,)).fetchone()["n"]
    matched = con.execute(f"SELECT COUNT(*) n FROM jobs WHERE substr(found_at,1,10)=? AND score>=70 AND {nocold}",
                          (day,)).fetchone()["n"]

    L = [f"*HUNTER - {now_ist():%d %b %Y}* (mode: {mode})",
         f"Found today: {found} | strong matches: {matched}"]
    if runs is not None:
        L.append(f"Runs today: {runs}")
    if replies:
        L.append("\n*REPLIES*")
        for r in replies:
            L.append(f"- {r['company'] or r['from_addr']} ({r['title'] or ''}): {r['kind']} - {r['summary']}")
    if sent:
        L.append("\n*SENT TODAY*")  # real applications only; preview emails are never listed here
        for j in sent:
            L.append(f"- {j['company']} | {j['title']} | {j['location'] or '?'} | pay: {j['pay']} | rounds: {j['rounds']} "
                     f"| via {sender(j['acc'])}")
    if ready and mode == "dry_run":
        L.append("\n*READY (would be emailed in live mode)*")
        for j in ready:
            L.append(f"- [{j['score']}] {j['company']} | {j['title']} | {j['location'] or '?'} | pay: {j['pay']} | to: {j['contact_email']}")
    if manual:
        L.append("\n*APPLY YOURSELF (no email found, cover note ready in DIGEST)*")
        for j in manual:
            L.append(f"- [{j['score']}] {j['company']} | {j['title']} | {j['url']}")
    radar = skill_radar(con, 5)
    if radar:
        L.append("\n*Skills employers ask for that you don't show:* " + ", ".join(f"{k} ({v})" for k, v in radar))
    return "\n".join(L)


def digest(con, mode):
    rows = con.execute("""SELECT * FROM jobs WHERE status IN ('ready','manual','sent','replied') AND COALESCE(track,'')!='cold'
                          ORDER BY CASE status WHEN 'replied' THEN 0 WHEN 'ready' THEN 1 WHEN 'manual' THEN 2 ELSE 3 END,
                          score DESC LIMIT 150""").fetchall()
    L = [f"# Hunter digest - {now_ist():%d %b %Y %H:%M} IST", "",
         f"Mode: **{mode}**. Packs (email, cover note, interview prep) are in `packs/`; resume PDFs are in the run's artifacts.", "",
         "| Score | Posted | Status | Company | Role | Location | Pay | Rounds | Contact | Link |",
         "|---|---|---|---|---|---|---|---|---|---|"]
    for j in rows:
        cell = lambda v: (v or "").replace("|", "/").replace("\n", " ")[:60]
        pack = f" [pack]({j['pack_dir']}/README.md)" if j["pack_dir"] else ""
        L.append(f"| {j['score']} | {posted_label(j['posted_at'])} | {j['status']} | {cell(j['company'])} | {cell(j['title'])}{pack} | {cell(j['location'])} "
                 f"| {cell(j['pay'])} | {cell(j['rounds'])} | {cell(j['contact_email'])} | [open]({j['url']}) |")
    radar = skill_radar(con, 15)
    if radar:
        L += ["", "## Skill-gap radar", "What matched jobs keep asking for that your profile doesn't show. Learn the top ones.", ""]
        L += [f"- **{k}** - {v} jobs" for k, v in radar]
    src = con.execute("""SELECT source, COUNT(*) n, SUM(score>=70 AND status NOT IN ('rejected','expired')) good
                         FROM jobs WHERE COALESCE(track,'')!='cold' GROUP BY source ORDER BY good DESC""").fetchall()
    L += ["", "## Sources", "", "| Source | Jobs seen | Strong matches |", "|---|---|---|"]
    L += [f"| {s['source']} | {s['n']} | {s['good'] or 0} |" for s in src]
    (ROOT / "DIGEST.md").write_text("\n".join(L), encoding="utf-8")


def export_csv(con):
    cols = ["found_at", "status", "score", "company", "title", "location", "region", "pay", "rounds",
            "contact_email", "account", "source", "url"]
    with open(DATA / "log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for r in con.execute(f"SELECT {','.join(cols)} FROM jobs WHERE status!='rejected' AND COALESCE(track,'')!='cold' "
                             "ORDER BY found_at DESC"):
            w.writerow([r[c] for c in cols])
