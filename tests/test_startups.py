from hunter import intel, startups
from hunter.sources import startup_sources


def test_emails_kept_and_dropped():
    html = """<a href="mailto:careers@acme.ai">x</a> info@acme.ai partners@acme.ai noreply@acme.ai
              priya.k@acme.ai someone@other.com"""
    got = dict(startups.emails_in(html, "acme.ai", "contact"))
    assert got.get("careers@acme.ai") == "careers"
    assert got.get("info@acme.ai") == "general"
    assert "partners@acme.ai" not in got and "noreply@acme.ai" not in got
    assert "someone@other.com" not in got


def test_locate_tamil_nadu_city():
    city, district, state, pin = startups.locate("Our office: 12 Race Course Road, Coimbatore 641018", "")
    assert state == "Tamil Nadu" and city


def test_india_only():
    assert intel.in_india("Chennai, Tamil Nadu", strict=True)
    assert not intel.in_india("Indianapolis, Indiana", strict=True)
    assert not intel.in_india("Remote, United States", strict=True)


def test_directory_name_cleaned():
    assert startup_sources._nice("QKOPY ONLINE SERVICES PRIVATE LIMITED") == "Qkopy Online Services"
    assert startup_sources._nice("A &amp; B Labs") == "A & B Labs"


def test_ngo_rule_only_for_internships():
    from hunter import filtering
    job = {"company": "The Depository Trust & Clearing Corporation", "title": "Software Engineer", "description": "Build systems."}
    assert filtering.course_check(job)[0] or "NGO" not in filtering.course_check(job)[1]
    intern = {"company": "Hope Behind Tails Foundation", "title": "Data Science Intern", "description": "Certificate provided."}
    assert not filtering.course_check(intern)[0]


def test_compound_terms_from_profile_allowed():
    from hunter import pack
    assert pack._invented("I built an LLM-based tool.", "") == []
    assert pack._invented("I used Kubernetes-based deploys.", "")


def test_prune_clears_descriptions_of_other_roles():
    import sqlite3
    from hunter import openings
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("CREATE TABLE jobs (id TEXT)")
    openings.setup(con)
    con.execute("INSERT INTO openings (id, company_key, title, location, description, closed_at) VALUES "
                "('a','k','Machine Learning Intern','Chennai','x'||?, ''), ('b','k','Registered Nurse','Chennai','y', '')", ("z" * 5000,))
    openings.prune(con)
    d = {r["id"]: r["description"] for r in con.execute("SELECT id, description FROM openings")}
    assert len(d["a"]) == openings.DESC_MAX and d["b"] == ""
