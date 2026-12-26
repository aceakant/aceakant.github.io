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
TAB2 = ["joined", "join_conversion", "digital_active", "main_bank", "nps", "complaints", "customers"]; TAB3 = ["deposits", "deposit_margin", "money_kept", "payment_volume"]; TAB4 = ["wealth_assets", "wealth_inflow", "offer_lift"]; TAB5 = ["card_applications", "card_approval", "card_auto"]; TAB6 = ["loan_payouts", "loan_conversion", "loan_hours"]; TAB7 = ["card_sales", "card_loss", "top_of_wallet"]; TAB8 = ["sc_gini", "early_bad", "age_gap"]; TAB9 = ["credit_cost_bps", "past_due_30", "reserve_cover"]; TAB10 = ["cure_rate", "recoveries"]; TAB11 = ["fraud_loss_bps", "fraud_caught", "cases_on_time"]; TAB12 = ["uptime", "tech_cost", "ai_hours"]
TAB13 = ["revenue", "net_income", "cost_income", "rotce", "tbv", "roe", "cet1"]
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


def headline_block(keys, A, F, lines=False):
    """Actual, plan, status and forecast for the bank, each region and each market (and each business line if asked), straight from out/."""
    S, ST, FC = {}, {}, {}; code = dict(bank="b", region="r", market="m", **(dict(line="l") if lines else {})); live = C.LIVE_MONTHS; FG = {i: g for i, g in F[F.metric.isin(keys)].groupby(["metric", "level", "id"])}
    for (k, lev, i), g in A[A.metric.isin(keys) & A.level.isin(list(code))].groupby(["metric", "level", "id"]):
        u = DEF[k]["unit"]; sc = "b" if lev == "bank" else f"{code[lev]}{i}"; f = FG[(k, lev, i)]
        S.setdefault(k, {})[sc] = [lst(g.actual.tail(live), u), lst(g.plan.tail(live), u)]; ST.setdefault(k, {})[sc] = X.status(g.actual.iloc[-1], g.plan.iloc[-1], DEF[k]); FC.setdefault(k, {})[sc] = [lst(f[c], u) for c in ("forecast", "low", "high")]
    return dict(series=S, status=ST, forecast=FC)


def grid(df, dims, sizes, cols, months=None):
    """{column: [month][cell]} as whole numbers, cells in the order of dims."""
    months = months or live_months(); d = df[df.month.isin(months)]; at = {m: k for k, m in enumerate(months)}; i = (d.month.map(at).to_numpy(), *[d[x].to_numpy() for x in dims]); o = {}
    for c in cols: x = np.zeros((len(months), *sizes)); np.add.at(x, i, d[c].to_numpy(float)); o[c] = x
    return o


def live_months(): return [C.mname(t) for t in range(C.T)][-C.LIVE_MONTHS:]
def whole(x): return np.round(x).astype(int).reshape(x.shape[0], -1).tolist()


CUBE = ["started", "documents_passed", "ekyc_passed", "checks_passed", "joined", "funded", "customers", "left", "digital_active", "mobile_active", "main_bank", "complaints", "nps_answers", "promoters", "detractors"]


def tab2(M, A, F):
    """Customers and channels. cube: latest month, same month a year ago, latest 12 months, the 12 months before."""
    n3 = (C.NM, len(C.SEGMENTS), len(C.CHANNELS)); g = grid(M["customers"], ["market", "segment", "channel"], n3, CUBE); cube = {c: whole(np.stack([x[-1], x[-13], x[-12:].sum(0), x[-24:-12].sum(0)])) for c, x in g.items()}
    by_channel = whole(g["joined"].sum(2)); b = grid(M["branches"], ["market"], (C.NM,), ["branches", "staff", "visits", "branch_sales", "digital_sales", "all_sales", "cost", "customers_in_reach"])
    P = grid(M["profit"], ["market"], (C.NM,), ["revenue", "operating_cost", "marketing_cost", "credit_cost"]); a = M["accounts"]; cur = grid(a[a.acct.isin([0, 4])], ["market"], (C.NM,), ["opened", "closed"])
    econ = dict(revenue=P["revenue"], service=P["operating_cost"] - P["marketing_cost"], marketing=P["marketing_cost"], credit=P["credit_cost"], customers=g["customers"].sum((2, 3)), joined=g["joined"].sum((2, 3)))
    # joining groups of six months that fall inside the window: 5 = the first, see cohorts in generate.py. Average margin per customer, the cost to win them, and how many are still here
    k = grid(M["cohorts"], ["cohort"], (int(M["cohorts"].cohort.max()) + 1,), ["joined", "customers", "main_bank"]); lm = live_months(); E = {c: x.sum(1) for c, x in econ.items()}; margin = (E["revenue"] - E["service"] - E["credit"]) / E["customers"]; co = []
    for c in range(5, k["joined"].shape[1]):
        ix = [t for t in range(len(lm)) if k["joined"][t, c] > 0]
        if not ix: continue
        s = ix[0]; end = min(s + 6, len(lm)); win = np.array([E["marketing"][t] if t < end else 0. for t in ix]).cumsum(); earn = np.array([k["customers"][t, c] * margin[t] for t in ix]).cumsum(); j = k["joined"][ix, c]
        co.append(dict(start=lm[s], end=lm[end - 1], joined=int(j[-1]), here=lst(100 * k["customers"][ix, c] / j, "%"), main=lst(100 * k["main_bank"][ix, c] / k["customers"][ix, c], "%"), net=lst((earn - win) / j[-1], "u"), win=num(win[-1] / j[-1], "u"), earned=num(earn[-1] / j[-1], "u")))
    save("tab2", dict(headline_block(TAB2, A, F), cube=cube, periods=[lm[-1], lm[-13], f"{lm[-12]}:{lm[-1]}", f"{lm[-24]}:{lm[-13]}"], joined_by_channel=by_channel, branch={c: whole(x) for c, x in b.items()}, current={c: whole(x) for c, x in cur.items()},
                      mobile=whole(g["mobile_active"].sum((2, 3))), digital=whole(g["digital_active"].sum((2, 3))), econ={c: whole(x) for c, x in econ.items()}, cohorts=co))


