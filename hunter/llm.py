"""Gemini wrapper (REST, no SDK). HUNTER_FAKE=1 swaps in a deterministic fake for tests.

Models come from ListModels (Gemini "flash" family). Each call tries up to 3 models: on 503/429/404/timeout the
model is marked bad for this run and the next one is tried at once, so one overloaded model can't stall a run."""
import json
import re
import time

import requests

from .common import CONFIG, env, fake_mode, log, today_str
from .db import connect, meta_get, meta_set

_last = 0.0
_calls = 0
_KEYS = {"free": "GEMINI_API_KEY", "paid": "GEMINI_API_KEY_PAID"}  # free first; paid only after free is used up
PAID_DAILY_CAP = 80       # paid-key calls per day (meta counter paid_calls_<date>)
_key_name = "free"        # key in use for the rest of the run
_db = None                # pipeline's DB connection (for the paid-call counter)
_models = {}              # key name -> ListModels result, cached for the run
_bad = {"free": set(), "paid": set()}  # per key: models that failed (503/429/402/404/timeout) during this run
_announced = set()        # (model, kind) and key names already logged
_fails_in_row = 0         # consecutive calls that failed on every model tried
_TIMEOUT = 45
_EXCLUDE = ("image", "tts", "audio", "live", "embedding", "omni")  # gemini-omni-*: no free quota
_MODELS_PER_CALL = 3


class LLMBudgetExceeded(Exception):
    pass


class LLMBusy(RuntimeError):
    """Every model tried was overloaded (5xx) or timed out: worth retrying on a later run."""


class _KeyExhausted(Exception):
    """Every model tried with the current key returned 429 quota/exceeded or 402."""


class _QualityUnavailable(Exception):
    """Every quality model tried failed with a mix of 503/5xx, timeout, 404 and quota-429: fall back to flash-lite."""


def use_db(con):
    """Share the pipeline's DB connection, so the paid-call counter doesn't open a second writer."""
    global _db
    _db = con


def _meta_con():
    global _db
    if _db is None:
        _db = connect()
    return _db


def _paid_used():
    return int(meta_get(_meta_con(), f"paid_calls_{today_str()}") or 0)


def _count_paid_call():
    meta_set(_meta_con(), f"paid_calls_{today_str()}", _paid_used() + 1)


def _safe(text, key):
    """Never let the API key reach a log line."""
    text = str(text)
    return text.replace(key, "***") if key else text


def _version(name):
    m = re.search(r"gemini-(\d+(?:\.\d+)*)", name)
    return tuple(int(x) for x in m.group(1).split(".")) if m else ()


def _list_models(key):
    """All Gemini flash models this key can call with generateContent (cached per key for the run)."""
    if _key_name in _models:
        return _models[_key_name]
    r = requests.get("https://generativelanguage.googleapis.com/v1beta/models",
                     params={"key": key, "pageSize": 1000}, timeout=30)
    if r.status_code != 200:
        log.warning("Gemini model list %s: %s", r.status_code, _safe(r.text[:300], key))
        if r.status_code == 402 or (r.status_code == 429 and re.search(r"quota|exceeded", r.text, re.I)):
            raise _KeyExhausted()
        raise RuntimeError(f"Gemini model list failed ({r.status_code})")
    names = []
    for m in r.json().get("models", []):
        name = m.get("name", "").removeprefix("models/")
        low = name.lower()
        if ("generateContent" in (m.get("supportedGenerationMethods") or []) and "flash" in low
                and not any(x in low for x in _EXCLUDE)):
            names.append(name)
    if not names:
        raise RuntimeError("no usable Gemini flash model for this key")
    _models[_key_name] = names
    return names


