"""Sending (SMTP) and reply checking (IMAP) with Gmail app passwords.
SAFETY: nothing is ever sent unless config mode is 'preview' or 'live'.
'live' additionally needs the secret HUNTER_ALLOW_SEND=yes."""
import email
import imaplib
import re
import smtplib
from email.header import decode_header, make_header
from email.message import EmailMessage
from email.utils import make_msgid, parseaddr

from .common import CONFIG, env, log, now_ist, MASTER


class SendingLocked(Exception):
    pass


def sending_mode():
    mode = CONFIG.get("mode", "dry_run")
    if mode == "live" and env("HUNTER_ALLOW_SEND") != "yes":
        log.warning("mode=live but HUNTER_ALLOW_SEND is not 'yes' -> forcing dry_run")
        return "dry_run"
    return mode if mode in ("dry_run", "preview", "live") else "dry_run"


def account(acc_id):
    return next(a for a in CONFIG["accounts"] if a["id"] == acc_id)


def password(acc):
    pw = env(acc["env_password"])
    return pw.replace(" ", "") if pw else None


def send(acc, to_addr, subject, body, attachment=None, reply_to_msgid=None):
    mode = sending_mode()
    if mode == "dry_run":
        raise SendingLocked("dry_run: sending disabled")
    real_to = to_addr
    if mode == "preview":
        to_addr = (env("REVIEW_TO") or "").strip().strip("\"'<>").strip()
        if not to_addr:
            raise SendingLocked("preview mode needs REVIEW_TO secret")
        if not re.fullmatch(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", to_addr):
            raise SendingLocked("REVIEW_TO is not a valid email")
        subject = f"[PREVIEW] {subject}"
        body = f"Real recipient: {real_to}\n\n{body}"
    pw = password(acc)
    if not pw:
        raise SendingLocked(f"no app password for {acc['id']}")
    msg = EmailMessage()
    msg["From"] = f"{MASTER['name']} <{acc['email']}>"
    msg["To"] = to_addr
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid(domain=acc["email"].split("@")[1])
    if reply_to_msgid:
        msg["In-Reply-To"] = reply_to_msgid
        msg["References"] = reply_to_msgid
    msg.set_content(body)
    if attachment:
        with open(attachment, "rb") as fh:
            msg.add_attachment(fh.read(), maintype="application", subtype="pdf",
                               filename=f"{MASTER['name'].replace(' ', '_')}_Resume.pdf")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=60) as s:
        s.login(acc["email"], pw)
        s.send_message(msg)
    return msg["Message-ID"]


def fetch_replies(acc, known_addrs, days=4):
    """Yield (from_addr, subject, snippet, date, key) for mails from people we emailed, plus bounces."""
    pw = password(acc)
    if not pw:
        return []
    out = []
    m = imaplib.IMAP4_SSL("imap.gmail.com")
    try:
        m.login(acc["email"], pw)
        m.select("INBOX")
        since = (now_ist().date().fromordinal(now_ist().date().toordinal() - days)).strftime("%d-%b-%Y")
        _, ids = m.search(None, f'(SINCE "{since}")')
        for num in ids[0].split()[-200:]:
            _, data = m.fetch(num, "(BODY.PEEK[])")
            msg = email.message_from_bytes(data[0][1])
            frm = parseaddr(msg.get("From", ""))[1].lower()
            subj = str(make_header(decode_header(msg.get("Subject", ""))))
            bounce = "mailer-daemon" in frm or "postmaster" in frm
            if frm not in known_addrs and not bounce:
                continue
            body = ""
            for part in msg.walk():
                if part.get_content_type() == "text/plain" and not part.get_filename():
                    body = part.get_payload(decode=True).decode(part.get_content_charset() or "utf-8", "ignore")
                    break
            out.append({"from": frm, "subject": subj, "snippet": body[:3000], "date": msg.get("Date", ""),
                        "key": msg.get("Message-ID") or f"{frm}|{subj}|{msg.get('Date')}", "bounce": bounce})
    finally:
        try:
            m.logout()
        except Exception:
            pass
    return out
