# Hunter: personal job-hunting agent

Finds data/ML/AI/GIS internships and entry roles in India and abroad, scores each one against my profile,
and builds a full **application pack** per job: a tailored one-page resume, an email, a portal cover note,
interview prep and skill gaps. Runs on GitHub Actions every hour, 09:00-18:00 IST.

**Current mode: `dry_run`.** It builds everything and sends nothing.

## What makes it different
- **12+ legal sources, no scraping, no logins:** Greenhouse, Lever and Ashby company boards, Adzuna India,
  JSearch (Google Jobs, which covers listings from LinkedIn, Indeed, Naukri and Glassdoor), Remotive, RemoteOK,
  Arbeitnow, Himalayas, Hacker News "Who is hiring", and job-alert emails from Internshala, Wellfound, Cutshort,
  Instahyre, Hirist and Indeed.
- **Cross-site dedup:** the same job seen on 3 sites is processed once.
- **No-invention guard:** every resume bullet, email and cover note is checked against `profile/master.yaml`.
  Any number, tool or "X years" claim not in my profile gets rejected and rewritten. Buzzwords are banned too.
- **Interview prep per job:** 5 likely questions with answers built only from my real work.
- **Skill-gap radar:** counts what matched jobs keep asking for that my profile lacks, so I know what to learn next.
- **Contact finder that never guesses:** it only uses emails the company publishes, and checks the domain's
  mail servers (MX) before using one, so nothing bounces.
- **Safe sending (later):** warm-up caps, human-like spacing, one follow-up after 5 days, auto-stop on reply or
  "unsubscribe", bounce tracking, and a reply classifier (interview / question / rejection).
- **Daily WhatsApp report:** companies, roles, pay, interview rounds, replies, and an "apply yourself" list.

## Files
| Path | What |
|---|---|
| `config.yaml` | Roles, accounts, caps, sources, mode |
| `companies.yaml` | Company boards to watch + cold-email targets |
| `profile/master.yaml` | **The only source of truth for my resume** |
| `DIGEST.md` | Latest ranked jobs with links to each pack (open it on GitHub) |
| `packs/<date>/<job>/README.md` | Email, cover note, interview prep, gaps |
| `data/log.csv` | Every job seen, with status |
| Actions → run → Artifacts | Tailored resume PDFs |

## Setup (secrets)
Repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Needed for | Get it from |
|---|---|---|
| `GEMINI_API_KEY` | **required** (scoring, packs) | aistudio.google.com → Get API key |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Adzuna India jobs | developer.adzuna.com |
| `RAPIDAPI_KEY` | JSearch (Google Jobs) | rapidapi.com → JSearch → subscribe (free plan) |
| `GMAIL2_APP_PASSWORD` | reading job-alert emails (+ sending later) | myaccount.google.com/apppasswords (needs 2-Step Verification) |
| `GMAIL1_APP_PASSWORD`, `STUDENT_APP_PASSWORD` | sending later | same |
| `CALLMEBOT_PHONE`, `CALLMEBOT_APIKEY` | WhatsApp report | callmebot.com → Free WhatsApp API. Phone like `+9198XXXXXXXX` |
| `REVIEW_TO` | preview mode | your own email |
| `HUNTER_ALLOW_SEND` | live mode only | set to `yes` **only** when going live |

Missing secrets just skip that feature. Nothing breaks.

## Run locally
```
pip install -r requirements.txt
set HUNTER_FORCE_ALL=1
python -m hunter discover          # fetch + filter only (no keys needed for most sources)
python -m hunter check-companies   # which company slugs exist
set GEMINI_API_KEY=...            # then a full dry run:
python -m hunter run --report-now
```
Offline test with a fake LLM: `HUNTER_FAKE=1 python tests/fake_run.py`

## Going live (later, in this order)
1. `mode: preview` + `REVIEW_TO`: real emails arrive in **my** inbox for 2-3 days. Check tone and accuracy.
2. `mode: live` + secret `HUNTER_ALLOW_SEND=yes`. Week 1 uses the warm-up caps (5 student / 10 per Gmail per day).
