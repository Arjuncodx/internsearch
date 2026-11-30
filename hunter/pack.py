"""Application pack per job, in ONE LLM call:
tailored resume plan + email + portal cover note + interview prep + skill gaps.
Every piece passes a 'no invention' guard against the master profile and the JD."""
import re

from .common import MASTER, log
from .llm import ask_json
from .scoring import profile_text

BANNED = ["hope this email finds you", "hope this finds you", "i am writing to", "passionate", "leverage",
          "delve", "thrilled", "excited to apply", "esteemed", "synergy", "dynamic team", "cutting-edge",
          "revolutionize", "game-changer", "testament", "in today's", "fast-paced world", "i am confident that",
          "kindly", "do the needful", "—",  # em dash
          "extensively", "strongly", "hands-on experience", "i am applying", "would welcome", "best regards",
          "reaching out", "inquire", "i focus on", "real-world", "current projects", "i would appreciate", "opportunities"]
CLOSING_ASKS = ["Happy to share more or do a short call.", "Would you be open to a quick chat?"]
OPT_OUT = "If you're not the right person for this, just let me know."
ALLOW = {"hi", "hello", "dear", "thanks", "thank", "regards", "best", "i", "i'm", "i've", "tce", "m.sc", "msc",
         "linkedin", "github", "resume", "cv", "pdf", "india", "tamil", "nadu", "madurai", "ps", "p.s"}
TOKEN = re.compile(r"\b[A-Za-z][A-Za-z0-9+#.\-/]*[A-Za-z0-9+#]\b")
NUM = re.compile(r"\d+(?:\.\d+)?")
YEARS = re.compile(r"\b\d+\+?\s*(?:years?|yrs?)\b", re.I)
TECH = ["kubernetes", "docker", "spark", "hadoop", "airflow", "kafka", "snowflake", "databricks", "tableau", "power bi",
        "powerbi", "looker", "tensorflow", "keras", "jax", "langchain", "llamaindex", "hugging face", "huggingface",
        "java", "scala", "golang", "rust", "c++", "c#", "javascript", "typescript", "node.js", "django", "flask",
        "azure", "gcp", "google cloud", "sagemaker", "bigquery", "redshift", "mlflow", "kubeflow", "terraform",
        "qgis", "arcgis", "esri", "gdal", "google earth engine", "r programming", "matlab", "sas", "spss", "dbt",
        "elasticsearch", "redis", "graphql", "flutter", "android", "ios", "excel vba", "selenium", "pyspark"]


def _master_blob():
    parts = [str(MASTER.get(k, "")) for k in ("name", "headline", "location", "github", "linkedin", "portfolio_link")]
    parts += [i for v in MASTER["skills"].values() for i in v["items"]] + [v["label"] for v in MASTER["skills"].values()]
    for p in MASTER["projects"]:
        parts += [p["title"], p["stack"], p.get("note", ""), p.get("link", "")] + [b["text"] for b in p["bullets"]]
    for e in MASTER["experience"]:
        parts += [e["company"], e["role"], e["location"]] + [b["text"] for b in e["bullets"]]
    parts += [e["school"] + " " + e["degree"] + " " + e["detail"] for e in MASTER["education"]]
    parts += MASTER.get("certifications", [])
    return " ".join(parts)


MASTER_BLOB = _master_blob()
MASTER_LOWER = MASTER_BLOB.lower()
MASTER_NUMS = set(NUM.findall(MASTER_BLOB))


def _invented(text, jd):
    """Return a list of problems: numbers or tech terms not found in master/JD."""
    jd_l = (jd or "").lower()
    probs = []
    allowed_nums = MASTER_NUMS | set(NUM.findall(jd or "")) | {"1", "2", "3", "5", "10", "15", "30"}
    for n in NUM.findall(text):
        if n not in allowed_nums:
            probs.append(f"number '{n}' not in profile")
    low = text.lower()
    for t in TECH:
        if re.search(r"(?<![a-z])" + re.escape(t) + r"(?![a-z])", low) and t not in MASTER_LOWER:
            probs.append(f"claims '{t}' which is not in profile")
    if YEARS.search(text) and not YEARS.search(MASTER_BLOB):
        probs.append("claims years of experience")
    for tok in TOKEN.findall(text):
        if not any(c.isupper() for c in tok[1:]) and not any(c.isdigit() for c in tok):
            continue  # only check tech-looking tokens (YOLOv8, PyTorch, AWS...)
        t = tok.lower()
        if t in ALLOW or t in MASTER_LOWER or t in jd_l:
            continue
        probs.append(f"term '{tok}' not in profile")
    return probs


