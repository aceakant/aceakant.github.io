"""Plants one fault at a time in a copy of the data and confirms the checks catch it."""
import os, shutil, subprocess, sys, tempfile
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__))
FAULTS = [("credit_journey", "passed_5", lambda d: d.passed_5 + (d.index == 40) * 9999, "Ten-gate credit funnel never grows"), ("accounts", "balance", lambda d: d.balance * (1 + .02 * (d.index == 7)), "Deposits: accounts = balance sheet"),
          ("profit", "credit_cost", lambda d: d.credit_cost * 1.01, "Credit cost = net charge-offs + reserve build"), ("cards", "sales_volume", lambda d: d.sales_volume * 1.003, "Card sales: cards = commerce"), ("customers", "left", lambda d: d.left - (d.index == 3) * 500, "No negative counts or balances"),
          ("offers", "taken", lambda d: d.taken + (d.index == 2), "Frozen months match the archive"), ("profit", "net_income", lambda d: d.net_income.where(d.index != 5), "No missing values")]
ok = 0
for tab, col, f, want in FAULTS:
    with tempfile.TemporaryDirectory() as t:
        shutil.copytree(f"{HERE}/mart", f"{t}/mart"); shutil.copytree(f"{HERE}/out", f"{t}/out"); p = f"{t}/mart/{tab}.csv.gz"; d = pd.read_csv(p); d[col] = f(d); d.to_csv(p, index=False)
        r = subprocess.run([sys.executable, f"{HERE}/checks.py", f"{t}/mart", f"{t}/out"], capture_output=True, text=True, cwd=HERE); hit = any(l.startswith("FAIL") and want in l for l in r.stdout.splitlines()); ok += hit and r.returncode == 1; print("caught" if hit else "MISSED", f"{tab}.{col} -> {want}", "" if hit else r.stderr[-300:])
print(f"{ok} of {len(FAULTS)} planted faults caught"); sys.exit(ok != len(FAULTS))
