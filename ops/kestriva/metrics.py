"""One number, one place. Every headline measure is defined once here, with its formula, plan, target and forecast.
Tabs read the result (out/headlines.json and out/headlines.csv.gz); no tab works a headline figure out for itself."""
import json, math, sys, os
import numpy as np, pandas as pd
import config as C
from engine import season

# key, label, tab, unit, better, table, filter, numerator, denominator, scale, yearly ambition (relative for "x", points for "+"), limits (good, warn), seasonal, formula in words
# Tables with a market column give bank, region and market views; "line" adds the business-line view; "bank" is bank-wide only.
D = []
def H(key, label, tab, unit, better, table, num, den=None, scale=1., amb=("x", 0.), limit=None, seas=False, words="", where=None, line=False, calc=None):
    D.append(dict(key=key, label=label, tab=tab, unit=unit, better=better, table=table, num=num, den=den, scale=scale, amb=amb, limit=limit, seas=seas, words=words, where=where, line=line, calc=calc))


def gini3(t):
    """Gini for each month, from the outcomes that became known in that month and the two before (one month alone is too few loans for a region)."""
    ms = sorted(t.month.unique()); return pd.Series([gini(t[t.month.isin(ms[max(0, i - 2):i + 1])]) for i in range(len(ms))], index=ms)


def gini(g, card=None):
    """Gini of a banded score from the loans and cards whose outcome is known: 2 x area under the curve - 1, in %. Band 0 is the riskiest."""
    x = g.groupby("band")[["observed", "bad"]].sum().reindex(range(10), fill_value=0); b = x.bad.to_numpy(float); gd = x.observed.to_numpy(float) - b
    if b.sum() <= 0 or gd.sum() <= 0: return np.nan
    cb = np.r_[0, np.cumsum(b) / b.sum()]; cg = np.r_[0, np.cumsum(gd) / gd.sum()]; return 100 * (np.sum(np.diff(cg) * (cb[1:] + cb[:-1])) - 1)


def age_gap(t): return t.groupby("month").apply(gap1)


def gap1(g):
    """Highest approval rate among the five age bands of people - the lowest, in points (cards and loans together)."""
    x = g[g.age < 5].groupby("age")[["decided", "approved"]].sum(); a = 100 * x.approved / x.decided.where(x.decided > 0); return float(a.max() - a.min())