def _candidates(key, kind):
    """fast: flash-lite first, then other flash. quality: non-lite flash first, lite last. lite: flash-lite only
    (pack fallback when the quality models are busy). Within each group: stable before preview/exp, then the
    highest version number."""
    def order(n):
        low = n.lower()
        lite = "lite" in low
        group = (0 if lite else 1) if kind in ("fast", "lite") else (1 if lite else 0)
        unstable = "preview" in low or "exp" in low
        ver = _version(n)
        return (group, unstable, 0 if ver else 1, tuple(-v for v in ver))
    names = sorted(_list_models(key), key=order)
    if kind == "lite":
        return [n for n in names if "lite" in n.lower() and n not in _bad[_key_name]]
    fixed = CONFIG["llm"].get("model", "auto")
    if fixed and fixed != "auto":
        names = [fixed] + [n for n in names if n != fixed]
    return [n for n in names if n not in _bad[_key_name]]


def _fake(prompt):
    # Minimal believable answers so the pipeline can be tested offline.
    if "TASK: SCORE" in prompt:
        title = re.search(r"TITLE: (.*)", prompt).group(1).lower()
        s = 88 if any(w in title for w in ("data", "machine", " ai", "ai ", "llm", "genai", "python", "ml")) else 40
        return {"score": s, "reason": "fake score", "pay": "not listed", "rounds": "not listed",
                "contact_email": "", "domain": "example.com", "level_ok": True, "company_type": "startup",
                "work_mode": "onsite", "summary": "Fake summary: build and ship AI features.", "applicants": None}
    if "TASK: PACK" in prompt:
        comp = re.search(r"COMPANY: (.*)", prompt).group(1)
        role = re.search(r"ROLE: (.*)", prompt).group(1)
        return {"bullet_order": ["geo3", "geo2", "geo1", "geo4", "tk1", "zoho1"], "rewrites": {},
                "skill_rows": ["cv", "geo", "ml", "data", "backend"],
                "angle": "Built and deployed a full CV + GIS pipeline end to end.",
                "email_subject": f"{role} application - Arjun (Data Science, TCE)",
                "email_body": (f"Hi Hiring Team,\n\nI'm applying for the {role} role at {comp}. You need someone who can take a "
                               "vision model from data to a working product. In GEO-CASCADIA I built a Street View system that "
                               "geolocates city assets with a 2.52 m median error on 240 buildings: "
                               "https://github.com/coderpragadeeswaran/geo-cascadia\n\nMy resume is attached. Could we do a "
                               "short call this week?\n\nArjun\nIf this isn't the right inbox, just tell me and I won't follow up."),
                "cover_note": "I built GEO-CASCADIA, a Street View pipeline (YOLOv8s, PaddleOCR, PostGIS) deployed on AWS.",
                "interview_prep": [{"q": "How did you measure positioning error?", "a": "Against OSM footprints on 240 buildings; 2.52 m median."}],
                "gaps": ["Docker", "Spark"]}
    if "TASK: FOLLOWUP" in prompt:
        return {"body": "Hi,\n\nJust following up on my note from last week. Happy to share more if it helps.\n\nThanks,\nArjun"}
    if "TASK: REPLY" in prompt:
        return {"kind": "positive", "summary": "fake reply summary", "rounds": "not mentioned"}
    if "TASK: ALERT" in prompt:
        return {"jobs": []}
    return {}


def ask_json(prompt, temperature=0.3, kind="fast"):
    """Send a prompt, get parsed JSON back. kind="fast" (scoring, alerts) or "quality" (packs).
    Uses GEMINI_API_KEY (free) first. When every model tried with it returns 429 quota/exceeded or 402, the rest
    of the run uses GEMINI_API_KEY_PAID (if set), capped at PAID_DAILY_CAP calls per day.
    Falls through to the next model on 503/429/402/404/timeout; raises LLMBudgetExceeded when the quota is gone
    on every model tried (and no paid key is left), the paid cap is hit, or after 4 failed calls in a row."""
    global _key_name
    if fake_mode():
        return _fake(prompt)
    if _key_name == "free" and not env(_KEYS["free"]) and env(_KEYS["paid"]):
        _key_name = "paid"
    while True:
        if _key_name not in _announced:
            _announced.add(_key_name)
            log.info("key: %s", _key_name)
        try:
            try:
                return _ask(prompt, temperature, kind)
            except _QualityUnavailable:
                log.info("pack model: lite fallback")
                return _ask(prompt, temperature, "lite")
        except _KeyExhausted:
            if _key_name == "free" and env(_KEYS["paid"]):
                log.info("free key quota used up on every model tried, switching to the paid key")
                _key_name = "paid"
                continue
            log.info("Gemini daily quota reached; continuing next run")
            raise LLMBudgetExceeded(f"Gemini quota exceeded on every model tried ({_key_name} key)")


