"""Writes the page files in site/static/kcc/data/ from mart/ and out/. Headline figures are read from out/, or worked out by the same
functions in metrics.py for a finer split; nothing is defined here.   python build_pages.py"""
import json, os, shutil
import numpy as np, pandas as pd
import config as C, engine, metrics as X
from peers import PEERS

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../../site/static/kcc/data")
DEF = {d["key"]: d for d in X.D}
# (pillar, limit on the page) for the ring of eight measures
RING = ["roe", "cost_income", "nim", "cet1", "lcr", "credit_cost_bps", "main_bank", "nps"]
TAB1 = ["roe", "revenue", "net_income", "cost_income", "nim", "cet1", "lcr", "loans", "deposits", "customers", "credit_cost_bps", "past_due_30", "fraud_loss_bps", "main_bank", "nps"]


def num(x, unit):
    x = float(x); return None if not np.isfinite(x) else int(round(x)) if unit in ("$", "n") and abs(x) >= 100 else round(x, 3)


def lst(v, u): return [num(x, u) for x in v]


def save(name, o):
    os.makedirs(OUT, exist_ok=True); p = f"{OUT}/{name}.json"; json.dump(o, open(p, "w"), separators=(",", ":"), ensure_ascii=False, allow_nan=False); print(f"{name}.json {os.path.getsize(p) / 1024:,.0f} KB")


def shared(head):
    defs = {d["key"]: dict(label=d["label"], unit=d["unit"], better=d["better"], formula=d["words"], tab=d["tab"], good=None if not d["limit"] else d["limit"][0], warn=None if not d["limit"] else d["limit"][1]) for d in X.D}
    pub = [dict(key=h["key"], actual=num(h["actual"], h["unit"]), plan=num(h["plan"], h["unit"]), target=num(h["target"], h["unit"]), basis=h["target_basis"], last_year=num(h["last_year"], h["unit"]),
                forecast=num(h["forecast_12m"], h["unit"]), low=num(h["low"], h["unit"]), high=num(h["high"], h["unit"]), status=h["status"], miss2=h["two_month_miss"]) for h in head["headlines"]]
    about = json.load(open("mart/about.json"))
    save("shared", dict(months=[C.mname(t) for t in range(C.T)][-C.LIVE_MONTHS:], fmonths=[C.mname(C.T + i) for i in range(12)], markets=[[m[0], m[1], m[2]] for m in C.MARKETS], regions=C.REGIONS, lines=C.LINES, roe_targets=C.ROE_TARGET,
                        segments=C.SEGMENTS, channels=C.CHANNELS, defs=defs, headlines=pub, records=about["total"]))


