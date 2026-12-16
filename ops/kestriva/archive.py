"""Frozen history. Each month of each table gets a fingerprint per column, and a copy in a quarterly archive.
  state "build"     : before public launch; a month may be refrozen, with the reason written down
  state "published" : after launch; a frozen month can never change (new columns may still be added)"""
import hashlib, json, os, sys, datetime
import pandas as pd
import config as C

HERE = os.path.dirname(os.path.abspath(__file__)); ARC = f"{HERE}/archive"; MAN = f"{ARC}/frozen.json"
SKIP = {"transaction_stream"}                        # a drawing aid, not a reported figure


def tables(mart): return {f[:-7]: pd.read_csv(f"{mart}/{f}", dtype=str, keep_default_na=False) for f in sorted(os.listdir(mart)) if f.endswith(".csv.gz") and f[:-7] not in SKIP}


def prints(mart, out=None):
    """{month: {table: {column: fingerprint}}}; plan figures are frozen too, forecasts are not."""
    T = tables(mart); P = {}
    if out and os.path.exists(f"{out}/headlines.csv.gz"): T["headlines"] = pd.read_csv(f"{out}/headlines.csv.gz", dtype=str, keep_default_na=False)
    for k, df in T.items():
        for m, g in df.groupby("month"): P.setdefault(m, {})[k] = {c: hashlib.sha256("\n".join(g[c]).encode()).hexdigest()[:12] for c in g.columns if c != "month"}
    return P


def read():
    return json.load(open(MAN)) if os.path.exists(MAN) else dict(state="build", log=[], months={})


def verify(mart, out=None, man=None):
    man = man or read(); now = prints(mart, out); bad = []
    for m, ts in man["months"].items():
        for k, cols in ts.items():
            for c, h in cols.items():
                g = now.get(m, {}).get(k, {}).get(c)
                if g != h: bad.append(f"{m} {k}.{c}" + (" missing" if g is None else " changed"))
    return bad


def freeze(mart, out, reason):
    man = read(); bad = verify(mart, out, man)
    if bad and man["state"] == "published": raise SystemExit(f"STOP: {len(bad)} frozen figures would change, e.g. {bad[:3]}")
    now = prints(mart, out); new = [m for m in now if m not in man["months"]]
    man["months"] = now; man["log"].append(dict(on=datetime.date.today().isoformat(), reason=reason, months_added=new, changed=len(bad))); man["last"] = max(now)
    os.makedirs(ARC, exist_ok=True); json.dump(man, open(MAN, "w"), separators=(",", ":"), sort_keys=True)
    # quarterly archive: complete quarters older than the live window move out of mart/ into archive/<quarter>/
    last = C.mindex(max(now)); T = tables(mart)
    for k, df in T.items():
        t = df.month.map(C.mindex); old = df[t <= last - C.LIVE_MONTHS]
        for q, g in old.groupby(old.month.map(lambda m: f"{m[:4]}Q{(int(m[5:]) + 2) // 3}")):
            os.makedirs(f"{ARC}/{q}", exist_ok=True); g.to_csv(f"{ARC}/{q}/{k}.csv.gz", index=False, compression=dict(method="gzip", mtime=0))
    return man


def publish():
    man = read(); man["state"] = "published"; man["log"].append(dict(on=datetime.date.today().isoformat(), reason="public launch: history locked")); json.dump(man, open(MAN, "w"), separators=(",", ":"), sort_keys=True)


if __name__ == "__main__":
    if sys.argv[1] == "publish": publish()
    elif sys.argv[1] == "verify": b = verify("mart", "out"); print("frozen history:", "unchanged" if not b else f"{len(b)} changes {b[:5]}")