def tab3(M, A, F):
    """Accounts, payments and FX."""
    a = M["accounts"].copy(); a["rate_w"] = a.rate * a.average_balance; a["rival_w"] = a.rate_rivals * a.average_balance; a["paid_w"] = a.rate_paid * a.average_balance; nt, nc = len(C.TXTYPE), len(C.TXCH)
    acc = {c: whole(x / (100 if c.endswith("_w") else 1)) for c, x in grid(a, ["market", "acct"], (C.NM, len(C.ACCT)), ["accounts", "balance", "average_balance", "rate_w", "rival_w", "paid_w", "quiet", "opened", "closed", "insured_balance", "top1pct_balance", "stress_outflow_30d", "money_moved", "money_kept"]).items()}
    x = grid(M["transactions"], ["market", "txtype", "txch"], (C.NM, nt, nc), ["count", "value"]); lm = live_months()
    h = grid(M["transactions_hour"], ["region", "weekday", "hour"], (5, 7, 24), ["count"])["count"]; c = M["cases"]; sc = grid(c[c.case == 2], ["market"], (C.NM,), ["opened", "confirmed", "amount", "loss"]); pi = grid(M["payment_income"], ["market"], (C.NM,), ["fx_value", "fx_income", "transfer_value", "transfer_income"])
    s = M["transaction_stream"]; q = s[(s.txtype == 6) & (s.market != s.to_market) & s.month.isin(lm[-12:])]; cor = np.zeros((C.NM, C.NM)); np.add.at(cor, (q.market, q.to_market), q.amount)
    z = s[s.month == lm[-1]].head(6000); minute = np.random.default_rng([C.SEED, 901]).integers(0, 60, len(z)); dots = np.column_stack([z.hour * 60 + minute, z.market, z.txtype, z.txch, z.segment]); o = np.argsort(dots[:, 0], kind="stable"); b = M["balance_sheet"].iloc[-1]
    save("tab3", dict(headline_block(TAB3, A, F), accts=C.ACCT, types=C.TXTYPE, txch=C.TXCH, acc=acc, pay_value=whole(x["value"].sum(3)), pay_count=whole(x["count"].sum(3)), pay_channel=whole(x["count"].sum(2)), flow={k: whole(x[k][[-1]])[0] for k in ("count", "value")},
                      hours=[whole(h[[-1]])[0], whole(h[[-13]])[0]], scams={k: whole(v) for k, v in sc.items()}, fx={k: whole(v) for k, v in pi.items()}, cross=whole(x["value"][:, :, 6].sum(2)), corridors=np.round(cor).astype(int).tolist(), corridor_rows=int(len(q)),
                      stream=dots[o].tolist(), stream_amount=lst(z.amount.to_numpy()[o], "u"), liquid=dict(assets=num(b.liquid_assets, "$"), other_out=num(b.outflow_30d - M["accounts"][M["accounts"].month == lm[-1]].stress_outflow_30d.sum(), "$"), inflow=num(b.inflow_30d, "$"))))


