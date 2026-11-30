"""Gemini wrapper (REST, no SDK). HUNTER_FAKE=1 swaps in a deterministic fake for tests."""
import json
import re
import time

import requests

from .common import CONFIG, env, fake_mode, log

_last = 0.0
_calls = 0
_model = None  # Gemini model chosen for this run (config "auto", or after a 404)
_SKIP = ("lite", "image", "tts", "audio", "live", "embedding")


class LLMBudgetExceeded(Exception):
    pass


def _safe(text, key):
    """Never let the API key reach a log line."""
    text = str(text)
    return text.replace(key, "***") if key else text


def _version(name):
    m = re.search(r"gemini-(\d+(?:\.\d+)*)", name)
    return tuple(int(x) for x in m.group(1).split(".")) if m else ()


def _pick_model(key):
    """Newest stable Gemini 'flash' model this key can call. Cached for the run."""
    global _model
    r = requests.get("https://generativelanguage.googleapis.com/v1beta/models",
                     params={"key": key, "pageSize": 1000}, timeout=30)
    if r.status_code != 200:
        log.warning("Gemini model list %s: %s", r.status_code, _safe(r.text[:300], key))
        raise RuntimeError(f"Gemini model list failed ({r.status_code})")
    names = []
    for m in r.json().get("models", []):
        name = m.get("name", "").removeprefix("models/")
        low = name.lower()
        if ("generateContent" in (m.get("supportedGenerationMethods") or []) and "flash" in low
                and not any(s in low for s in _SKIP)):
            names.append(name)
    if not names:
        raise RuntimeError("no usable Gemini flash model for this key")
    # stable (no preview/exp) first, then the highest version number
    names.sort(key=lambda n: ("preview" not in n.lower() and "exp" not in n.lower(), _version(n)), reverse=True)
    _model = names[0]
    log.info("Gemini model: %s", _model)
    return _model


def _fake(prompt):
    # Minimal believable answers so the pipeline can be tested offline.
    if "TASK: SCORE" in prompt:
        title = re.search(r"TITLE: (.*)", prompt).group(1).lower()
        s = 88 if ("data" in title or "machine" in title or "gis" in title) else 40
        return {"score": s, "reason": "fake score", "pay": "not listed", "rounds": "not listed",
                "contact_email": "", "domain": "example.com", "level_ok": True}
    if "TASK: PACK" in prompt:
        comp = re.search(r"COMPANY: (.*)", prompt).group(1)
        role = re.search(r"ROLE: (.*)", prompt).group(1)
        return {"bullet_order": ["geo3", "geo2", "geo1", "geo4", "tk1", "zoho1"], "rewrites": {},
                "skill_rows": ["cv", "geo", "ml", "data", "backend"],
                "angle": "Built and deployed a full CV + GIS pipeline end to end.",
                "email_subject": f"{role} application - Pragadeeswaran (Data Science, TCE)",
                "email_body": (f"Hi Hiring Team,\n\nI'm applying for the {role} role at {comp}. You need someone who can take a "
                               "vision model from data to a working product. In GEO-CASCADIA I built a Street View system that "
                               "geolocates city assets with a 2.52 m median error on 240 buildings: "
                               "https://github.com/coderpragadeeswaran/geo-cascadia\n\nMy resume is attached. Could we do a "
                               "short call this week?\n\nPragadeeswaran\nIf this isn't the right inbox, just tell me and I won't follow up."),
                "cover_note": "I built GEO-CASCADIA, a Street View pipeline (YOLOv8s, PaddleOCR, PostGIS) deployed on AWS.",
                "interview_prep": [{"q": "How did you measure positioning error?", "a": "Against OSM footprints on 240 buildings; 2.52 m median."}],
                "gaps": ["Docker", "Spark"]}
    if "TASK: FOLLOWUP" in prompt:
        return {"body": "Hi,\n\nJust following up on my note from last week. Happy to share more if it helps.\n\nThanks,\nPragadeeswaran"}
    if "TASK: REPLY" in prompt:
        return {"kind": "positive", "summary": "fake reply summary", "rounds": "not mentioned"}
    if "TASK: ALERT" in prompt:
        return {"jobs": []}
    return {}


def ask_json(prompt, temperature=0.3):
    """Send a prompt, get parsed JSON back. Retries on rate limits and bad JSON."""
    global _last, _calls
    if fake_mode():
        return _fake(prompt)
    cfg = CONFIG["llm"]
    if _calls >= cfg["max_calls_per_run"]:
        raise LLMBudgetExceeded()
    key = env("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY secret is missing")
    model = _model or cfg["model"]
    if model == "auto":
        model = _pick_model(key)
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"}}
    retried_404 = False
    for attempt in range(5):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        wait = cfg["min_seconds_between_calls"] - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.time()
        _calls += 1
        try:
            r = requests.post(url, params={"key": key}, json=body, timeout=90)
        except requests.RequestException as e:
            log.warning("LLM network error: %s", _safe(e, key))
            time.sleep(10 * (attempt + 1))
            continue
        if r.status_code == 404 and not retried_404:
            log.warning("LLM 404 for model %s: %s", model, _safe(r.text[:300], key))
            retried_404 = True
            model = _pick_model(key)
            continue
        if r.status_code in (429, 500, 502, 503):
            log.warning("LLM %s, backing off: %s", r.status_code, _safe(r.text[:300], key))
            time.sleep(20 * (attempt + 1))
            continue
        if r.status_code != 200:
            log.warning("LLM %s: %s", r.status_code, _safe(r.text[:300], key))
            raise RuntimeError(f"LLM HTTP {r.status_code}")
        try:
            text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)
        except (KeyError, IndexError, json.JSONDecodeError) as e:
            log.warning("LLM bad output (%s), retrying", e)
            continue
    raise RuntimeError("LLM failed after retries")