H("roe", "Return on equity", 1, "%", "higher", "profit", "net_income", "equity", 1200, ("+", 1.2), (18, 14), words="Net income for the month x 12 / equity", line=True)
H("revenue", "Revenue", 13, "$", "higher", "profit", "revenue", amb=("x", .11), words="Net interest income + fee income", line=True)
H("net_income", "Net income", 13, "$", "higher", "profit", "net_income", amb=("x", .16), words="Revenue - operating cost - credit cost - tax", line=True)
H("cost_income", "Overhead ratio", 13, "%", "lower", "profit", "operating_cost", "revenue", 100, ("+", -1.6), (62, 68), words="Operating cost / revenue", line=True)
H("credit_cost_bps", "Credit cost", 9, "bps", "lower", "credit_book", "charge_off - recovered + reserve_build", "average_balance", 120000, ("+", -2), (55, 75), words="(Net charge-offs + reserve build) x 12 / average loans")
H("nim", "Net interest margin", 1, "%", "higher", "balance_sheet", "net_interest_income", "average_loans + average_other_assets", 1200, ("+", .04), (3.9, 3.5), words="Net interest income x 12 / average earning assets")
H("cet1", "CET1 capital ratio", 1, "%", "higher", "balance_sheet", "equity - intangibles", "rwa", 100, ("+", .1), (13, 11.5), words="(Equity - intangibles) / risk-weighted assets")
H("lcr", "Liquidity coverage ratio", 1, "%", "higher", "balance_sheet", "liquid_assets", "outflow_30d - inflow_30d", 100, ("+", 0), (120, 110), words="Liquid assets / net 30-day outflows under stress")
H("loans", "Loans", 1, "$", "higher", "credit_book", "balance", amb=("x", .10), words="Loan and card balances at month end")
H("deposits", "Deposits", 3, "$", "higher", "accounts", "balance", amb=("x", .105), words="All customer account balances at month end")
H("customers", "Customers", 1, "n", "higher", "customers", "customers", amb=("x", .085), words="Customers with the bank at month end")
H("joined", "New customers", 2, "n", "higher", "customers", "joined", amb=("x", .06), seas=True, words="Customers who finished joining in the month")
H("join_conversion", "Joining completed", 2, "%", "higher", "customers", "joined", "started", 100, ("+", 1.2), (65, 58), words="Joined / started")
H("digital_active", "Active digital customers", 2, "%", "higher", "customers", "digital_active", "customers", 100, ("+", 1.2), (80, 74), words="Customers using app or web in the month / customers")
H("main_bank", "Main-bank share", 2, "%", "higher", "customers", "main_bank", "customers", 100, ("+", 2.0), (45, 40), words="Customers who run their main account at Kestriva / customers")
H("nps", "Customer score (NPS)", 2, "pts", "higher", "customers", "promoters - detractors", "nps_answers", 100, ("+", 3), (38, 30), words="Promoters % - detractors %")
H("complaints", "Complaints per 1,000 customers", 2, "n", "lower", "customers", "complaints", "customers", 1000, ("+", -.2), (5, 6.5), words="Complaints / customers x 1,000")
H("deposit_margin", "Deposit margin", 3, "%", "higher", "accounts", "rate_margin", "average_balance", 1, ("+", .02), (2.4, 1.9), words="Policy rate - rate paid, weighted by balance")
H("money_kept", "Money in motion kept", 3, "%", "higher", "accounts", "money_kept", "money_moved", 100, ("+", 4), (55, 45), words="Money moved out of deposits that stayed with Kestriva / all money moved out")
H("payment_volume", "Payment volume", 3, "$", "higher", "transactions", "value", amb=("x", .13), seas=True, words="Value of all customer payments in the month")
H("wealth_assets", "Client investment assets", 4, "$", "higher", "wealth", "assets", amb=("x", .16), words="Client investments at month end")
H("wealth_inflow", "Net new investments", 4, "$", "higher", "wealth", "inflow - outflow", amb=("x", .10), words="Money invested - money withdrawn")
H("offer_lift", "Cross-sell lift over control", 4, "pts", "higher", "offers", "taken * 1.0", "offered", 100, ("+", .2), (1.2, .7), words="Take-up % of customers offered - take-up % of the control group")
H("card_applications", "Card applications", 5, "n", "higher", "credit_journey", "applications", amb=("x", .08), seas=True, where="product == 4", words="Card applications received")
H("card_approval", "Card approval rate", 5, "%", "higher", "credit_journey", "approved", "applications", 100, ("+", .8), (52, 46), where="product == 4", words="Passed every risk gate / applications")
H("card_auto", "Cards decided automatically", 5, "%", "higher", "credit_journey", "auto_approved + auto_declined", "auto_approved + auto_declined + referred", 100, ("+", 1), (75, 65), where="product == 4", words="Auto-approved + auto-declined / all decided at the scorecard gate")
H("loan_payouts", "Loans paid out", 6, "$", "higher", "credit_journey", "amount", amb=("x", .10), seas=True, where="product < 4", words="Value of home, auto, personal and SME loans paid out")
H("loan_conversion", "Loan application to payout", 6, "%", "higher", "credit_journey", "booked", "applications", 100, ("+", .8), (43, 38), where="product < 4", words="Paid out / applications")
H("loan_hours", "Hours, application to payout", 6, "h", "lower", "credit_journey", "hours_booked", "booked", 1, ("+", -2), (36, 48), where="product < 4", words="Average time from application to payout")
H("card_sales", "Card sales volume", 7, "$", "higher", "cards", "sales_volume", amb=("x", .14), seas=True, words="Spend on Kestriva cards in the month")
H("card_loss", "Card net charge-off rate", 7, "%", "lower", "credit_book", "charge_off - recovered", "average_balance", 1200, ("+", -.1), (3.2, 4.2), where="product == 4", words="(Charged off - recovered) x 12 / average card balances")
H("top_of_wallet", "Top-of-wallet cards", 7, "%", "higher", "cards", "top_of_wallet", "cards", 100, ("+", .8), (35, 28), words="Cards used as the customer's main card / all cards")
H("sc_gini", "Application scorecard strength (Gini)", 8, "%", "higher", "scorecards", "observed", where="scorecard == 0", amb=("+", .3), limit=(35, 30), calc=gini3, words="2 x area under the curve - 1, for loans and cards booked six months earlier, the latest 3 months pooled")
H("early_bad", "Early bad rate", 8, "%", "lower", "fairness", "bad", "observed", 100, ("+", -.1), (4.5, 5.5), words="Loans and cards 30+ days late within six months of booking / those booked six months earlier")
H("age_gap", "Approval gap across age bands", 8, "pts", "lower", "fairness", "approved", calc=age_gap, amb=("+", -.5), limit=(6, 9), words="Highest approval rate of the five age bands of people - the lowest")
H("past_due_30", "Loans 30+ days late", 9, "%", "lower", "credit_book", "balance_2 + balance_3 + balance_4", "balance", 100, ("+", -.03), (1.0, 1.5), words="Balances 30 or more days late / loans")
H("reserve_cover", "Reserves to loans", 9, "%", "band", "credit_book", "reserve", "balance", 100, ("+", .02), None, words="Expected-loss reserves / loans")
H("cure_rate", "Late accounts brought up to date", 10, "%", "higher", "collections", "cured", "accounts", 100, ("+", .8), (55, 48), words="Late accounts cured in the month / late accounts worked")
H("recoveries", "Recoveries after charge-off", 10, "$", "higher", "credit_book", "recovered", amb=("x", .10), words="Cash recovered on charged-off loans")
H("fraud_loss_bps", "Fraud and scam loss", 11, "bps", "lower", "fraud_rate", "loss", "value", 10000, ("+", -.4), (6.5, 9), words="Fraud, scam and mule losses / payment volume")
H("fraud_caught", "Application fraud caught", 11, "%", "higher", "credit_journey", "fraud_caught", "fraud_caught + fraud_missed", 100, ("+", 1.5), (75, 65), words="Fraud caught / (caught + missed)")
H("cases_on_time", "Cases closed on time", 11, "%", "higher", "cases", "closed - closed_late", "closed", 100, ("+", 1), (85, 78), words="Cases closed inside the target time / cases closed")
H("uptime", "Service uptime", 12, "%", "higher", "technology", "uptime_pct", "bank + 1", 1, ("+", .005), (99.9, 99.7), words="Minutes available / minutes in the month")
H("tech_cost", "Technology cost per customer", 12, "$u", "lower", "technology", "technology_cost", "customers", 1, ("x", .01), None, words="Technology cost in the month / customers")
H("ai_hours", "Hours saved by AI tools", 12, "n", "higher", "ai_tools", "hours_saved", amb=("x", .30), words="Hours saved across the five AI tools")
H("rotce", "Return on tangible equity", 13, "%", "higher", "balance_sheet", "net_income", "equity - intangibles", 1200, ("+", 1.2), (20, 15), words="Net income for the month x 12 / (equity - intangibles)")
H("tbv", "Tangible book value", 13, "$", "higher", "balance_sheet", "equity - intangibles", amb=("x", .08), words="Equity - intangibles at month end")


