"""Usage:
  python -m hunter run                 # full cycle: discover -> score -> packs -> send* -> replies -> report
  python -m hunter run --report-now    # also force today's WhatsApp report
  python -m hunter discover            # only fetch + filter (no LLM)
  python -m hunter check-companies     # which board slugs in companies.yaml exist
  python -m hunter find-boards         # find Greenhouse/Lever/Ashby/Workable boards for startups.txt
  python -m hunter report             # rebuild DIGEST.md + send WhatsApp report now
  python -m hunter web                # local web app at http://127.0.0.1:8000
* sending only happens when config mode is preview/live (default dry_run never sends)."""
import sys

from . import llm, pipeline
from .common import ROOT, log
from .db import connect
from .mailer import sending_mode
from .sources import boards


def main(argv):
    cmd = argv[1] if len(argv) > 1 else "run"
    if cmd == "web":
        from . import web
        print("InternSearch running at http://127.0.0.1:8000  (Ctrl+C to stop)")
        web.serve()
        return
    con = connect()
    llm.use_db(con)  # paid-key daily call counter lives in the meta table
    log.info("Hunter %s | mode=%s", cmd, sending_mode())
    if cmd == "run":
        pipeline.discover(con)
        pipeline.score(con)
        pipeline.build_packs(con)
        pipeline.send(con)
        pipeline.followups(con)
        pipeline.check_replies(con)
        text = pipeline.daily_report(con, force="--report-now" in argv)
        if text:
            print(text)
    elif cmd == "discover":
        pipeline.discover(con)
    elif cmd == "check-companies":
        _, missing = boards.fetch_all(report_missing=True)
        print("Not found (remove or fix slug):", ", ".join(missing) or "none")
    elif cmd == "find-boards":
        boards.find_boards(ROOT / "startups.txt", ROOT / "companies.yaml")
    elif cmd == "report":
        print(pipeline.daily_report(con, force=True))
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv)
