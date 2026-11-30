"""Application pack per job, in ONE LLM call: email + portal cover note + interview prep + skill gaps.
The resume is NOT built per job: every email attaches the account's fixed profile/resumes/resume_<id>.pdf.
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
          "reaching out", "inquire", "i focus on", "real-world", "current projects", "i would appreciate", "opportunities",
          "running live", "live on", "in production"]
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
VOCAB = {t.lower() for t in TECH} | {i.lower() for v in MASTER["skills"].values() for i in v["items"]}


def _tech_terms(text):
    """Tech terms in a text: known tool/skill names plus tokens with inner capitals or digits (YOLOv8, RAG-based)."""
    low = (text or "").lower()
    terms = {t for t in VOCAB if re.search(r"(?<![a-z0-9])" + re.escape(t) + r"(?![a-z0-9])", low)}
    for tok in TOKEN.findall(text or ""):
        if any(c.isupper() for c in tok[1:]) or any(c.isdigit() for c in tok):
            terms.add(tok.lower())
    return terms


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


# ---------------------------------------------------------------- in-progress projects
NAME = {p["id"]: p["title"].split(":")[0].strip() for p in MASTER["projects"]}  # geo -> GEO-CASCADIA, iw -> Insightwell
LEAD = "geo"  # GEO-CASCADIA: finished, always the lead proof
IN_PROGRESS = [p for p in MASTER["projects"] if p.get("status") == "in_progress"]
# which kind of role may mention which in-progress project (matched on the job title)
ROLE_WORDS = {
    "cw": r"\b(llms?|rag|nlp|natural language|language models?|generative ai|gen ?ai|genai|gpt|chatbots?|conversational ai|agentic)\b",
    "iw": r"\b(data|analyst|analytics|analysis|ai|artificial intelligence|machine learning|ml|business intelligence|bi|insights?|statistics?|statistical)\b",
}
DONE_VERBS = re.compile(r"\b(built|developed|created|deployed|finished)\b", re.I)
BUILDING = re.compile(r"\bi(?:'m|’m| am) currently building\b", re.I)


def allowed_in_progress(job):
    """Ids of in-progress projects this job may mention: Citewise only for LLM/RAG/NLP roles,
    Insightwell only for data/AI/analytics roles."""
    title = (job.get("title") or "").lower()
    return [p["id"] for p in IN_PROGRESS if p["id"] in ROLE_WORDS and re.search(ROLE_WORDS[p["id"]], title)]


def _in_progress_problems(text, allowed):
    """In-progress projects: at most ONE sentence, only as "I'm currently building ...", never with a 'done' verb
    (built/developed/created/deployed/finished), and only the projects allowed for this role."""
    probs = []
    all_sents = [x for x in re.split(r"(?<=[.!?])\s+|\n+", text or "") if x.strip()]
    hits = [i for i, x in enumerate(all_sents) if any(NAME[p["id"]].lower() in x.lower() for p in IN_PROGRESS)]
    sents = [all_sents[i] for i in hits]
    for i in hits:  # "I'm currently building Citewise. It is deployed on ..." also refers to the project
        nxt = all_sents[i + 1] if i + 1 < len(all_sents) else ""
        verb = DONE_VERBS.search(nxt)
        if verb and re.match(r"\s*(it|this|that)\b", nxt, re.I):
            probs.append(f"says '{verb.group(0)}' about an in-progress project (sentence after it)")
    if len(sents) > 1:
        probs.append(f"in-progress projects appear in {len(sents)} sentences (max 1)")
    for sent in sents:
        named = [p["id"] for p in IN_PROGRESS if NAME[p["id"]].lower() in sent.lower()]
        who = " / ".join(NAME[p] for p in named)
        probs += [f"mentions {NAME[p]}, which is not allowed for this role" for p in named if p not in allowed]
        verb = DONE_VERBS.search(sent)
        if verb:
            probs.append(f"says '{verb.group(0)}' about {who} (still in progress)")
        if not BUILDING.search(sent):
            probs.append(f"{who} must be written as \"I'm currently building ...\"")
    return probs


# GEO-CASCADIA is finished: never "live", "running", "currently deployed" or "in production". Past tense only:
# "deployed on AWS GPU EC2". Checked on every sentence except the one about an in-progress project
# (Insightwell's own bullet talks about a "live dashboard").
LIVE_CLAIM = re.compile(r"\b(live|running|currently deployed|in production)\b", re.I)
PAST_JOBS = {e["company"].split()[0]: e for e in MASTER["experience"]}  # Zoho, Techknowledgey
# job titles where the past jobs (NER model, RAG pipeline) are relevant
PAST_JOB_WORDS = (r"\b(llms?|rag|nlp|natural language|language models?|generative ai|gen ?ai|genai|gpt|chatbots?"
                  r"|conversational ai|data analy\w*|analytics|analyst)\b")


def past_jobs_ok(job):
    """Mention Zoho / Techknowledgey only when the job title is NLP/LLM/RAG/data analytics related."""
    return bool(re.search(PAST_JOB_WORDS, (job.get("title") or "").lower()))


def _live_problems(text):
    probs = []
    for sent in re.split(r"(?<=[.!?])\s+|\n+", text or ""):
        if any(NAME[p["id"]].lower() in sent.lower() for p in IN_PROGRESS):
            continue
        m = LIVE_CLAIM.search(sent)
        if m:
            probs.append(f"says '{m.group(0)}' ({NAME[LEAD]} is finished; say 'deployed on AWS GPU EC2')")
    return probs


def _past_job_problems(text, past_ok):
    if past_ok:
        return []
    low = (text or "").lower()
    return [f"mentions {n} (past jobs only for NLP/LLM/RAG/data analytics roles)" for n in PAST_JOBS if n.lower() in low]


def _in_progress_rule(allowed):
    names = [NAME[p["id"]] for p in IN_PROGRESS]
    if not allowed:
        return f"Do NOT mention {' or '.join(names)} at all."
    rule = (f"You MAY add at most ONE sentence about {' or '.join(NAME[a] for a in allowed)} (pick one), written exactly as "
            "\"I'm currently building ...\". It is NOT finished: never use 'built', 'developed', 'created', 'deployed' or "
            "'finished' in that sentence, and give it no numbers or results.")
    others = [NAME[p["id"]] for p in IN_PROGRESS if p["id"] not in allowed]
    if others:
        rule += f" Do NOT mention {' or '.join(others)}."
    return rule


def build(job, kind="posting", feedback="", allowed=None, past_ok=None):
    bullets = _bullet_index()
    bl = "\n".join(f"{k}: {v}" for k, v in bullets.items())
    allowed = allowed_in_progress(job) if allowed is None else allowed
    past_ok = past_jobs_ok(job) if past_ok is None else past_ok
    past_rule = ("For past jobs use the exact verbs from the bullets ('worked on' for Techknowledgey, 'built a ... model' for "
                 "Zoho). Never pluralise.\n   A sentence about Techknowledgey or Zoho may only name tools/techniques written "
                 "in that job's own bullet." if past_ok else
                 "Do NOT mention the past jobs (Zoho, Techknowledgey) at all; they are not relevant to this role.")
    status = "\n".join(f"- {NAME[p['id']]}: " + ("IN PROGRESS (not finished)" if p.get("status") == "in_progress" else "FINISHED")
                       for p in MASTER["projects"])
    ask = ("this posted role" if kind == "posting"
           else "an internship or entry-level role (the company has no public posting; this is a cold enquiry)")
    prompt = f"""TASK: PACK