def _style_problems(text, max_words):
    low = text.lower()
    probs = [f"banned phrase '{b}'" for b in BANNED if b in low]
    if len(text.split()) > max_words:
        probs.append(f"too long ({len(text.split())} words)")
    return probs


def _bullet_index():
    idx = {}
    for p in MASTER["projects"]:
        for b in p["bullets"]:
            idx[b["id"]] = b["text"]
    for e in MASTER["experience"]:
        for b in e["bullets"]:
            idx[b["id"]] = b["text"]
    return idx


# ---------------------------------------------------------------- fact lock
EXPERIENCE_IDS = {b["id"] for e in MASTER["experience"] for b in e["bullets"]}  # never rewritten
VOCAB = {t.lower() for t in TECH} | {i.lower() for v in MASTER["skills"].values() for i in v["items"]}


def _tech_terms(text):
    """Tech terms in a text: known tool/skill names plus tokens with inner capitals or digits (YOLOv8, RAG-based)."""
    low = (text or "").lower()
    terms = {t for t in VOCAB if re.search(r"(?<![a-z0-9])" + re.escape(t) + r"(?![a-z0-9])", low)}
    for tok in TOKEN.findall(text or ""):
        if any(c.isupper() for c in tok[1:]) or any(c.isdigit() for c in tok):
            terms.add(tok.lower())
    return terms


def _rewrite_ok(new, orig):
    """A project-bullet rewrite may only use tech terms already in that same original bullet."""
    o = orig.lower()
    return all(t in o for t in _tech_terms(new))


def _experience_problems(text):
    """Sentences about past jobs may only use tech terms from the bullets of the job(s) they name (plus name/role/place).
    A sentence naming several past jobs may use terms from any of them."""
    probs = []
    for sent in re.split(r"(?<=[.!?])\s+|\n+", text or ""):
        low = sent.lower()
        named = [e for e in MASTER["experience"] if e["company"].split()[0].lower() in low]
        if not named:
            continue
        allowed = " ".join(part for e in named
                           for part in [e["company"], e["role"], e["location"]] + [b["text"] for b in e["bullets"]]).lower()
        who = " / ".join(e["company"].split()[0] for e in named)
        for t in sorted(_tech_terms(sent)):
            if t not in allowed:
                probs.append(f"sentence about {who} uses '{t}', which is not in that job's bullet")
    return probs