def load(mart):
    M = {f[:-7]: pd.read_csv(f"{mart}/{f}") for f in sorted(os.listdir(mart)) if f.endswith(".csv.gz")}
    a = M["accounts"]; q = M["market_conditions"][["month", "market", "rate"]]
    a = a.merge(q, on=["month", "market"]); a["rate_margin"] = (a.rate - a.rate_paid) * a.average_balance; M["accounts"] = a
    f = M["cases"].groupby(["month", "market"], as_index=False).loss.sum().merge(M["transactions"].groupby(["month", "market"], as_index=False).value.sum()); M["fraud_rate"] = f
    return M


def table(M, d):
    t = M[d["table"]]; return t.query(d["where"]) if d["where"] else t


def value(g, d):
    n = g.eval(d["num"]); v = n if d["den"] is None else n / g.eval(d["den"]).where(lambda x: x != 0)
    return v * d["scale"]


def series(M, d):
    """Actuals by scope. Every scope is worked out from summed numerators and denominators, never by averaging rates."""
    t = table(M, d).copy(); out = {}
    if d["calc"]:                                                    # a figure that is not a ratio of sums (Gini, a gap between groups): worked out from the rows of each scope
        f = d["calc"]
        out[("bank", 0)] = f(t)
        for k, x in t.groupby("region"): out[("region", int(k))] = f(x)
        return out
    def put(name, g): out[name] = value(g, d) - (100 * g.control_taken / g.control.where(g.control > 0) if d["key"] == "offer_lift" else 0)
    put(("bank", 0), t.groupby("month").sum(numeric_only=True))
    if "market" not in t and "region" in t:                          # tables kept by region only
        for k, x in t.groupby("region"): put(("region", int(k)), x.groupby("month").sum(numeric_only=True))
    if "market" in t:
        t["region"] = C.MREG[t.market]
        for lev in ("region", "market"):
            for k, x in t.groupby(lev): put((lev, int(k)), x.groupby("month").sum(numeric_only=True))
    if d["line"]:
        for k, x in t.groupby("line"): put(("line", int(k)), x.groupby("month").sum(numeric_only=True))
    return out