def tab4(M, A, F):
    """Premium, wealth and cross-sell. held: customers by market, segment and the set of product families they hold (bits: everyday account, premium account, card, loan, investments)."""
    lm = live_months(); h = M["products_held"]; H = grid(h, ["market", "segment", "held"], (C.NM, 5, 32), ["customers"])["customers"]; bits = (np.arange(32)[:, None] >> np.arange(5)) & 1
    a = M["accounts"].copy(); a["rate_w"] = a.rate * a.average_balance / 100; a["paid_w"] = a.rate_paid * a.average_balance / 100; a = a[a.acct < 4]
    acc = {k: whole(x) for k, x in grid(a, ["market", "acct"], (C.NM, 4), ["accounts", "opened", "closed", "upgraded_in", "upgraded_out", "balance", "fees", "rate_w", "paid_w"]).items()}
    w = {k: whole(x) for k, x in grid(M["wealth"], ["market", "advised"], (C.NM, 2), ["accounts", "opened", "closed", "first_time", "opening_assets", "market_move", "inflow", "outflow", "assets", "fees", "advisors"]).items()}
    seg = {k: whole(x) for k, x in grid(M["wealth_segment"], ["market", "segment"], (C.NM, 3), ["accounts", "opened", "first_time", "assets"]).items()}
    ready = {k: whole(x) for k, x in grid(M["premium_ready"], ["market", "acct"], (C.NM, 3), ["accounts", "balance"]).items()}; pool = {k: whole(x) for k, x in grid(M["investor_pool"], ["market", "segment"], (C.NM, 3), ["customers", "balance"]).items()}
    cols = ["offered", "opened", "taken", "control", "control_taken", "value"]; o = {k: whole(np.stack([x[-12:].sum(0), x[-24:-12].sum(0)])) for k, x in grid(M["offers_segment"], ["market", "offer", "segment"], (C.NM, 6, 5), cols).items()}
    om = {k: whole(x) for k, x in grid(M["offers"], ["market", "offer"], (C.NM, 6), ["offered", "taken", "control", "control_taken"]).items()}; i = C.LINES.index("Wealth Management"); L = A[(A.level == "line") & (A.id == i)]
    line = {k: [lst(L[L.metric == k][c].tail(C.LIVE_MONTHS), DEF[k]["unit"]) for c in ("actual", "plan")] for k in ("roe", "revenue", "net_income", "cost_income")}; t = M["ai_tools"]; t = t[(t.aitool == 2) & t.month.isin(lm)]
    save("tab4", dict(headline_block(TAB4, A, F), families=["Everyday account", "Premium account", "Credit card", "Loan", "Investments"], offers=C.OFFERS, accts=C.ACCT[:4], held=whole(H[[-1, -13]]), family=whole(np.einsum("tmsh,hf->tmf", H, bits)), customers=whole(H.sum((2, 3))), acc=acc, wealth=w, wseg=seg, ready=ready, pool=pool,
                      offer=o, offer_month=om, line=line, line_target=C.ROE_TARGET[i], model=dict(uses=lst(t.uses, "n"), accuracy=lst(t.accuracy_pct, "%"), cost=lst(t.run_cost, "$"), hours=lst(t.hours_saved, "n"))))


PASS = [f"passed_{g}" for g in range(1, 11)]; HRS = [f"hours_{g}" for g in range(1, 11)]
ROUTES = ["thin_checked", "thin_passed", "auto_approved", "auto_declined", "referred", "referred_approved", "ai_documents", "approved", "booked", "fraud_attempts", "fraud_caught", "fraud_missed", "fraud_false_stop"]


def tab5(M, A, F):
    """Card acquisition journey. Pairs hold the latest 12 months and the 12 months before; cells run market, channel, segment."""
    two = lambda x: whole(np.stack([x[-12:].sum(0), x[-24:-12].sum(0)])); J = M["card_journey"]; n3 = (C.NM, 6, 3); every = ["applications", *PASS, *HRS, *ROUTES, "thin_booked", "limits", "observed", "late", "thin_observed", "thin_late", "referred_observed", "referred_late"]
    g = grid(J, ["market", "channel", "segment"], n3, every); cube = {k: two(x) for k, x in g.items()}; month = {k: whole(g[k].sum(3)) for k in ["applications", *PASS, *ROUTES]}
    cost = two(grid(M["card_cost"], ["market", "channel", "gate"], (C.NM, 6, 11), ["cost"])["cost"]); v = grid(M["card_speed"], ["market", "channel", "route", "speed"], (C.NM, 6, 3, 6), ["cards", "hours"]); lm = live_months()
    desk = {k: whole(x) for k, x in grid(M["card_desk"], ["market", "with_ai"], (C.NM, 2), ["referred", "approved", "hours", "fraud", "fraud_caught", "observed", "late"]).items()}; tier = {k: two(x) for k, x in grid(M["card_offer"], ["market", "tier"], (C.NM, 3), ["offered", "accepted", "activated", "limit_offered", "limit_accepted"]).items()}
    m = M["score_matrix"]; m = m[(m.card == 1) & m.month.isin(lm[-12:])].groupby(["bureau_band", "application_band"])[["scored", "approved", "observed", "bad"]].sum().reindex(pd.MultiIndex.from_product([range(6), range(5)]), fill_value=0)
    q = grid(M["market_conditions"], ["market"], (C.NM,), ["rate", "price_gap"]); from generate import SPREAD; price = q["rate"] * .55 + C.RATE0 * .45 + SPREAD[4]      # the card rate charged, as in generate.book_step
    i = C.LINES.index("Card Services"); opx = M["profit"]; opx = opx[(opx.line == i) & opx.month.isin(lm[-12:])].operating_cost.sum()
    save("tab5", dict(headline_block(TAB5, A, F), tiers=C.TIERS, cube=cube, month=month, cost=cost, card_cost_base=num(opx, "$"), speed=two(v["cards"]), speed_hours=two(v["hours"].sum(4)), desk=desk, tier=tier, matrix={k: [int(x) for x in m[k]] for k in m}, price=[lst(r, "%") for r in price], price_gap=[lst(r, "%") for r in q["price_gap"]]))


