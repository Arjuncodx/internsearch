import hashlib
import html
import logging
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "out"
IST = timezone(timedelta(hours=5, minutes=30))


def _load_dotenv(path):
    """Local runs: read KEY=value lines from .env into the environment (real env vars win)."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        v = v.split(" #", 1)[0].strip().strip('"').strip("'")  # drop inline comments
        if v:
            os.environ.setdefault(k.strip(), v)


_load_dotenv(ROOT / ".env")

logging.basicConfig(level=os.environ.get("HUNTER_LOG", "INFO"),
                    format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("hunter")


def load_yaml(name):
    with open(ROOT / name, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


CONFIG = load_yaml("config.yaml")
COMPANIES = load_yaml("companies.yaml")
MASTER = load_yaml("profile/master.yaml")


def now_ist():
    fake = os.environ.get("HUNTER_NOW")  # for tests: "2026-12-01T10:00"
    if fake:
        return datetime.fromisoformat(fake).replace(tzinfo=IST)
    return datetime.now(IST)


def today_str():
    return now_ist().strftime("%Y-%m-%d")


def job_id(url, company="", title=""):
    key = (url or f"{company}|{title}").strip().lower()
    return hashlib.sha1(key.encode()).hexdigest()[:16]


_TAG = re.compile(r"<[^>]+>")


def strip_html(text):
    if not text:
        return ""
    text = html.unescape(html.unescape(text))
    text = re.sub(r"<(br|/p|/li|/h\d)[^>]*>", "\n", text, flags=re.I)
    text = _TAG.sub(" ", text)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    return re.sub(r"\n\s*\n+", "\n", text).strip()


def env(name, default=None):
    v = os.environ.get(name)
    return v if v not in (None, "") else default


def fake_mode():
    return env("HUNTER_FAKE") == "1"


def parse_date(value):
    """Any API date (ISO string, epoch seconds/ms, RFC 2822 email date) -> aware datetime, or None."""
    if value in (None, "", 0):
        return None
    try:
        if isinstance(value, (int, float)) or (isinstance(value, str) and re.fullmatch(r"\d{9,13}(\.\d+)?", value.strip())):
            ts = float(value)
            return datetime.fromtimestamp(ts / 1000 if ts > 1e12 else ts, timezone.utc)
        s = str(value).strip()
        try:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            from email.utils import parsedate_to_datetime
            dt = parsedate_to_datetime(s)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except (ValueError, TypeError, OverflowError, OSError):
        return None


def to_iso(value):
    dt = parse_date(value)
    return dt.isoformat() if dt else ""


def age_days(posted_at):
    """Days since posting, or None if the date is unknown."""
    dt = parse_date(posted_at)
    return None if dt is None else max(0.0, (now_ist() - dt).total_seconds() / 86400)