def build(job, kind="posting", feedback=""):
    bullets = _bullet_index()
    bl = "\n".join(f"{k}: {v}" for k, v in bullets.items())
    rows = ", ".join(f"{k}={v['label']}" for k, v in MASTER["skills"].items())
    ask = ("this posted role" if kind == "posting"
           else "an internship or entry-level role (the company has no public posting; this is a cold enquiry)")
    prompt = f"""TASK: PACK
You prepare a job application for a real student. NEVER invent facts, numbers, tools, companies or results.
Only use what is in CANDIDATE and BULLETS. If the job needs something the candidate lacks, do NOT claim it; list it in "gaps".

CANDIDATE:
{profile_text()}

BULLETS (id: text):
{bl}

SKILL ROW IDS: {rows}

JOB ({ask})
COMPANY: {job['company']}
ROLE: {job['title']}
LOCATION: {job['location']}
DESCRIPTION:
{(job.get('description') or '')[:6000]}

Return JSON with exactly these keys:
"bullet_order": bullet ids, most relevant first (all ids),
"rewrites": {{bullet_id: reworded text}} for at most 3 PROJECT bullets (never {', '.join(sorted(EXPERIENCE_IDS))}), ONLY to mirror the job's wording. Same facts, same numbers, no tools that are not already in that bullet. Omit if not needed.
"skill_rows": skill row ids to show, most relevant first (3 to 6),
"angle": one line: the single strongest reason this candidate fits this job,
"email_subject": short, specific, e.g. "<Role> application - Pragadeeswaran (Data Science, TCE)",
"email_body": the email. Rules: 70-110 words (max 110). Plain, direct Indian-English student voice, like a real person typed it.
   Start "Hi <first name if known, else 'Hiring Team'>,". Sentence 1: which role/why writing. Then ONE specific requirement from the
   job and the ONE matching proof from the candidate (with a number). Lead proof: prefer "built and deployed an end-to-end system"
   or "2.52 m median error on 240 buildings". Use the 0.625 F1 only if the job is specifically about object detection accuracy.
   Mention the GEO-CASCADIA repo link {MASTER['portfolio_link']} once.
   For past jobs use the exact verbs from the bullets ('worked on' for Techknowledgey, 'built a ... model' for Zoho). Never pluralise.
   A sentence about Techknowledgey or Zoho may only name tools/techniques written in that job's own bullet.
   Say the resume is attached. End with exactly one of these asks: "{CLOSING_ASKS[0]}" or "{CLOSING_ASKS[1]}"
   Sign off exactly "Thanks,\\nPragadeeswaran".
   Last line: "{OPT_OUT}"
   No buzzwords, no em dashes, no 'I hope this finds you well', no 'passionate', no flattery of the company.
   Never use: "extensively", "strongly", "hands-on experience", "I am applying", "would welcome", "best regards",
   "reaching out", "inquire", "I focus on", "real-world", "current projects", "I would appreciate", "opportunities".
"cover_note": 60-90 words for a portal's 'why should we hire you' box, same rules,
"interview_prep": 5 items [{{"q": likely interview question for THIS job, "a": 2-4 line answer using ONLY candidate facts}}],
"gaps": skills/tools the job asks for that the candidate does not show (short names)
{('PREVIOUS ATTEMPT WAS REJECTED FOR: ' + feedback) if feedback else ''}"""
    return ask_json(prompt, 0.5, kind="quality")


def make(job, kind="posting"):
    """Build a pack and run guards (one retry). Returns pack dict with 'problems' list."""
    jd = " ".join(str(job.get(k) or "") for k in ("company", "title", "location", "domain", "contact_email", "description"))
    bullets = _bullet_index()
    feedback = ""
    for attempt in range(2):
        res = build(job, kind, feedback)
        problems = []
        email = (res.get("email_body") or "").strip()
        cover = (res.get("cover_note") or "").strip()
        problems += [f"email: {p}" for p in _invented(email, jd) + _style_problems(email, 140) + _experience_problems(email)]
        problems += [f"cover: {p}" for p in _invented(cover, jd) + _style_problems(cover, 110) + _experience_problems(cover)]
        if not email:
            problems.append("email: empty")
        if not problems:
            break
        feedback = "; ".join(problems)
        log.info("pack retry for %s: %s", job["company"], feedback)

    # rewrites: keep only those that pass, otherwise original text
    final_bullets = {}
    for bid, orig in bullets.items():
        new = None if bid in EXPERIENCE_IDS else (res.get("rewrites") or {}).get(bid)  # experience: always original
        if (new and not _invented(new, "") and set(NUM.findall(new)) == set(NUM.findall(orig))
                and _rewrite_ok(new, orig)):
            final_bullets[bid] = new
        else:
            final_bullets[bid] = orig
    order = [b for b in res.get("bullet_order") or [] if b in bullets]
    order += [b for b in bullets if b not in order]
    rows = [r for r in res.get("skill_rows") or [] if r in MASTER["skills"]] or list(MASTER["skills"])[:5]

    interview = []
    for qa in res.get("interview_prep") or []:
        a = qa.get("a", "")
        if _invented(a, jd):
            a += "  [check: may include something not in your profile]"
        interview.append({"q": qa.get("q", ""), "a": a})

    return {"subject": (res.get("email_subject") or f"{job['title']} application - Pragadeeswaran")[:140],
            "email": email, "cover_note": cover, "angle": res.get("angle", ""),
            "bullets": final_bullets, "bullet_order": order, "skill_rows": rows[:6],
            "interview": interview[:5], "gaps": [g for g in res.get("gaps") or [] if isinstance(g, str)][:8],
            "problems": problems}
