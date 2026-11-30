"""Offline end-to-end test: HUNTER_FAKE=1 python tests/fake_run.py"""
import os, sys
os.environ["HUNTER_FAKE"] = "1"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from hunter import pipeline, filtering
from hunter.common import job_id, now_ist
from hunter.db import connect, upsert_job

SAMPLES = [
    ("Acme Analytics", "Data Science Intern", "Chennai, India", "Python, SQL, ML models. Stipend Rs 20,000/month."),
    ("GeoMaps Pvt Ltd", "GIS Analyst - Fresher", "Pune", "PostGIS, QGIS, Python. 0-1 years."),
    ("BigCorp", "Senior Data Scientist", "Bengaluru", "7+ years experience"),
    ("Remote AI Co", "Machine Learning Intern", "Remote (Worldwide)", "PyTorch, CV, LLMs."),
    ("Euro Data GmbH", "Junior Data Analyst", "Berlin, Germany", "SQL, Excel, Tableau. 0-2 years."),
    ("Acme Analytics Pvt Ltd", "Data Science Intern (Chennai)", "Chennai", "duplicate from another site"),
    ("ShopX", "Marketing Executive", "Mumbai", "not a data role"),
]
con = connect()
for c, t, l, d in SAMPLES:
    url = f"https://example.com/{c}/{t}".replace(" ", "-")
    j = {"id": job_id(url), "source": "test", "company": c, "title": t, "location": l, "url": url,
         "description": d, "posted_at": "", "found_at": now_ist().isoformat()}
    j["nkey"] = filtering.norm_key(c, t); j["region"] = filtering.region(l)
    if con.execute("SELECT 1 FROM jobs WHERE nkey=?", (j["nkey"],)).fetchone():
        print("dedup skip:", c, t); continue
    if upsert_job(con, j):
        ok, why = filtering.check(j)
        if not ok:
            con.execute("UPDATE jobs SET status='rejected', note=? WHERE id=?", (why, j["id"]))
con.commit()
pipeline.score(con)
pipeline.build_packs(con)
pipeline.send(con)
print(pipeline.daily_report(con, force=True))
for r in con.execute("SELECT company,title,region,score,status,note FROM jobs"):
    print(dict(r))