def tab1(M, A, F, head):
    S, ST, FC = {}, {}, {}; code = dict(bank="b", region="r", market="m", line="l"); live = C.LIVE_MONTHS
    def put(k, scope, months, a, p, fc):
        u = DEF[k]["unit"]; S.setdefault(k, {})[scope] = [lst(a[-live:], u), lst(p[-live:], u)]
        ST.setdefault(k, {})[scope] = X.status(a[-1], p[-1], DEF[k])
        if fc is not None: FC.setdefault(k, {})[scope] = [lst(z, u) for z in fc]
    year, info = {}, {}
    def put_year(k, scope, a, months):
        y = X.year_end(a, months, DEF[k]); year.setdefault(k, {})[scope] = [num(y[c], "$") for c in ("actual", "plan_to_date", "plan", "expected")] + [y["chance"]]; info.update(year=y["year"], months_done=y["months_done"])
    A = A[A.metric.isin(TAB1)]; FG = {i: g for i, g in F[F.metric.isin(TAB1)].groupby(["metric", "level", "id"])}
    for (k, lev, i), g in A.groupby(["metric", "level", "id"]):
        f = FG[(k, lev, i)]; put(k, "b" if lev == "bank" else f"{code[lev]}{i}", list(g.month), g.actual.to_numpy(), g.plan.to_numpy(), (f.forecast, f.low, f.high))
    # business line inside a region or market: same formulas, finer split
    for k in ("roe", "revenue", "net_income", "cost_income"):
        d = DEF[k]; t = X.table(M, d).copy(); t["region"] = C.MREG[t.market]
        for lev, c in (("region", "r"), ("market", "m")):
            for (ln, i), g in t.groupby(["line", lev]):
                g = g.groupby("month").sum(numeric_only=True); a = X.value(g, d); months = list(a.index); a = a.to_numpy(float); p = X.plan_for(a, months, d)
                fc = X.forecast(a, months, d)[1:] if lev == "region" else None
                put(k, f"l{ln}{c}{i}", months, a, p, fc)
                if k in ("net_income", "revenue"): put_year(k, f"l{ln}{c}{i}", a, months)
    for k in ("net_income", "revenue"):
        for (lev, i), g in A[A.metric == k].groupby(["level", "id"]): put_year(k, "b" if lev == "bank" else f"{code[lev]}{i}", g.actual.to_numpy(), list(g.month))
    B = M["balance_sheet"].tail(live); P = M["profit"].groupby("month").sum(numeric_only=True).tail(live); L = M["credit_book"].groupby("month").sum(numeric_only=True).tail(live)
    cap = {c: lst(B[c], "$") for c in ("rwa", "equity", "intangibles", "liquid_assets", "outflow_30d", "inflow_30d", "rate_up_100bp", "net_interest_income", "average_loans", "average_other_assets", "loan_interest", "opening_equity")}
    cap.update(fee_income=lst(P.fee_income, "$"), operating_cost=lst(P.operating_cost, "$"), credit_cost=lst(P.credit_cost, "$"), tax=lst(P.tax, "$"), profit_before_tax=lst(P.profit_before_tax, "$"))
    W = [m for m in engine.run() if m["t"] >= C.T - live]; world = dict(phase=[C.PHASES[m["phase"]] for m in W], shock=[[C.SHOCKS[k] for k in m["shock"]] for m in W], crisis=[m["crisis"] for m in W])
    q = M["market_conditions"].copy(); q["region"] = C.MREG[q.market]; q["w"] = C.W[q.market]
    cond = {}
    for c in ("rate", "unemployment", "demand", "fraud_pressure"):
        q["x"] = q[c] * q.w; g = q.groupby(["region", "month"])[["x", "w"]].sum(); v = (g.x / g.w).unstack("month"); cond[c] = [lst(r[-live:], "%") for r in v.to_numpy()]
    save("tab1", dict(series=S, status=ST, forecast=FC, year=dict(info, **year), capital=cap, world=world, conditions=cond, ring=RING, peers=PEERS))


def customers(M):
    """Customers by market, segment and joining channel: the base for tab 1 and tab 2."""
    q = M["customers"]; cols = ["customers", "joined", "digital_active", "main_bank"]; n = (C.NM, len(C.SEGMENTS), len(C.CHANNELS)); months = [C.mname(t) for t in range(C.T)][-C.LIVE_MONTHS:]
    keep = [0, len(months) - 13, len(months) - 1]; o = {}
    for c in cols:
        x = np.zeros((len(months), *n), int); i = q.month.map({m: k for k, m in enumerate(months)}); ok = i.notna(); x[i[ok].astype(int), q.market[ok], q.segment[ok], q.channel[ok]] = q[c][ok]
        o[c] = x[keep].reshape(3, -1).tolist()
    save("customers", dict(at=[months[k] for k in keep], order="market, segment, channel", **o))


def main():
    os.chdir(HERE); M = X.load("mart"); head = json.load(open("out/headlines.json")); A = pd.read_csv("out/headlines.csv.gz"); F = pd.read_csv("out/forecast.csv.gz")
    shared(head); tab1(M, A, F, head); customers(M)
    for f in ("fx.json", "world.json"):
        s = f"{HERE}/../../site/static/glc/data/{f}"
        if not os.path.exists(f"{OUT}/{f}"): shutil.copy(s, f"{OUT}/{f}")


if __name__ == "__main__": main()