def sfac(months, on): return np.array([season(C.mindex(m)) if on else 1. for m in months])


def plan_for(a, months, d):
    """Yearly plan set each January from the December level (average of the last three months, season removed), so it never looks ahead."""
    s = sfac(months, d["seas"]); x = a / s; p = np.full(len(a), np.nan); p[0] = a[0]
    kind, amb = d["amb"]
    for i in range(1, len(a)):
        mo = int(months[i][5:]); y0 = i - mo                     # index of the December before
        j = max(y0, 0); base = np.nanmean(x[max(0, j - 2):j + 1]) if y0 >= 0 else x[0]
        p[i] = (base * (1 + amb * mo / 12) if kind == "x" else base + amb * mo / 12) * s[i]
    return p


def forecast(a, months, d, h=12):
    """Damped trend with the season put back; the range comes from how far the same method missed in the past."""
    s = sfac(months, d["seas"]); x = a / s; n = len(x)
    ph = .97 if d["amb"][0] == "x" and not d["seas"] else .88                # balances and volumes keep their trend longer than rates
    def fit(y, hh):
        l, b = np.mean(y[:3]), (y[min(5, len(y) - 1)] - y[0]) / max(min(5, len(y) - 1), 1)
        for v in y[1:]: l0 = l; l = .45 * v + .55 * (l + ph * b); b = .15 * (l - l0) + .85 * ph * b
        return l + b * np.cumsum(ph ** np.arange(1, hh + 1))
    f = fit(x, h); err = {k: [] for k in range(1, 7)}
    for o in range(10, n):
        g = fit(x[:o], 6)
        for k in range(1, 7):
            if o + k - 1 < n: err[k].append(x[o + k - 1] - g[k - 1])
    sd = np.array([np.sqrt(np.mean(np.square(err[k]))) for k in range(1, 7)]); sd = np.maximum.accumulate(sd); sd = np.concatenate([sd, sd[-1] * np.sqrt(np.arange(7, h + 1) / 6)])
    fm = [C.mname(C.mindex(months[-1]) + i) for i in range(1, h + 1)]; sf = sfac(fm, d["seas"])
    return fm, f * sf, (f - 1.28 * sd) * sf, (f + 1.28 * sd) * sf


def year_end(a, months, d):
    """Will we hit the year? Actual months so far plus the forecast for the rest, against the full-year plan.
    The chance comes from the forecast range, read as a normal spread. Only for figures that add up over months."""
    y = months[-1][:4]; mo = int(months[-1][5:]); left = 12 - mo; n = len(a); ext = list(months) + [C.mname(C.mindex(months[-1]) + i) for i in range(1, left + 1)]
    p = plan_for(np.concatenate([a, np.full(left, np.nan)]), ext, d); now = [i for i, m in enumerate(ext) if m[:4] == y]
    done = float(np.sum([a[i] for i in now if i < n])); plan = float(np.sum([p[i] for i in now])); plan_ytd = float(np.sum([p[i] for i in now if i < n])); sd = 0.
    if left: _, f, lo, hi = forecast(a, months, d); done_f = float(np.sum(f[:left])); sd = float(np.sum(hi[:left] - lo[:left])) / 2.56
    else: done_f = 0.
    z = (done + done_f - plan) / max(sd, 1e-9 * max(abs(plan), 1)); ch = .5 * (1 + math.erf(max(-9, min(9, z)) / math.sqrt(2)))
    return dict(year=int(y), months_done=mo, actual=done, plan_to_date=plan_ytd, plan=plan, expected=done + done_f, chance=round(100 * ch, 1))


