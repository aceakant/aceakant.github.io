"""One command for the nightly build and the monthly update:
    python run.py ["reason"]            build up to config.LAST (or KESTRIVA_LAST), check, and only then replace mart/ and out/ and freeze
If any check fails nothing is replaced: the last good version stays."""
import os, shutil, subprocess, sys
import pandas as pd
import config as C

HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE); NEW, NOUT = "mart_new", "out_new"


def sh(*a): return subprocess.run([sys.executable, *a]).returncode


def tables_md():
    d = {f[:-7]: pd.read_csv(f"mart/{f}", nrows=None) for f in sorted(os.listdir("mart")) if f.endswith(".csv.gz")}
    keys = set(C.DIMS) | {"cohort", "band", "bureau_band", "application_band", "card", "advised", "bank", "booked_month", "weekday", "hour", "age", "to_market", "day", "held", "gate", "route", "speed", "with_ai", "ltv_band"}
    with open("TABLES.md", "w") as f:
        f.write(f"# Monthly tables in mart/ ({C.FIRST} to {C.LAST})\n\nNumbers in the first columns are positions in the lists in `mart/about.json` (dims). Money is in US dollars, for the month or at month end.\n\n| Table | Rows | Split by | Figures |\n| --- | --- | --- | --- |\n")
        for k, x in d.items(): f.write(f"| {k} | {len(x):,} | {', '.join(c for c in x if c in keys)} | {', '.join(c for c in x if c not in keys and c != 'month')} |\n")


def main():
    for p in (NEW, NOUT): shutil.rmtree(p, ignore_errors=True)
    if sh("generate.py", NEW) or sh("metrics.py", NEW, NOUT): raise SystemExit("build stopped")
    import archive
    man = archive.read()
    if man["state"] == "build" and len(sys.argv) > 1: shutil.rmtree("archive", ignore_errors=True); keep = man["log"]        # before launch a rebuild may replace history, with a reason
    else: keep = None
    if sh("checks.py", NEW, NOUT, "--deep"): raise SystemExit("A check failed: nothing was replaced.")
    for a, b in ((NEW, "mart"), (NOUT, "out")): shutil.rmtree(b, ignore_errors=True); os.replace(a, b)
    if keep is not None:
        os.makedirs("archive"); import json; json.dump(dict(state="build", log=keep, months={}), open(archive.MAN, "w"))
    archive.freeze("mart", "out", sys.argv[1] if len(sys.argv) > 1 else f"month {C.LAST}"); tables_md(); bad = archive.verify("mart", "out"); print("frozen", len(archive.read()["months"]), "months;", "archive matches" if not bad else bad[:3])
    if not bad and (sh("build_pages.py") or sh("checks.py", "mart", "out")): raise SystemExit("The page files failed a check: do not push.")       # then: site/build.py and page_check.js
    sys.exit(bool(bad))


if __name__ == "__main__": main()