KIND = [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2), (2, 0), (2, 1), (2, 2), (3, 3), (3, 4)]     # (loan, segment): people borrow home, auto and personal loans, businesses the fourth


def tab6(M, A, F):
    """Loan journeys. Pairs hold the latest 12 months and the 12 months before. Cube cells run market, channel, kind (KIND); time at a gate is in minutes; month cells run market, loan, channel."""
    two = lambda x: whole(np.stack([x[-12:].sum(0), x[-24:-12].sum(0)])); J = M["loan_journey"].copy(); J["kind"] = J["product"] * 3 + J.segment - (J["product"] == 3) * 3; n = (C.NM, 6, len(KIND)); lm = live_months(); lt = lm[-12:]
    for i, h in enumerate(HRS): J[f"mins_{i + 1}"] = J[h] * 60
    cols = ["applications", *PASS, *[f"mins_{g}" for g in range(1, 11)], *[c for c in ROUTES if c not in ("approved", "booked")], "thin_booked", "amount", "amount_offered", "amount_accepted", "observed", "late", "thin_observed", "thin_late"]
    cube = {k: two(x) for k, x in grid(J, ["market", "channel", "kind"], n, cols).items()}; n3 = (C.NM, 4, 6); month = {k: whole(x) for k, x in grid(J, ["market", "product", "channel"], n3, ["applications", "approved", "booked", "amount", "referred", "ai_documents", "auto_approved", "auto_declined"]).items()}
    month.update({k[6:]: whole(x) for k, x in grid(M["loan_time"], ["market", "product", "channel"], n3, ["hours_checks", "hours_underwriter", "hours_offer", "hours_payout"]).items()}); d = grid(M["loan_desk"], ["market", "product", "with_ai"], (C.NM, 4, 2), ["referred", "approved", "hours", "fraud", "fraud_caught", "observed", "late"])
    q = grid(M["market_conditions"], ["market"], (C.NM,), ["rate", "price_gap"]); from generate import SPREAD; price = q["rate"] * .55 + C.RATE0 * .45                                                     # add SPREAD for the rate of each loan, as in generate.book_step
    save("tab6", dict(headline_block(TAB6, A, F), cube=cube, month=month, cost=two(grid(M["loan_cost"], ["market", "product", "channel", "gate"], (*n3, 11), ["cost"])["cost"]), speed=two(grid(M["loan_speed"], ["market", "product", "channel", "speed"], (*n3, 6), ["loans"])["loans"]),
                      desk={k: two(x) for k, x in d.items()}, ltv={k: two(x) for k, x in grid(M["home_ltv"], ["market", "ltv_band"], (C.NM, 5), ["loans", "amount"]).items()}, spread=[float(x) for x in SPREAD[:4]], price=[lst(r, "%") for r in price], price_gap=[lst(r, "%") for r in q["price_gap"]]))