def _ask(prompt, temperature, kind):
    global _last, _calls, _fails_in_row
    cfg = CONFIG["llm"]
    if _calls >= cfg["max_calls_per_run"]:
        raise LLMBudgetExceeded()
    key = env(_KEYS[_key_name])
    if not key:
        raise RuntimeError(f"{_KEYS[_key_name]} secret is missing")
    models = _candidates(key, kind)[:_MODELS_PER_CALL]
    if not models:
        raise LLMBudgetExceeded("no Gemini model left for this run")
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"}}
    tried = quota = busy = missing = 0
    for model in models:
        if (model, kind) not in _announced:
            _announced.add((model, kind))
            log.info("Gemini model: %s (%s)", model, kind)
        tried += 1
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        for attempt in range(2):  # a second try on the same model only for unparseable output
            wait = cfg["min_seconds_between_calls"] - (time.time() - _last)
            if wait > 0:
                time.sleep(wait)
            if _key_name == "paid":
                if _paid_used() >= PAID_DAILY_CAP:
                    log.info("paid key: daily cap of %d calls reached; continuing tomorrow", PAID_DAILY_CAP)
                    raise LLMBudgetExceeded(f"paid key daily cap ({PAID_DAILY_CAP}) reached")
                _count_paid_call()
            _last = time.time()
            _calls += 1
            try:
                r = requests.post(url, params={"key": key}, json=body, timeout=_TIMEOUT)
            except requests.RequestException as e:
                log.warning("LLM %s network error: %s", model, _safe(e, key))
                _bad[_key_name].add(model)
                busy += 1
                time.sleep(3)
                break
            if r.status_code != 200:
                log.warning("LLM %s %s: %s", model, r.status_code, _safe(r.text[:300], key))
                if r.status_code in (402, 404, 429, 500, 502, 503, 504):
                    _bad[_key_name].add(model)
                    if r.status_code == 402 or (r.status_code == 429 and re.search(r"quota|exceeded", r.text, re.I)):
                        quota += 1
                    if r.status_code in (500, 502, 503, 504):
                        busy += 1
                    if r.status_code == 404:
                        missing += 1
                    time.sleep(0 if r.status_code in (402, 404) else 3)
                    break
                _fails_in_row += 1
                raise RuntimeError(f"LLM HTTP {r.status_code}")
            try:
                text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                res = json.loads(text)
                if isinstance(res, list) and res and isinstance(res[0], dict):
                    res = res[0]  # some models wrap the object in a list
            except (KeyError, IndexError, ValueError) as e:
                log.warning("LLM %s bad output (%s)", model, e)
                continue
            _fails_in_row = 0
            return res
    # every quality model failed with any mix of 503/timeout/404/quota-429 (all-quota on this key still switches keys)
    if kind == "quality" and tried and busy + missing + quota == tried and quota < tried:
        raise _QualityUnavailable()
    _fails_in_row += 1
    if tried and quota == tried:
        raise _KeyExhausted()
    if _fails_in_row >= 4:
        raise LLMBudgetExceeded("4 LLM calls in a row failed")
    if tried and busy == tried:
        raise LLMBusy(f"LLM busy on {', '.join(models)}")
    raise RuntimeError(f"LLM failed on {', '.join(models)}")
