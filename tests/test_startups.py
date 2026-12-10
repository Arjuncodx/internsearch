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