def status(a, p, d):
    if d["better"] == "band" or not np.isfinite(p): return "green"
    gap = (a - p) / max(abs(p), 1e-9) * (1 if d["better"] == "higher" else -1); lim = d["limit"]
    s = "green" if gap >= -.01 else "amber" if gap >= -.06 else "red"
    if lim:
        up = d["better"] == "higher"; inside = a >= lim[0] if up else a <= lim[0]; breach = a < lim[1] if up else a > lim[1]
        if breach: s = "red"
        elif inside and s == "red": s = "amber"                     # behind plan but inside appetite
        elif not inside and s == "green": s = "amber"               # on plan but outside appetite
    return s


def build(mart="mart", out="out"):
    M = load(mart); rows, frows, head = [], [], []
    for d in D:
        for (lev, k), a in series(M, d).items():
            months = list(a.index); v = a.to_numpy(dtype=float); known = np.isfinite(v)                # figures that need an outcome six months on start late; the gap is filled only to fit plan and forecast
            if not known.all(): v = pd.Series(v).interpolate(limit_direction="both").to_numpy()
            p = plan_for(v, months, d)
            for i, m in enumerate(months):                                   # no plan for a year whose December level was not yet known
                y0 = i - int(m[5:])
                if not known[max(y0, 0)]: p[i] = np.nan
            fm, f, lo, hi = forecast(v, months, d)
            if d["unit"] == "%" and d["key"] not in ("roe", "lcr", "credit_cost_bps"): hi = np.minimum(hi, 100); f = np.minimum(f, 100)
            rows += [(m, d["key"], lev, k, x if ok else np.nan, y) for m, x, y, ok in zip(months, v, p, known)]; frows += [(m, d["key"], lev, k, *z) for m, *z in zip(fm, f, lo, hi)]
            if lev == "bank":
                miss = [status(v[i], p[i], d) != "green" for i in (-2, -1)]
                head.append(dict(key=d["key"], label=d["label"], tab=d["tab"], unit=d["unit"], better=d["better"], formula=d["words"], month=months[-1], actual=round(v[-1], 5), plan=round(p[-1], 5),
                                 target=None if d["limit"] is None else d["limit"][0], warn=None if d["limit"] is None else d["limit"][1], last_year=round(v[-13], 5) if len(v) > 12 else None, forecast_12m=round(f[-1], 5), low=round(lo[-1], 5), high=round(hi[-1], 5), status=status(v[-1], p[-1], d), two_month_miss=all(miss)))
    # a ratio target exists only where appetite sets one; volumes use the year-end plan as the target
    for h in head:
        if h["target"] is None: h["target"] = h["plan"]; h["target_basis"] = "plan"
        else: h["target_basis"] = "appetite"
    os.makedirs(out, exist_ok=True); gz = dict(method="gzip", mtime=0)
    A = pd.DataFrame(rows, columns=["month", "metric", "level", "id", "actual", "plan"]); F = pd.DataFrame(frows, columns=["month", "metric", "level", "id", "forecast", "low", "high"])
    A.round(5).to_csv(f"{out}/headlines.csv.gz", index=False, compression=gz); F.round(5).to_csv(f"{out}/forecast.csv.gz", index=False, compression=gz)
    lines = [dict(line=n, roe_target=t, roe=round(float(A.query("metric=='roe' and level=='line' and id==@i").actual.iloc[-1]), 2)) for i, (n, t) in enumerate(zip(C.LINES, C.ROE_TARGET))]
    json.dump(dict(month=C.LAST, headlines=head, lines=lines), open(f"{out}/headlines.json", "w"), indent=1, ensure_ascii=False)
    return A, F, head


if __name__ == "__main__":
    _, _, head = build(*sys.argv[1:3])
    for h in head: print(f"{h['tab']:>2} {h['label']:<34}{h['actual']:>18,.2f}{h['plan']:>18,.2f}{str(h['target'])[:9]:>11}{h['forecast_12m']:>18,.2f}  [{h['low']:,.2f} .. {h['high']:,.2f}] {h['status']}{' *2m' if h['two_month_miss'] else ''}")