def tab7(M, A, F):
    """Cards and connected commerce. cards: [month][market*3+tier]; book (the card part of the credit book) and commerce: [month][market]; line: [month][market*2+k], k 0 Card Services, 1 Connected Commerce."""
    lm = live_months(); n3 = (C.NM, 3); CC = ["cards", "opened", "active", "top_of_wallet", "revolvers", "sales_volume", "balance", "limits", "limit_increases", "limit_added", "interest", "interchange", "rewards", "card_fees", "instalment_volume", "charge_off", "past_due_30"]
    cards = {k: whole(x) for k, x in grid(M["cards"], ["market", "tier"], n3, CC).items()}; b = M["credit_book"]; b = b[b["product"] == 4].copy(); b["late"] = b.balance_2 + b.balance_3 + b.balance_4
    book = {k: whole(x) for k, x in grid(b, ["market"], (C.NM,), ["balance", "average_balance", "interest", "charge_off", "recovered", "reserve_build", "late"]).items()}
    P = M["profit"]; P = P[P.line.isin([2, 3])].copy(); P["k"] = P.line - 2; line = {k: whole(x) for k, x in grid(P, ["market", "k"], (C.NM, 2), ["net_interest_income", "fee_income", "revenue", "people_cost", "technology_cost", "marketing_cost", "other_cost", "fraud_loss", "operating_cost", "credit_cost", "tax", "net_income", "equity"]).items()}
    com = {k: whole(x) for k, x in grid(M["commerce"], ["market"], (C.NM,), ["card_sales", "travel_bookings", "offer_sales", "rewards_spent", "revenue"]).items()}
    two = lambda x: whole(np.stack([x[-12:].sum(0), x[-24:-12].sum(0)])); J = M["card_journey"]; win = dict(cost=two(grid(M["card_cost"], ["market"], (C.NM,), ["cost"])["cost"]), booked=two(grid(J, ["market"], (C.NM,), ["booked"])["booked"]))
    res = {}
    for j, nm in enumerate(("Card Services", "Connected Commerce")):
        i = C.LINES.index(nm); L = A[(A.level == "line") & (A.id == i)]; res[nm] = dict(target=C.ROE_TARGET[i], **{k: [lst(L[L.metric == k][c].tail(C.LIVE_MONTHS), DEF[k]["unit"]) for c in ("actual", "plan")] for k in ("roe", "revenue", "net_income", "cost_income")})
    q = grid(M["market_conditions"], ["market"], (C.NM,), ["rate"])
    save("tab7", dict(headline_block(TAB7, A, F), tiers=C.TIERS, cards=cards, book=book, line=line, commerce=com, win=win, results=res, rate=[lst(r, "%") for r in q["rate"]], instalment_fee=.035, instalment_share=.045))


def ks(g):
    """Largest gap between the share of bad and the share of good loans at or below a band, in %."""
    x = g.groupby("band")[["observed", "bad"]].sum().reindex(range(10), fill_value=0); b = x.bad.to_numpy(float); gd = x.observed.to_numpy(float) - b
    return np.nan if b.sum() <= 0 or gd.sum() <= 0 else 100 * float(np.max(np.abs(np.cumsum(b) / b.sum() - np.cumsum(gd) / gd.sum())))


def psi(now, ref):
    """Population stability index of the band mix against the reference mix (the first six months)."""
    a = np.maximum(now / max(now.sum(), 1), 1e-4); r = np.maximum(ref / max(ref.sum(), 1), 1e-4); return float(np.sum((a - r) * np.log(a / r)))


def infer(m):
    """Reject inference for the two-score matrix: a logistic fit, bad odds = bureau band effect x application band effect, on the cells with a known outcome.
    It gives a bad rate for every cell, including cells where nobody was approved. Newton steps with a small ridge so empty rows stay finite."""
    R, Cc = 6, 5; X = np.zeros((R * Cc, 1 + R - 1 + Cc - 1)); X[:, 0] = 1
    for i in range(R):
        for j in range(Cc):
            k = i * Cc + j
            if i: X[k, i] = 1
            if j: X[k, R - 1 + j] = 1
    n = m.observed.to_numpy(float); y = m.bad.to_numpy(float); w = np.zeros(X.shape[1])
    for _ in range(60):
        p = 1 / (1 + np.exp(-X @ w)); g = X.T @ (y - n * p) - 1e-3 * w; Hs = X.T @ (X * (n * p * (1 - p))[:, None]) + 1e-3 * np.eye(len(w)); w = w + np.linalg.solve(Hs, g)
    return 1 / (1 + np.exp(-X @ w))


