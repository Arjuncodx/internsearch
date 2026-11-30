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