You prepare a job application for a real student. NEVER invent facts, numbers, tools, companies or results.
Only use what is in CANDIDATE and BULLETS. If the job needs something the candidate lacks, do NOT claim it; list it in "gaps".

CANDIDATE:
{profile_text()}

BULLETS (id: text):
{bl}

PROJECT STATUS:
{status}

JOB ({ask})
COMPANY: {job['company']}
ROLE: {job['title']}
LOCATION: {job['location']}
DESCRIPTION:
{(job.get('description') or '')[:6000]}

Return JSON with exactly these keys:
"angle": one line: the single strongest reason this candidate fits this job,
"email_subject": short, specific, e.g. "<Role> application - Pragadeeswaran (Data Science, TCE)",
"email_body": the email. Rules: 70-110 words (max 110). Plain, direct Indian-English student voice, like a real person typed it.
   Start "Hi <first name if known, else 'Hiring Team'>,". Sentence 1: which role/why writing. Then ONE specific requirement from the
   job and the ONE matching proof from the candidate (with a number). The lead proof is ALWAYS {NAME[LEAD]} (finished):
   prefer "built and deployed an end-to-end system" or "2.52 m median error on 240 buildings". Use the 0.625 F1 only if the
   job is specifically about object detection accuracy. Mention the {NAME[LEAD]} repo link {MASTER['portfolio_link']} once.
   {NAME[LEAD]} is a finished project: describe its deployment only in the past tense, as "deployed on AWS GPU EC2".
   Never say it is "live", "running", "currently deployed" or "in production".
   {_in_progress_rule(allowed)}
   {past_rule}
   Say the resume is attached. End with exactly one of these asks: "{CLOSING_ASKS[0]}" or "{CLOSING_ASKS[1]}"
   Sign off exactly "Thanks,\\nPragadeeswaran".
   Last line: "{OPT_OUT}"
   No buzzwords, no em dashes, no 'I hope this finds you well', no 'passionate', no flattery of the company.
   Never use: "extensively", "strongly", "hands-on experience", "I am applying", "would welcome", "best regards",
   "reaching out", "inquire", "I focus on", "real-world", "current projects", "I would appreciate", "opportunities".