def tab8(M, A, F):
    """Scorecards and cut-offs. sc: [month][region*60+scorecard*10+band]; fair: [month][region*12+card*6+age]; mx: [month][card*30+bureau_band*5+application_band].
    stats: Gini and KS (the latest 3 months of known outcomes pooled, as the headline) and PSI against the first six months, by scorecard and scope."""
    lm = live_months(); S = M["scorecards"]; Fa = M["fairness"]; Mx = M["score_matrix"]
    sc = {k: whole(x) for k, x in grid(S, ["region", "scorecard", "band"], (len(C.REGIONS), 6, 10), ["scored", "observed", "bad"]).items()}
    fair = {k: whole(x) for k, x in grid(Fa, ["region", "card", "age"], (len(C.REGIONS), 2, 6), ["decided", "approved", "auto_approved", "observed", "bad"]).items()}
    mx = {k: whole(x) for k, x in grid(Mx, ["card", "bureau_band", "application_band"], (2, 6, 5), ["scored", "approved", "observed", "bad"]).items()}
    stats = {}
    for c in range(6):
        for sc_, t in [("b", S[S.scorecard == c])] + [(f"r{r}", S[(S.scorecard == c) & (S.region == r)]) for r in range(len(C.REGIONS))]:
            g = X.gini3(t); q = [ks(t[t.month.isin(lm[max(0, i - 2):i + 1])]) for i in range(len(lm))]
            mix = t.pivot_table(index="month", columns="band", values="scored", aggfunc="sum").reindex(index=lm, columns=range(10), fill_value=0).fillna(0).to_numpy(float); ref = mix[:6].sum(0)
            known = [m for m in lm if t[t.month == m].observed.sum() > 0][:6]                                   # the first six months with known outcomes, pooled: the yardstick for "weaker since"
            stats.setdefault(str(c), {})[sc_] = dict(gini=lst(g.reindex(lm).to_numpy(), "%"), ks=lst(q, "%"), psi=[round(psi(x, ref), 4) for x in mix], gini_first=num(X.gini(t[t.month.isin(known)]), "%"), first=known)
    last = Mx[Mx.month.isin(lm[-12:])].groupby(["card", "bureau_band", "application_band"])[["scored", "approved", "observed", "bad"]].sum().reindex(pd.MultiIndex.from_product([range(2), range(6), range(5)]), fill_value=0)
    inf = {str(c): [round(float(v), 5) for v in infer(last.loc[c])] for c in range(2)}
    save("tab8", dict(headline_block(TAB8, A, F), scorecards=C.SCORECARDS, ages=C.AGE, sc=sc, fair=fair, mx=mx, stats=stats, infer=inf, ref_months=lm[:6]))


BOOK = ["loans", "balance", "average_balance", "interest", *[f"{a}_{k}" for a in ("balance", "loans", "rolled_in", "cured") for k in range(1, 5)], "charged_off", "charge_off", "recovered", "closed", "stage1", "stage2", "stage3", "reserve_1", "reserve_2", "reserve_3", "reserve", "reserve_build", "hardship"]


def tab9(M, A, F):
    """Portfolio and credit cost. book: [month][market*5+product]. vint: [booked month][months on book][region*5+product], None where the month is not reached yet.
    prod: headline formulas worked out for each product, bank and region (same functions as metrics.py, finer split): [actual, plan] and status. health: behaviour bands of live loans and cards, [month][region*10+band]."""
    lm = live_months(); b = {k: whole(x) for k, x in grid(M["credit_book"], ["market", "product"], (C.NM, 5), BOOK).items()}
    v = M["vintages"]; at = {m: k for k, m in enumerate(lm)}; v = v[v.month.isin(lm)].copy(); v["t"] = v.month.map(at); v["age"] = v.t - v.booked_month; n = len(lm); vint = {}
    for c in ("loans", "ever30", "ever60", "charged_off", "original"):
        x = np.full((n, n, 25), np.nan); y = np.zeros((n, n, 25)); np.add.at(y, (v.booked_month.to_numpy(), v.age.to_numpy(), (v.region * 5 + v["product"]).to_numpy()), v[c].to_numpy(float))
        for bm in range(n): x[bm, :n - bm] = y[bm, :n - bm]
        vint[c] = [[None if np.isnan(r[0]) else [int(round(z)) for z in r] for r in x[bm]] for bm in range(n)]
    t = M["credit_book"].copy(); t["region"] = C.MREG[t.market]; prod = {}
    for k in TAB9:
        d = DEF[k]; bank = X.value(t.groupby("month").sum(numeric_only=True), d); kind, amb = d["amb"]
        if kind == "+": d = dict(d, amb=("x", amb / float(bank.loc[C.mname(C.T - 12)])))     # the bank's yearly ambition in points, as a share of the bank's level last December, so a small product is not asked for the bank's points
        for pr in range(5):
            for sc, g in [("", t[t["product"] == pr])] + [(f"r{r}", t[(t["product"] == pr) & (t.region == r)]) for r in range(len(C.REGIONS))]:
                g = g.groupby("month").sum(numeric_only=True); a = X.value(g, d); months = list(a.index); a = a.to_numpy(float); p = X.plan_for(a, months, d)
                prod.setdefault(k, {})[f"p{pr}{sc}"] = [lst(a[-C.LIVE_MONTHS:], "%"), lst(p[-C.LIVE_MONTHS:], "%"), X.status(a[-1], p[-1], dict(d, limit=None))]          # against its own plan: the bank's appetite limits are not set by product
    q = grid(M["market_conditions"], ["market"], (C.NM,), ["unemployment", "arrears_pressure"]); s = M["scorecards"]; s = s[s.scorecard == 4]
    hb = whole(grid(s, ["region", "band"], (len(C.REGIONS), 10), ["scored"])["scored"]); P = M["profit"]; P = P[P.line.isin(sorted(set(C.PLINE)))]
    line = {k: whole(x) for k, x in grid(P, ["market", "line"], (C.NM, 8), ["net_charge_off", "reserve_build", "credit_cost"]).items()}
    save("tab9", dict(headline_block(TAB9, A, F), products=C.PRODUCTS, pline=C.PLINE, book=b, vint=vint, prod=prod, unemployment=[lst(r, "%") for r in q["unemployment"]], pressure=[lst(r, "%") for r in q["arrears_pressure"]], health=hb, line=line))


def tab10(M, A, F):
    """Collections and recoveries. col: [month][market*4+bucket] (accounts late at the start of the month, by how late). book: [month][market*5+product]. team: [month][region]; cases: [month][market]."""
    lm = live_months(); col = {k: whole(x) for k, x in grid(M["collections"], ["market", "bucket"], (C.NM, 4), ["accounts", "contacted", "promised", "kept", "cured", "balance", "cured_balance", "cost", "hardship_plans"]).items()}
    bk = {k: whole(x) for k, x in grid(M["credit_book"], ["market", "product"], (C.NM, 5), ["loans", "balance", *[f"{a}_{k}" for a in ("balance", "loans", "rolled_in") for k in range(1, 5)], "charged_off", "charge_off", "recovered", "hardship"]).items()}
    tm = M["teams"]; tm = tm[tm.team == C.TEAMS.index("Collections")].copy(); tm["on_time_w"] = tm.on_time_pct * tm.work_items / 100; team = {k: whole(x) for k, x in grid(tm, ["region"], (len(C.REGIONS),), ["work_items", "work_hours", "capacity_hours", "staff", "on_time_w"]).items()}
    cs = M["cases"]; cs = cs[cs["case"] == C.CASES.index("Collections")]; cases = {k: whole(x) for k, x in grid(cs, ["market"], (C.NM,), ["opened", "closed", "waiting", "days_to_close", "closed_late", "amount"]).items()}
    ai = M["ai_tools"]; ai = ai[(ai.aitool == C.AITOOLS.index("Contact-time optimiser"))].set_index("month").reindex(lm)
    save("tab10", dict(headline_block(TAB10, A, F), buckets=C.BUCKETS, products=C.PRODUCTS, col=col, book=bk, team=team, cases=cases, ai={k: [None if not np.isfinite(x) else round(float(x), 2) for x in ai[k]] for k in ("uses", "hours_saved", "accuracy_pct", "value", "run_cost")}))


def tab11(M, A, F):
    """Fraud, financial crime and compliance. cases: [month][market*8+case]. app: [month][market*5*6 + product*6 + channel] (applications and fraud at the gates). tx: [month][market*8+txtype].
    line: fraud losses by business line [month][market*8+line]. audit: [month][region*6+area]. team: Financial crime team [month][region]. ai: the AI investigator data assistant."""
    cs = {k: whole(x) for k, x in grid(M["cases"], ["market", "case"], (C.NM, 8), ["opened", "confirmed", "closed", "waiting", "days_to_close", "closed_late", "amount", "loss"]).items()}
    app = {k: whole(x) for k, x in grid(M["credit_journey"], ["market", "product", "channel"], (C.NM, 5, 6), ["applications", "fraud_attempts", "fraud_caught", "fraud_missed", "fraud_false_stop"]).items()}
    tx = {k: whole(x) for k, x in grid(M["transactions"], ["market", "txtype"], (C.NM, 8), ["count", "value"]).items()}
    line = whole(grid(M["profit"], ["market", "line"], (C.NM, 8), ["fraud_loss"])["fraud_loss"])
    au = {k: whole(x) for k, x in grid(M["audit"], ["region", "audit"], (len(C.REGIONS), 6), ["raised_high", "raised_medium", "raised_low", "closed", "closed_late", "open", "open_high", "overdue", "opened_before", "months_open"]).items()}
    tm = M["teams"]; tm = tm[tm.team == C.TEAMS.index("Financial crime")].copy(); tm["on_time_w"] = tm.on_time_pct * tm.work_items / 100; team = {k: whole(x) for k, x in grid(tm, ["region"], (len(C.REGIONS),), ["work_items", "work_hours", "capacity_hours", "staff", "on_time_w"]).items()}
    ai = M["ai_tools"]; ai = ai[ai.aitool == C.AITOOLS.index("AI investigator data assistant")].set_index("month").reindex(live_months())
    pr = grid(M["market_conditions"], ["market"], (C.NM,), ["fraud_pressure"])["fraud_pressure"]
    save("tab11", dict(headline_block(TAB11, A, F), cases_list=C.CASES, products=C.PRODUCTS, types=C.TXTYPE, areas=C.AUDIT, cases=cs, app=app, tx=tx, line=line, audit=au, team=team, pressure=[lst(r, "%") for r in pr],
                       ai={k: [None if not np.isfinite(x) else round(float(x), 2) for x in ai[k]] for k in ("uses", "hours_saved", "accuracy_pct", "value", "run_cost")}))