"cover_note": 60-90 words for a portal's 'why should we hire you' box, same rules (same lead proof, same in-progress and past-job rules),
"interview_prep": 5 items [{{"q": likely interview question for THIS job, "a": 2-4 line answer using ONLY candidate facts}}],
"gaps": skills/tools the job asks for that the candidate does not show (short names)
{('PREVIOUS ATTEMPT WAS REJECTED FOR: ' + feedback) if feedback else ''}"""
    return ask_json(prompt, 0.5, kind="quality")


def make(job, kind="posting"):
    """Build a pack and run guards (one retry). Returns pack dict with 'problems' list."""
    jd = " ".join(str(job.get(k) or "") for k in ("company", "title", "location", "domain", "contact_email", "description"))
    allowed = allowed_in_progress(job)
    past_ok = past_jobs_ok(job)
    feedback = ""
    for attempt in range(2):
        res = build(job, kind, feedback, allowed, past_ok)
        problems = []
        email = (res.get("email_body") or "").strip()
        cover = (res.get("cover_note") or "").strip()
        problems += [f"email: {p}" for p in _invented(email, jd) + _style_problems(email, 140) + _experience_problems(email)
                     + _in_progress_problems(email, allowed) + _live_problems(email) + _past_job_problems(email, past_ok)]
        problems += [f"cover: {p}" for p in _invented(cover, jd) + _style_problems(cover, 110) + _experience_problems(cover)
                     + _in_progress_problems(cover, allowed) + _live_problems(cover) + _past_job_problems(cover, past_ok)]
        if not email:
            problems.append("email: empty")
        elif NAME[LEAD].lower() not in email.lower():
            problems.append(f"email: lead proof {NAME[LEAD]} missing")
        if not problems:
            break
        feedback = "; ".join(problems)
        log.info("pack retry for %s: %s", job["company"], feedback)

    interview = []
    for qa in res.get("interview_prep") or []:
        a = qa.get("a", "")
        if _invented(a, jd):
            a += "  [check: may include something not in your profile]"
        interview.append({"q": qa.get("q", ""), "a": a})

    return {"subject": (res.get("email_subject") or f"{job['title']} application - Pragadeeswaran")[:140],
            "email": email, "cover_note": cover, "angle": res.get("angle", ""),
            "interview": interview[:5], "gaps": [g for g in res.get("gaps") or [] if isinstance(g, str)][:8],
            "problems": problems}