def tab12(M, A, F):
    """Teams, technology and process. team: [month][region*8+team]. tech: bank by month. ai: [month][tool]. branch: [month][market]. cost: technology and people cost [month][market*8+line]. customers: [month][market]."""
    tm = M["teams"].copy(); tm["on_time_w"] = tm.on_time_pct * tm.work_items / 100
    team = {k: [[round(v, 1) for v in r] for r in x.reshape(x.shape[0], -1).tolist()] for k, x in grid(tm, ["region", "team"], (len(C.REGIONS), 8), ["work_items", "work_hours", "capacity_hours", "staff", "on_time_w"]).items()}
    tc = M["technology"].set_index("month").reindex(live_months()); tech = {c: [round(float(v), 4) for v in tc[c]] for c in tc.columns if c != "bank"}
    ai = grid(M["ai_tools"], ["aitool"], (5,), ["uses", "hours_saved", "accuracy_pct", "value", "run_cost"]); ai = {k: [[round(float(v), 2) for v in r] for r in x] for k, x in ai.items()}
    br = {k: whole(x) for k, x in grid(M["branches"], ["market"], (C.NM,), ["branches", "staff", "visits", "branch_sales", "digital_sales", "all_sales", "cost", "customers_in_reach"]).items()}
    cost = {k: whole(x) for k, x in grid(M["profit"], ["market", "line"], (C.NM, 8), ["technology_cost", "people_cost", "operating_cost"]).items()}
    cu = whole(grid(M["customers"], ["market"], (C.NM,), ["customers"])["customers"])
    save("tab12", dict(headline_block(TAB12, A, F), teams=C.TEAMS, tools=C.AITOOLS, team=team, tech=tech, ai=ai, branch=br, cost=cost, customers=cu, live=[13, 16, 0, 9, 6]))


def quarters(months):
    """Calendar quarters inside the live months: name, positions of its months, and whether all three are in."""
    q = {}
    for i, m in enumerate(months): q.setdefault(f"Q{(int(m[5:]) + 2) // 3} {m[:4]}", []).append(i)
    return [dict(name=k, at=v, full=len(v) == 3) for k, v in q.items()]


def tab13(M, A, F):
    """Quarterly results. pl: profit parts [month][market*8+line] in whole dollars (revenue, costs, credit cost and net income are added up on the page);
    bs: the bank's balance sheet by month; rate: policy rate [month][market]; quarters; ambitions from config."""
    lm = live_months(); P = M["profit"]
    pl = {k: whole(x) for k, x in grid(P, ["market", "line"], (C.NM, 8), ["net_interest_income", "fee_income", "people_cost", "technology_cost", "marketing_cost", "other_cost", "fraud_loss", "net_charge_off", "reserve_build", "tax", "equity", "rwa"]).items()}
    B = M["balance_sheet"].set_index("month").reindex(lm); bs = {c: lst(B[c], "$") for c in ("equity", "intangibles", "rwa", "net_income", "opening_equity", "dividends", "liquid_assets", "outflow_30d", "inflow_30d", "loans", "deposits", "net_interest_income", "rate_up_100bp", "reserve")}
    q = M["market_conditions"].set_index(["month", "market"]).rate.unstack("market").reindex(lm); rate = [[round(float(v), 3) for v in r] for r in q.to_numpy()]
    amb = [dict(key=k, value=v, way=w) for k, v, w in C.AMBITIONS]
    save("tab13", dict(headline_block(TAB13, A, F, lines=True), pl=pl, bs=bs, rate=rate, quarters=quarters(lm), ambitions=amb, growth=C.AMBITION_GROWTH, roe_targets=C.ROE_TARGET, tax_rate=round(float(P.tax.sum() / P.profit_before_tax.sum()), 4)))


def main():
    os.chdir(HERE); M = X.load("mart"); head = json.load(open("out/headlines.json")); A = pd.read_csv("out/headlines.csv.gz"); F = pd.read_csv("out/forecast.csv.gz")
    shared(head); tab1(M, A, F, head); customers(M); tab2(M, A, F); tab3(M, A, F); tab4(M, A, F); tab5(M, A, F); tab6(M, A, F); tab7(M, A, F); tab8(M, A, F); tab9(M, A, F); tab10(M, A, F); tab11(M, A, F); tab12(M, A, F); tab13(M, A, F)
    for f in ("fx.json", "world.json"):
        s = f"{HERE}/../../site/static/glc/data/{f}"
        if not os.path.exists(f"{OUT}/{f}"): shutil.copy(s, f"{OUT}/{f}")


if __name__ == "__main__": main()
