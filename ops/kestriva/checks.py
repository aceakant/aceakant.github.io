"""Checks before anything is pushed. One failure means nothing is published.
  python checks.py [mart] [out] [--deep]     --deep also rebuilds a small copy to prove that adding months leaves history alone
Groups follow the plan: integrity, accounting, plausibility, frozen history, one number one place, plan layer, wording."""
import sys, os, re, json, hashlib, subprocess, tempfile, html
import numpy as np, pandas as pd
import config as C, metrics, archive

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f"{HERE}/../.."); RES = []


def ck(group, name, ok, detail=""): RES.append(dict(group=group, check=name, ok=bool(ok), detail=str(detail)))


def tie(group, name, a, b, tol=2e-6):
    a, b = np.asarray(a, float), np.asarray(b, float); d = np.abs(a - b) / np.maximum(np.maximum(np.abs(a), np.abs(b)), 1); ck(group, name, np.nanmax(d) < tol and not np.isnan(d).any(), f"largest gap {np.nanmax(d) * 100:.5f}%")


def integrity(M, about):
    g = "Data integrity"; J = M["credit_journey"]; u = M["customers"]
    ck(g, "Every product, application and case traces to a customer", sum(about["trace"].values()) == 0, about["trace"])
    f = u[["started", "documents_passed", "ekyc_passed", "checks_passed", "joined", "funded"]].to_numpy(); ck(g, "Joining funnel never grows", (np.diff(f, axis=1) <= 0).all())
    f = J[["applications"] + [f"passed_{i}" for i in range(1, 11)]].to_numpy(); ck(g, "Ten-gate credit funnel never grows", (np.diff(f, axis=1) <= 0).all())
    ck(g, "Booked = passed the last gate", (J.booked == J.passed_10).all()); ck(g, "Auto + referred = passed the scorecard gate", (J.auto_approved + J.referred == J.passed_7).all())
    ck(g, "Every approval came by the auto or the underwriter route", (J.auto_approved + J.referred_approved == J.approved).all())
    neg = [f"{k}.{c}" for k, df in M.items() for c in df.select_dtypes("number") if c not in SIGNED and (df[c] < 0).any()]; ck(g, "No negative counts or balances", not neg, neg[:5])
    nan = [k for k, df in M.items() if df.isna().any().any()]; ck(g, "No missing values", not nan, nan)
    ms = [C.mname(t) for t in range(C.T)]; miss = [k for k, df in M.items() if sorted(df.month.unique()) != ms]; ck(g, f"All {C.T} months in every table", not miss, miss)
    c = M["collections"]; ck(g, "Collections funnel never grows", ((c.accounts >= c.contacted) & (c.contacted >= c.promised) & (c.promised >= c.kept) & (c.cured >= c.kept)).all())
    s = M["scorecards"]; ck(g, "Bad accounts never exceed accounts seen", (s.bad <= s.observed).all()); v = M["vintages"]; ck(g, "Vintage curves never fall", (v.sort_values("month").groupby(["booked_month", "region", "product"]).ever30.diff().fillna(0) >= 0).all())
    o = M["offers_segment"]; ck(g, "Offer funnel never grows, in any market, offer or segment", ((o.offered >= o.opened) & (o.opened >= o.taken) & (o.control >= o.control_taken)).all())
    h = M["products_held"]; T = lambda b: h[(h.held.to_numpy() >> b) & 1 == 1].groupby("month").customers.sum(); a = M["accounts"]; ck(g, "Holders of a product never exceed the products held", (T(4) <= M["wealth"].groupby("month").accounts.sum()).all() and (T(1) <= a[a.acct == 3].groupby("month").accounts.sum()).all() and (T(0) <= a[a.acct != 3].groupby("month").accounts.sum()).all())
    q = M["premium_ready"].merge(a, on=["month", "market", "acct"], suffixes=("", "_all")); ck(g, "Accounts ready for premium are part of the accounts on the books", (q.accounts <= q.accounts_all).all() and (q.balance <= q.balance_all + 1).all())
    q = M["card_journey"]; f = q[["applications"] + [f"passed_{i}" for i in range(1, 11)]].to_numpy(); ck(g, "Card journey never grows from gate to gate, in any market, channel or segment", (np.diff(f, axis=1) <= 0).all() and (q.thin_checked >= q.thin_passed).all() and (q.thin_passed >= q.thin_booked).all() and (q.late <= q.observed).all() and (q.referred_approved <= q.referred).all())
    f = M["card_offer"]; ck(g, "Card offers: made >= accepted >= used", ((f.offered >= f.accepted) & (f.accepted >= f.activated)).all())
    q = M["loan_journey"]; f = q[["applications"] + [f"passed_{i}" for i in range(1, 11)]].to_numpy(); ck(g, "Loan journeys never grow from gate to gate, in any market, loan, channel or segment", (np.diff(f, axis=1) <= 0).all() and (q.thin_checked >= q.thin_passed).all() and (q.thin_passed >= q.thin_booked).all() and (q.late <= q.observed).all() and (q.referred_approved <= q.referred).all() and (q.amount_offered + .5 >= q.amount_accepted).all() and (q.amount_accepted + .5 >= q.amount).all())
    ck(g, "Home, auto and personal loans go to people, small-business loans to businesses", ((q["product"] == 3) == (q.segment >= 3)).all())
    n = about["total"] / about["scale"]; ck(g, "About 10 million records at launch", n >= 9.9e6 and (C.T > 24 or n <= 10.3e6), f"{about['total']:,} records")


SIGNED = {"rate_margin", "price_gap", "net_interest_income", "fee_income", "revenue", "net_charge_off", "reserve_build", "credit_cost", "profit_before_tax", "tax", "net_income", "market_move", "rival_rate_extra", "rate_up_100bp"}


def accounting(M):
    g = "Accounting ties"; p = M["profit"]; b = M["balance_sheet"].set_index("month"); m = p.groupby("month").sum(numeric_only=True); k = M["credit_book"]; a = M["accounts"]; km = k.groupby("month").sum(numeric_only=True); am = a.groupby("month").sum(numeric_only=True)
    tie(g, "Net interest income: business lines = interest earned - interest paid", m.net_interest_income, b.loan_interest + b.other_interest - b.deposit_interest)
    tie(g, "Revenue = net interest income + fees", p.revenue, p.net_interest_income + p.fee_income, 1e-3); tie(g, "Operating cost = its five parts", m.operating_cost, m.people_cost + m.technology_cost + m.marketing_cost + m.other_cost + m.fraud_loss)
    tie(g, "Credit cost = net charge-offs + reserve build", m.credit_cost, m.net_charge_off + m.reserve_build); tie(g, "Credit cost in profit = credit book", m.credit_cost, km.charge_off - km.recovered + km.reserve_build)
    r = k.groupby(["product", "month"]).sum(numeric_only=True).reset_index(); d = r.groupby("product").reserve.diff(); ok = d.notna(); tie(g, "Reserves: opening + build = closing", (r.reserve - d + r.reserve_build)[ok], r.reserve[ok])
    tie(g, "Net income = revenue - costs - credit cost - tax", m.net_income, m.revenue - m.operating_cost - m.credit_cost - m.tax); tie(g, "Equity moves by profit less dividends", b.equity, b.opening_equity + b.net_income - b.dividends); tie(g, "Business-line equity adds to the bank", m.equity, b.opening_equity); tie(g, "Business-line risk-weighted assets add to the bank", m.rwa, b.rwa)
    tie(g, "Balance sheet balances", b.loans + b.other_assets, b.deposits + b.equity); tie(g, "Loans: credit book = balance sheet", km.balance, b.loans); tie(g, "Deposits: accounts = balance sheet", am.balance, b.deposits); tie(g, "Reserves: stages add up", km.reserve, km.reserve_1 + km.reserve_2 + km.reserve_3); tie(g, "Balances: stages add up", km.balance, km.stage1 + km.stage2 + km.stage3)
    w = M["wealth"].groupby("month").sum(numeric_only=True); tie(g, "Investments: opening + market + inflow - outflow = closing", w.assets, w.opening_assets + w.market_move + w.inflow - w.outflow)
    tie(g, "Interest paid on deposits", am.interest_paid, b.deposit_interest)
    q = m.reset_index(); q["q"] = q.month.map(lambda x: f"{x[:4]}Q{(int(x[5:]) + 2) // 3}"); tie(g, "Quarter = its three months", q.groupby("q").net_income.sum(), p.assign(q=p.month.map(lambda x: f"{x[:4]}Q{(int(x[5:]) + 2) // 3}")).groupby(["q", "line"]).net_income.sum().groupby("q").sum())


def cross(M, A):
    g = "One number, one place"; S = lambda t, c, w=None: (M[t].query(w) if w else M[t]).groupby("month")[c].sum(); tx = M["transactions"]; J = M["credit_journey"]
    tie(g, "Card sales: cards = commerce", S("cards", "sales_volume"), S("commerce", "card_sales")); tie(g, "Card sales: cards = transactions", S("cards", "sales_volume"), S("transactions", "value", "txtype < 2")); tie(g, "Card balances: cards = credit book", S("cards", "balance"), S("credit_book", "balance", "product == 4"))
    tie(g, "Cards held: cards = credit book", S("cards", "cards"), S("credit_book", "loans", "product == 4")); tie(g, "Cards opened: cards = journey", S("cards", "opened"), S("credit_journey", "booked", "product == 4")); tie(g, "Card charge-offs: cards = credit book", S("cards", "charge_off"), S("credit_book", "charge_off", "product == 4"))
    tie(g, "Accounts: by type = by channel", S("accounts", "accounts"), S("accounts_channel", "accounts")); tie(g, "Transactions: by channel = by segment", S("transactions", "count"), S("transactions_segment", "count")); tie(g, "Transactions: by channel = by hour", S("transactions", "count"), S("transactions_hour", "count"))
    tie(g, "Customers: by segment = by joining cohort", S("customers", "customers"), S("cohorts", "customers")); tie(g, "Branch visits = branch team visits", S("branches", "visits"), S("teams", "work_items", "team == 0")); tie(g, "Branch staff = branch team staff", S("branches", "staff"), S("teams", "staff", "team == 0")); tie(g, "Technology cost: profit = technology", S("profit", "technology_cost"), S("technology", "technology_cost"))
    tie(g, "Payment income: exchange + transfers = its profit line", S("payment_income", "fx_income") + S("payment_income", "transfer_income"), S("profit", "fee_income", "line == 7")); tie(g, "Cross-border and exchange value: income table = transactions", S("payment_income", "fx_value"), S("transactions", "value", "txtype >= 6"))
    tie(g, "Card fraud, scam and mule losses in cases = fraud loss in profit", S("cases", "loss", "case == 2") + S("cases", "loss", "case == 3") + S("cases", "loss", "case == 1"), S("profit", "fraud_loss"))
    tie(g, "Connected commerce revenue = its profit line", S("commerce", "revenue"), S("profit", "fee_income", "line == 3")); tie(g, "AI document checks: journey = AI tools", J.groupby("month").ai_documents.sum(), S("ai_tools", "uses", "aitool == 0").reindex([C.mname(t) for t in range(C.T)]).fillna(0)); tie(g, "Applications scored = applications received", S("scorecards", "scored", "scorecard == 0"), S("credit_journey", "applications"))
    tie(g, "Customers: by products held = customers", M["products_held"].groupby(["month", "market", "segment"]).customers.sum(), M["customers"].groupby(["month", "market", "segment"]).customers.sum()); tie(g, "Main-bank customers: by products held = customers", S("products_held", "main_bank"), S("customers", "main_bank"))
    for k in ("accounts", "opened", "first_time", "assets"): tie(g, f"Investments by segment = by advice: {k}", M["wealth_segment"].groupby(["month", "market"])[k].sum(), M["wealth"].groupby(["month", "market"])[k].sum(), 2e-5)
    for k in ("offered", "opened", "taken", "control", "control_taken", "value"): tie(g, f"Offers by segment = offers: {k}", M["offers_segment"].groupby(["month", "market", "offer"])[k].sum(), M["offers"].groupby(["month", "market", "offer"])[k].sum(), 1e-4)
    y = M["card_journey"].groupby(["month", "market", "channel"]).sum(numeric_only=True); z = J[J["product"] == 4].set_index(["month", "market", "channel"]).reindex(y.index); cols = [x for x in y if x in z and x != "segment" and not x.startswith("hours")]; hr = [f"hours_{i}" for i in range(1, 11)]; tie(g, f"Card journey by segment = the ten-gate journey, {len(cols)} counts", y[cols], z[cols]); tie(g, "Card journey hours = the ten-gate journey", y[hr].groupby("month").sum(), z[hr].groupby("month").sum(), 1e-4)
    W = lambda t, k, w=None: (M[t].query(w) if w else M[t]).groupby(["month", "market"])[k].sum(); tie(g, "Cards accepted: by speed = by gate = by tier", np.concatenate([W("card_speed", "cards"), W("card_offer", "accepted")]), np.tile(W("card_journey", "passed_9"), 2)); tie(g, "Underwriting desk = card journey", np.concatenate([W("card_desk", "referred"), W("card_desk", "approved"), W("card_desk", "referred", "with_ai == 1").reindex(W("card_desk", "referred").index).fillna(0)]), np.concatenate([W("card_journey", "referred"), W("card_journey", "referred_approved"), W("card_journey", "ai_documents")]))
    tie(g, "Cards opened by tier: journey = cards", M["card_offer"].groupby(["month", "market", "tier"]).activated.sum(), M["cards"].groupby(["month", "market", "tier"]).opened.sum()); r = S("card_cost", "cost") / S("profit", "operating_cost", "line == 2"); ck(g, "Journey cost is a part of Card Services cost", r.between(.15, .45).all() and (S("card_cost", "cost", "gate == 0") < S("profit", "marketing_cost", "line == 2")).all(), f"{r.min():.0%} to {r.max():.0%}")
    I = ["month", "market", "product", "channel"]; y = M["loan_journey"].groupby(I).sum(numeric_only=True); z = J[J["product"] < 4].set_index(I).reindex(y.index).fillna(0);                       # a cell can hold older loans being followed and no new application
    cols = [x for x in y if x in z and x != "segment" and not x.startswith("hours")]; tie(g, f"Loan journeys by segment = the ten-gate journey, {len(cols)} counts", y[cols], z[cols], 1e-4); tie(g, "Loan journey hours = the ten-gate journey", y[hr].groupby("month").sum(), z[hr].groupby("month").sum(), 1e-4)
    q = M["loan_time"].set_index(I).reindex(y.index).fillna(0); tie(g, "Loan time: its four parts = hours from application to payout", q[["hours_checks", "hours_underwriter", "hours_offer", "hours_payout"]].sum(axis=1).groupby("month").sum(), z.hours_booked.groupby("month").sum(), 1e-4); tie(g, "Loans paid out: by time = by speed = by gate", np.concatenate([q.loans, M["loan_speed"].groupby(I).loans.sum().reindex(y.index).fillna(0)]), np.tile(y.passed_10, 2))
    I = I[:3]; tie(g, "Loan underwriting desk = loan journeys", M["loan_desk"].groupby(I)[["referred", "approved"]].sum(), y.groupby(I)[["referred", "referred_approved"]].sum().reindex(M["loan_desk"].groupby(I).referred.sum().index)); x = M["home_ltv"].groupby(["month", "market"])[["loans", "amount"]].sum(); tie(g, "Home loans by loan-to-value = home loans paid out", x, y.reset_index().query("product == 0").groupby(["month", "market"])[["booked", "amount"]].sum().reindex(x.index), 1e-4)
    from generate import KCOST, COST; a = y.groupby(I).applications.sum().reset_index(); mk = M["market_conditions"].set_index(["month", "market"]).marketing; p = a["product"].to_numpy(); sh = np.array([.10, .14, .14, .07])[p]; w = a.applications * np.array([46 * KCOST[4], 9 * KCOST[5], 9 * KCOST[5], 60 * KCOST[1]])[p] * COST[a.market] * (1 + .028 * a.month.map(C.mindex) / 12) * (1 - sh + sh * mk.loc[list(zip(a.month, a.market))].to_numpy()); tie(g, "Loan journey cost = the application part of three business lines", M["loan_cost"].groupby(I).cost.sum(), w, 1e-3)
    for k in ("loans", "deposits", "customers", "revenue", "wealth_assets", "payment_volume"):
        x = A[A.metric == k]; tie(g, f"Headline {k}: regions and markets add to the bank", np.concatenate([x[x.level == "region"].groupby("month").actual.sum(), x[x.level == "market"].groupby("month").actual.sum()]), np.tile(x[x.level == "bank"].sort_values("month").actual, 2))


# bank-wide range each month for every headline rate: (low, high)
RANGE = dict(roe=(5, 35), rotce=(5, 40), cost_income=(45, 75), credit_cost_bps=(0, 250), nim=(2, 6), cet1=(11.5, 18), lcr=(105, 220), join_conversion=(45, 80), digital_active=(65, 95), main_bank=(30, 65), nps=(15, 65), complaints=(2, 9), deposit_margin=(1, 4), money_kept=(35, 80),
             offer_lift=(.3, 4), card_approval=(35, 65), card_auto=(60, 90), loan_conversion=(30, 55), loan_hours=(12, 72), card_loss=(1.2, 7.5), top_of_wallet=(25, 50), past_due_30=(.4, 3), reserve_cover=(.35, 2), cure_rate=(38, 65), fraud_loss_bps=(2, 16), fraud_caught=(60, 95), cases_on_time=(70, 98), uptime=(99.3, 100), tech_cost=(1, 6), sc_gini=(25, 60), early_bad=(1.5, 9), age_gap=(0, 15))
STOCK_MOVE = dict(customers=.02, loans=.045, deposits=.05, wealth_assets=.08)


def plausible(M, A):
    g = "Plausibility"; B = A[A.level == "bank"].pivot(index="month", columns="metric", values="actual"); out = []
    for k, (lo, hi) in RANGE.items():
        x = B[k]; bad = x[(x < lo) | (x > hi)]; out += [f"{k} {m} {v:.2f}" for m, v in bad.items()]
    ck(g, f"{len(RANGE)} headline rates inside their range every month", not out, out[:6]); missing = [d["key"] for d in metrics.D if d["unit"] in ("%", "bps", "h", "pts") and d["key"] not in RANGE]; ck(g, "Every headline rate has a range", not missing, missing)
    mv = [f"{k} {m} {v:+.1%}" for k, lim in STOCK_MOVE.items() for m, v in B[k].pct_change().items() if abs(v) > lim]; ck(g, "Balances and customers move smoothly", not mv, mv[:5])
    k = M["credit_book"].groupby("product").sum(numeric_only=True); n = 1200 * (k.charge_off - k.recovered) / k.average_balance; ck(g, "Loss order: home < auto < personal; cards highest band", n[0] < n[1] < n[2] < 8 and n[4] > n[1], n.round(2).tolist())
    s = M["scorecards"].groupby(["scorecard", "band"]).sum(numeric_only=True).reset_index(); gi = {}
    for i, h in s.groupby("scorecard"):
        bad = h.bad / h.bad.sum(); good = (h.observed - h.bad) / (h.observed - h.bad).sum(); cb = bad.cumsum(); gi[C.SCORECARDS[i]] = round(100 * (2 * (good * (cb - bad / 2)).sum() - 1), 1)
    ck(g, "All six scorecards separate good from bad (Gini 15 to 95)", all(15 < v < 95 for v in gi.values()), gi)
    q = M["market_conditions"]; w = q.assign(w=C.W[q.market]); x = w.groupby("month").apply(lambda d: pd.Series(dict(u=(d.arrears_pressure * d.w).sum()))); e = M["credit_book"].groupby("month").sum(numeric_only=True); rate = e.rolled_in_1 / e.loans; corr = np.corrcoef(x.u.iloc[3:], rate.iloc[3:])[0, 1]; ck(g, "Arrears follow unemployment pressure", corr > 0, f"correlation {corr:.2f}")
    o = M["offers"].groupby("offer").sum(numeric_only=True); ck(g, "Every offer beats its control group", (o.taken / o.offered > o.control_taken / o.control).all())
    o = M["offers_segment"].groupby(["offer", "segment"]).sum(numeric_only=True); o = o[o.offered > 0]; ck(g, "Offers beat the control group in every segment they reach", (o.taken / o.offered > o.control_taken / o.control).all(), f"{len(o)} pairs"); h = M["products_held"]; n = sum((h.held.to_numpy() >> b) & 1 for b in range(5)); r = (h.customers * n).groupby(h.month).sum() / h.groupby("month").customers.sum(); ck(g, "Product families per customer between 0.8 and 3", r.between(.8, 3).all(), f"{r.iloc[0]:.2f} to {r.iloc[-1]:.2f}")
    f = M["fairness"].query("card == 1 and age < 5").groupby("age").sum(numeric_only=True); a = f.approved / f.decided; ck(g, "Approval by age band stays within the four-fifths rule", a.min() / a.max() > .8, (100 * a).round(1).tolist())
    m = M["profit"].groupby("line").sum(numeric_only=True); r = 1200 * m.net_income / m.equity; ck(g, "Each business line within 8 points of its return target", (abs(r - np.array(C.ROE_TARGET)) < 8).all(), r.round(1).tolist())


def plan(A, F, head):
    g = "Plan layer"; keys = [d["key"] for d in metrics.D]
    ck(g, f"Actual and plan for all {len(keys)} headline figures, every month and view", set(A.metric) == set(keys) and (A[["actual", "plan"]].notna().all(axis=1) | (A.metric.isin(["sc_gini", "early_bad"]) & (A.month < "2026-01") & (A.actual.notna() | (A.month < "2025-06")))).all(), f"{len(A):,} rows; figures that need an outcome six months on start in June 2025, their plan in 2026"); ck(g, "Twelve-month forecast with a range for each", set(F.metric) == set(keys) and F.notna().all().all() and ((F.low <= F.forecast + 1e-6) & (F.forecast <= F.high + 1e-6)).all())
    ck(g, "Target and status for each", all(h["target"] is not None and h["status"] in ("green", "amber", "red") for h in head)); n = sum(h["two_month_miss"] for h in head); ck(g, "Some figures ahead and some behind plan", 0 < n < len(head), f"{n} of {len(head)} off plan two months running")


# fingerprints of names that must never appear (internal tools, real companies); the names themselves are not stored here
NAMES = {"444b759c5264422e", "4bfbdf7ebee257ff", "dde6e8974b46a1ed", "d7c3015270137585", "309e31536dcf1556", "4ef9bfe6a5402861", "cdf46f5b1b0bf959", "47a774bacbeb5e6d", "5b3d7e7a15e0c5ff", "ce749e840dcada0f", "2ad55da5b6ea629b", "d1d760dba0da539c", "4b1f6f530975ef68", "71f566aba763fb76", "138df632fd0de206", "a5c1835f2f1f4d4d", "efc68bdfc744cb70", "44c2fc7b06e5b214", "311ff2d71234e230", "2cbb9e58bf3bcbdf", "7105a46cb4c2810f", "6228a5824a1e8d15", "331fde4aa88ec438", "ddcaff469655adca", "56046651cb41a568", "b023b39c07dc15a7", "b1f7021cb83ba1b2", "52cc756414065eef", "8dcd18640a0ac016", "65326aa32ab9fbc5", "066b5b5ad80702e1", "5344ae4677efc34b", "e759968ca9278b8d", "07863e7a6a2154ba", "afe4d16f403a383f", "2bed2032ed3d8300", "67b51232d90eef07", "e2ecda3acc6c5e61", "e5e194ff558e4073", "0d6f52f4c5a8d20c"}
WORDS = r"\b(simulated|dummy|sample|samples|illustrative|fictional|fictitious|real|fake|made-up)\b"


def wording(extra=()):
    g = "Wording"; vis, all_ = [], []
    pages = [p for p in (f"{ROOT}/site/templates/bank-command-centre.html", *extra) if os.path.exists(p)]
    for base in (f"{ROOT}/site/static/kcc", HERE):
        for d, dn, fs in os.walk(base):
            dn[:] = [x for x in dn if x not in ("__pycache__", "mart", "archive")]
            pages += [os.path.join(d, f) for f in fs if f.endswith((".js", ".json", ".html", ".py", ".md", ".css")) and "d3." not in f]
    for p in pages:
        s = open(p, encoding="utf8").read(); w = re.findall(r"[a-z0-9.]+", s.lower()); w = [x.strip(".") for x in w]
        for n in (1, 2, 3, 4):
            for i in range(len(w) - n + 1):
                t = " ".join(w[i:i + n])
                if hashlib.sha256(t.encode()).hexdigest()[:16] in NAMES: all_.append(f"{os.path.relpath(p, ROOT)}: word {i}")
        if "/site/" in p or p.endswith("out/headlines.json"):
            t = re.sub(r"//[^\n]*|/\*.*?\*/", " ", s, flags=re.S) if p.endswith(".js") else s
            t = html.unescape(re.sub(r"<[^>]+>", " ", t)); vis += [f"{os.path.relpath(p, ROOT)}: {x}" for x in re.findall(WORDS, t, flags=re.I)]
    ck(g, "No internal tool or company names", not all_, all_[:5] or f"{len(pages)} files"); ck(g, "'Synthetic dataset' wording only on site files", not vis, vis[:5])
    if os.path.exists(f"{ROOT}/site/templates/bank-command-centre.html"): ck(g, "Disclosure line on the page", "every figure comes from a synthetic dataset" in open(f"{ROOT}/site/templates/bank-command-centre.html").read())


def pages(A, F, head):
    """The page files must repeat out/ exactly (one number, one place), and finer splits must add back to the whole."""
    g = "Page files"; K = f"{ROOT}/site/static/kcc/data"
    if not os.path.exists(f"{K}/tab1.json"): return
    sh = json.load(open(f"{K}/shared.json")); T = json.load(open(f"{K}/tab1.json")); Q = json.load(open(f"{K}/customers.json")); code = dict(bank="", region="r", market="m", line="l"); bad = []; near = lambda a, b: abs(a - b) <= max(.51 if abs(b) >= 100 else .00051, 1e-9 * abs(b))
    ck(g, "Page covers the latest 24 months", sh["months"] == [C.mname(t) for t in range(C.T)][-24:] and sh["months"][-1] == C.LAST, sh["months"][-1])
    for h, p in zip(head, sh["headlines"]): bad += [h["key"]] if h["key"] != p["key"] or h["status"] != p["status"] or not all(near(p[a], h[b]) for a, b in (("actual", "actual"), ("plan", "plan"), ("target", "target"), ("forecast", "forecast_12m"))) else []
    for (k, lev, i), x in A[A.metric.isin(T["series"])].groupby(["metric", "level", "id"]):
        s = T["series"][k]["b" if lev == "bank" else f"{code[lev]}{i}"]; bad += [f"{k} {lev} {i}"] if not all(near(a, b) for a, b in zip(s[0] + s[1], list(x.actual.tail(24)) + list(x.plan.tail(24)))) else []
    ck(g, "Every figure on tab 1 equals the headline file", not bad and len(sh["headlines"]) == len(head), bad[:5])
    for k in ("revenue", "net_income"):
        S = T["series"][k]; off = [(n, abs(sum(S[f"l{n}{c}{i}"][0][t] for i in range(m)) - S[f"l{n}"][0][t])) for n in range(len(C.LINES)) for c, m in (("r", len(C.REGIONS)), ("m", C.NM)) for t in range(24)]; ck(g, f"{k}: business line by region and market adds to the line", max(v for _, v in off) <= 20, f"largest rounding gap {max(v for _, v in off)}")
        Y = T["year"][k]["b"]; t = [x for m, x in zip(sh["months"], S["b"][0]) if m[:4] == str(T["year"]["year"])]; ck(g, f"{k}: year so far equals its months", abs(sum(t) - Y[0]) <= 12)
    ck(g, "Customers by segment and channel add to the headline", sum(Q["customers"][2]) == round(next(h["actual"] for h in head if h["key"] == "customers")) and sum(Q["main_bank"][2]) <= sum(Q["customers"][2]))
    # tabs 2 to 6: headline copies, then every chart adds back to its headline
    H = lambda k: next(h["actual"] for h in head if h["key"] == k); N = C.NM; U = json.load(open(f"{K}/tab2.json")); V = json.load(open(f"{K}/tab3.json")); Y = json.load(open(f"{K}/tab4.json")); X5 = json.load(open(f"{K}/tab5.json")); X6 = json.load(open(f"{K}/tab6.json")); X7 = json.load(open(f"{K}/tab7.json"))
    for n, Z in ((2, U), (3, V), (4, Y), (5, X5), (6, X6), (7, X7)):
        bad = []
        for (k, lev, i), x in A[A.metric.isin(Z["series"]) & (A.level != "line")].groupby(["metric", "level", "id"]):
            s = Z["series"][k]["b" if lev == "bank" else f"{code[lev]}{i}"]; bad += [f"{k} {lev} {i}"] if not all(near(a, b) for a, b in zip(s[0] + s[1], list(x.actual.tail(24)) + list(x.plan.tail(24)))) else []
        ck(g, f"Every headline figure on tab {n} equals the headline file", not bad and set(Z["series"]) >= {d["key"] for d in metrics.D if d["tab"] == n}, bad[:5])
    Cb = {k: np.array(v) for k, v in U["cube"].items()}; S = {k: v.sum(1) for k, v in Cb.items()}; steps = np.stack([Cb[k] for k in ("started", "documents_passed", "ekyc_passed", "checks_passed", "joined", "funded")]); ck(g, "Customer river never grows, in any market, segment, channel or period", (np.diff(steps, axis=0) <= 0).all())
    ck(g, "Tab 2 rates rebuilt from its own counts match the headlines", all(abs(a - H(k)) < 1e-3 for k, a in dict(joined=S["joined"][0], join_conversion=100 * S["joined"][0] / S["started"][0], digital_active=100 * S["digital_active"][0] / S["customers"][0], main_bank=100 * S["main_bank"][0] / S["customers"][0], nps=100 * (S["promoters"][0] - S["detractors"][0]) / S["nps_answers"][0], complaints=1000 * S["complaints"][0] / S["customers"][0]).items()))
    E = {k: np.array(v) for k, v in U["econ"].items()}; P = np.array(T["series"]["revenue"]["b"][0]); ck(g, "Customer value uses the bank's own income and cost", np.abs(E["revenue"].sum(1) - P).max() < 40 and abs(E["service"][-1].sum() + E["marketing"][-1].sum() - T["capital"]["operating_cost"][-1]) < 40 and abs(E["credit"][-1].sum() - T["capital"]["credit_cost"][-1]) < 40)
    jc = np.array(U["joined_by_channel"]).reshape(24, N, -1); ck(g, "New customers by channel, joining groups and headline agree", (jc.sum((1, 2)) == E["joined"].sum(1)).all() and sum(c["joined"] for c in U["cohorts"][-4:]) == E["joined"].sum() if C.T == 24 else (jc.sum((1, 2)) == E["joined"].sum(1)).all())
    ac = {k: np.array(v).sum(1).astype(float) for k, v in V["acc"].items()}; ck(g, "Balances by account type add to deposits; margin and money kept match", abs(ac["balance"][-1] - H("deposits")) < 100 and abs(100 * (ac["rate_w"][-1] - ac["paid_w"][-1]) / ac["average_balance"][-1] - H("deposit_margin")) < 1e-4 and abs(100 * ac["money_kept"][-1] / ac["money_moved"][-1] - H("money_kept")) < 1e-3)
    pv = np.array(V["pay_value"]).sum(1); pn = np.array(V["pay_count"]).sum(1); ck(g, "Payments by type, channel, stream and hour agree with the headline", abs(pv[-1] - H("payment_volume")) < 150 and (np.array(V["pay_channel"]).sum(1) == pn).all() and sum(V["flow"]["count"]) == pn[-1] == sum(V["hours"][0]) and abs(sum(V["flow"]["value"]) - pv[-1]) < 900)
    q = V["liquid"]; o = ac["stress_outflow_30d"][-1] + q["other_out"] - q["inflow"]; ck(g, "Withdrawal test at normal stress equals the liquidity ratio", abs(100 * q["assets"] / o - H("lcr")) < .01, f"{100 * q['assets'] / o:.2f}")
    ck(g, "The moving dots point at valid markets, types and channels", all(0 <= r[0] < 1440 and 0 <= r[1] < N and V["flow"]["count"][r[1] * 64 + r[2] * 8 + r[3]] > 0 for r in V["stream"]) and all(V["corridors"][i][i] == 0 for i in range(N)))
    w = {k: np.array(v, float).sum(1) for k, v in Y["wealth"].items()}; om = {k: np.array(v, float).sum(1) for k, v in Y["offer_month"].items()}; o = {k: np.array(v, float).sum(1) for k, v in Y["offer"].items()}
    ck(g, "Tab 4 figures rebuilt from its own counts match the headlines", abs(w["assets"][-1] - H("wealth_assets")) < 60 and abs(w["inflow"][-1] - w["outflow"][-1] - H("wealth_inflow")) < 60 and abs(100 * (om["taken"][-1] / om["offered"][-1] - om["control_taken"][-1] / om["control"][-1]) - H("offer_lift")) < 1e-4)
    ck(g, "Investment bridge closes every month", np.abs(w["opening_assets"] + w["market_move"] + w["inflow"] - w["outflow"] - w["assets"]).max() < 200 and np.abs(w["opening_assets"][1:] - w["assets"][:-1]).max() < 2000, f"largest gap {np.abs(w['opening_assets'][1:] - w['assets'][:-1]).max():,.0f}"); ck(g, "Offers by segment add to offers by month", all(o[k][0] == om[k][-12:].sum() and o[k][1] == om[k][-24:-12].sum() for k in om))
    h = np.array(Y["held"]); ck(g, "Customers by products held add to the headline on tab 1", h.sum(1)[0] == round(H("customers")) and (np.array(Y["customers"]).sum(1) == E["customers"].sum(1)).all()); ck(g, "Wealth Management's own results equal tab 1", all(Y["line"][k][0] == T["series"][k][f"l{C.LINES.index('Wealth Management')}"][0] for k in Y["line"]))
    c = {k: np.array(v, float) for k, v in X5["cube"].items()}; mo = {k: np.array(v, float).sum(1) for k, v in X5["month"].items()}; ck(g, "Tab 5 figures rebuilt from its own counts match the headlines", abs(mo["applications"][-1] - H("card_applications")) < .5 and abs(100 * mo["approved"][-1] / mo["applications"][-1] - H("card_approval")) < 1e-3 and abs(100 * (mo["auto_approved"][-1] + mo["auto_declined"][-1]) / (mo["auto_approved"][-1] + mo["auto_declined"][-1] + mo["referred"][-1]) - H("card_auto")) < 1e-3)
    ck(g, "Tab 5: 12-month totals equal their months; speed, tiers and desk agree", all(c[k][0].sum() == mo[k][-12:].sum() and c[k][1].sum() == mo[k][:-12].sum() for k in mo) and sum(X5["speed"][0]) == c["passed_9"][0].sum() == sum(X5["tier"]["accepted"][0]) and np.array(X5["desk"]["referred"])[-12:].sum() == c["referred"][0].sum())
    ck(g, "Tab 5: every stopped application is counted at one gate", abs(c["applications"][0].sum() - c["booked"][0].sum() - sum(c["applications" if i == 1 else f"passed_{i - 1}"][0].sum() - c[f"passed_{i}"][0].sum() for i in range(1, 11))) < 1)
    c = {k: np.array(v, float) for k, v in X6["cube"].items()}; mo = {k: np.array(v, float).sum(1) for k, v in X6["month"].items()}; hs = sum(mo[k] for k in ("checks", "underwriter", "offer", "payout")); ck(g, "Tab 6 figures rebuilt from its own counts match the headlines", abs(mo["amount"][-1] - H("loan_payouts")) < 400 and abs(100 * mo["booked"][-1] / mo["applications"][-1] - H("loan_conversion")) < 1e-3 and abs(hs[-1] / mo["booked"][-1] - H("loan_hours")) < .03, f"{hs[-1] / mo['booked'][-1]:.3f} hours")
    same = {"applications": "applications", "approved": "passed_8", "booked": "passed_10", "referred": "referred", "ai_documents": "ai_documents", "auto_approved": "auto_approved", "auto_declined": "auto_declined"}; ck(g, "Tab 6: 12-month totals equal their months; speed, desk and loan-to-value agree", all(c[b][0].sum() == mo[a][-12:].sum() and c[b][1].sum() == mo[a][:-12].sum() for a, b in same.items()) and sum(X6["speed"][0]) == c["passed_10"][0].sum() and sum(X6["desk"]["referred"][0]) == c["referred"][0].sum() and sum(X6["ltv"]["loans"][0]) == np.array(X6["month"]["booked"]).reshape(24, N, 4, 6)[-12:, :, 0].sum())
    ck(g, "Tab 6: every loan application ends at one gate or is paid out", abs(c["applications"][0].sum() - c["passed_10"][0].sum() - sum(c["applications" if i == 1 else f"passed_{i - 1}"][0].sum() - c[f"passed_{i}"][0].sum() for i in range(1, 11))) < 1)
    cd = {k: np.array(v, float) for k, v in X7["cards"].items()}; bk = {k: np.array(v, float) for k, v in X7["book"].items()}; li = {k: np.array(v, float).reshape(24, N, 2) for k, v in X7["line"].items()}; co = {k: np.array(v, float) for k, v in X7["commerce"].items()}
    ck(g, "Tab 7 figures rebuilt from its own counts match the headlines", abs(cd["sales_volume"][-1].sum() - H("card_sales")) < 60 and abs(100 * cd["top_of_wallet"][-1].sum() / cd["cards"][-1].sum() - H("top_of_wallet")) < 1e-3 and abs(1200 * (bk["charge_off"][-1].sum() - bk["recovered"][-1].sum()) / bk["average_balance"][-1].sum() - H("card_loss")) < 1e-3)
    fee = cd["interchange"].sum(1) - cd["rewards"].sum(1) + cd["card_fees"].sum(1) + cd["instalment_volume"].sum(1) * X7["instalment_fee"]; ck(g, "Tab 7: card balances by tier equal the card book; fee parts add to Card Services fees", np.abs(cd["balance"].sum(1) - bk["balance"].sum(1)).max() < 100 and np.abs(fee / li["fee_income"][:, :, 0].sum(1) - 1).max() < 1e-4, f"largest fee gap {np.abs(fee / li['fee_income'][:, :, 0].sum(1) - 1).max():.2e}")
    ck(g, "Tab 7: revenue is interest plus fees; commerce revenue equals Connected Commerce fees", np.abs(li["net_interest_income"] + li["fee_income"] - li["revenue"]).max() <= 2 and np.abs(co["revenue"] - li["fee_income"][:, :, 1]).max() <= 1 and (co["card_sales"] - cd["sales_volume"].reshape(24, N, 3).sum(2)).__abs__().max() <= 3)
    ck(g, "Tab 7: business-line results equal tab 1; cards won equal tab 5", all(X7["results"][nm][k][0] == T["series"][k][f"l{C.LINES.index(nm)}"][0] for nm in X7["results"] for k in ("roe", "revenue", "net_income", "cost_income")) and sum(X7["win"]["booked"][0]) == np.array(X5["cube"]["booked"][0]).sum() and abs(sum(X7["win"]["cost"][0]) - sum(X5["cost"][0])) <= 40)
    # tab 8: scorecards and cut-offs (figures that need an outcome six months on are empty until June 2025)
    X8 = json.load(open(f"{K}/tab8.json")); same = lambda a, b: (a is None and not np.isfinite(b)) or (a is not None and np.isfinite(b) and near(a, b)); bad = []
    for (k, lev, i), x in A[A.metric.isin(X8["series"])].groupby(["metric", "level", "id"]):
        s = X8["series"][k]["b" if lev == "bank" else f"{code[lev]}{i}"]; bad += [f"{k} {lev} {i}"] if not all(same(a, b) for a, b in zip(s[0] + s[1], list(x.actual.tail(24)) + list(x.plan.tail(24)))) else []
    ck(g, "Every headline figure on tab 8 equals the headline file", not bad and set(X8["series"]) >= {d["key"] for d in metrics.D if d["tab"] == 8}, bad[:5])
    ck(g, "Tab 8: the application scorecard's Gini on the page equals the headline, bank and regions", all((a is None) == (b is None) and (a is None or abs(a - b) <= .0015) for sc in ["b"] + [f"r{r}" for r in range(len(C.REGIONS))] for a, b in zip(X8["stats"]["0"][sc]["gini"], X8["series"]["sc_gini"][sc][0])), "both rounded to 0.001")
    fr = {k: np.array(v, float).reshape(24, len(C.REGIONS), 2, 6) for k, v in X8["fair"].items()}; mx = {k: np.array(v, float).reshape(24, 2, 6, 5) for k, v in X8["mx"].items()}; scg = {k: np.array(v, float).reshape(24, len(C.REGIONS), 6, 10) for k, v in X8["sc"].items()}
    ap = fr["approved"][-1].sum((0, 1))[:5] / fr["decided"][-1].sum((0, 1))[:5] * 100
    ck(g, "Tab 8 figures rebuilt from its own counts match the headlines", abs(100 * fr["bad"][-1].sum() / fr["observed"][-1].sum() - H("early_bad")) < 1e-3 and abs(ap.max() - ap.min() - H("age_gap")) < 1e-3)
    ck(g, "Tab 8: the two-score matrix and the fairness table count the same decisions, approvals and outcomes", all((mx[a].sum((2, 3)) == fr[b].sum((1, 3))).all() for a, b in (("scored", "decided"), ("approved", "approved"), ("observed", "observed"), ("bad", "bad"))))
    ck(g, "Tab 8: approvals never exceed decisions, bad never exceeds followed, in any cell", (mx["approved"] <= mx["scored"]).all() and (mx["bad"] <= mx["observed"]).all() and (fr["approved"] <= fr["decided"]).all() and (fr["auto_approved"] <= fr["approved"]).all() and (scg["bad"] <= scg["observed"]).all())
    l12 = {k: v[-12:].sum(0).reshape(2, 30) for k, v in mx.items()}; fit = [abs((np.array(X8["infer"][str(c)]) * l12["observed"][c]).sum() / l12["bad"][c].sum() - 1) for c in range(2)]
    ck(g, "Tab 8: reject inference gives back the known bad on the approved cells", max(fit) < 2e-3 and all(0 < v < 1 for c in range(2) for v in X8["infer"][str(c)]), f"largest gap {max(fit):.2e}")
    # tabs 9 and 10: portfolio and credit cost, collections and recoveries
    X9 = json.load(open(f"{K}/tab9.json")); X10 = json.load(open(f"{K}/tab10.json")); X11 = json.load(open(f"{K}/tab11.json")); X12 = json.load(open(f"{K}/tab12.json"))
    for n, Z in ((9, X9), (10, X10), (11, X11), (12, X12)):
        bad = []
        for (k, lev, i), x in A[A.metric.isin(Z["series"]) & (A.level != "line")].groupby(["metric", "level", "id"]):
            s = Z["series"][k]["b" if lev == "bank" else f"{code[lev]}{i}"]; bad += [f"{k} {lev} {i}"] if not all(near(a, b) for a, b in zip(s[0] + s[1], list(x.actual.tail(24)) + list(x.plan.tail(24)))) else []
        ck(g, f"Every headline figure on tab {n} equals the headline file", not bad and set(Z["series"]) >= {d["key"] for d in metrics.D if d["tab"] == n}, bad[:5])
    bk = {k: np.array(v, float).reshape(24, N, 5) for k, v in X9["book"].items()}; L = lambda k, t=-1: bk[k][t].sum()
    ck(g, "Tab 9 figures rebuilt from its own counts match the headlines", abs(12e4 * (L("charge_off") - L("recovered") + L("reserve_build")) / L("average_balance") - H("credit_cost_bps")) < .05 and abs(100 * (L("balance_2") + L("balance_3") + L("balance_4")) / L("balance") - H("past_due_30")) < 1e-3 and abs(100 * L("reserve") / L("balance") - H("reserve_cover")) < 1e-3)
    ck(g, "Tab 9: stages add to loans, stage reserves add to reserves, stage 3 is the 90+ balance, in every cell", np.abs(bk["stage1"] + bk["stage2"] + bk["stage3"] - bk["balance"]).max() <= 3 and np.abs(bk["reserve_1"] + bk["reserve_2"] + bk["reserve_3"] - bk["reserve"]).max() <= 3 and np.abs(bk["stage3"] - bk["balance_4"]).max() <= 1 and (bk["balance_1"] + bk["balance_2"] + bk["balance_3"] + bk["balance_4"] <= bk["balance"] + 1).all())
    ck(g, "Tab 9: reserve build is the change in reserves; late loans never exceed loans", np.abs(bk["reserve"][1:] - bk["reserve"][:-1] - bk["reserve_build"][1:]).max() <= 2 and (bk["loans_1"] + bk["loans_2"] + bk["loans_3"] + bk["loans_4"] <= bk["loans"]).all() and all((bk[f"rolled_in_{j + 1}"][1:] <= (bk["loans"] - bk["loans_1"] - bk["loans_2"] - bk["loans_3"] - bk["loans_4"] if j == 0 else bk[f"loans_{j}"])[:-1]).all() for j in range(4)))
    ln = {k: np.array(v, float).reshape(24, N, 8) for k, v in X9["line"].items()}; pl = np.array(X9["pline"]); by = lambda k: np.stack([bk[k][:, :, pl == l].sum(2) for l in range(8)], 2)
    ck(g, "Tab 9: credit cost by product adds to the business lines' credit cost", np.abs(by("charge_off") - by("recovered") - ln["net_charge_off"]).max() <= 3 and np.abs(by("reserve_build") - ln["reserve_build"]).max() <= 3 and np.abs(ln["credit_cost"].sum((1, 2)) - np.array(T["capital"]["credit_cost"])).max() <= 40, f"largest gap {np.abs(by('charge_off') - by('recovered') - ln['net_charge_off']).max():.1f}")
    v = {k: [[r for r in row] for row in x] for k, x in X9["vint"].items()}; vs = []
    for bm in range(24):
        a = np.array([r for r in v["loans"][bm] if r is not None], float); e3 = np.array([r for r in v["ever30"][bm] if r is not None], float); e6 = np.array([r for r in v["ever60"][bm] if r is not None], float); co = np.array([r for r in v["charged_off"][bm] if r is not None], float)
        vs.append(len(a) == 24 - bm and (e6 <= e3).all() and (e3 <= a).all() and (co <= a).all() and (np.diff(e3, axis=0) >= 0).all() and (np.diff(e6, axis=0) >= 0).all())
    ck(g, "Tab 9: vintages: 60 days late within 30 days late within booked; ever late never falls with age; no month ahead of today", all(vs))
    pr = X9["prod"]["credit_cost_bps"]; ck(g, "Tab 9: credit cost by product rebuilt from the book", all(abs(pr[f"p{q}"][0][-1] - 12e4 * (bk["charge_off"][-1, :, q].sum() - bk["recovered"][-1, :, q].sum() + bk["reserve_build"][-1, :, q].sum()) / bk["average_balance"][-1, :, q].sum()) < .002 for q in range(5)))
    co = {k: np.array(v, float).reshape(24, N, 4) for k, v in X10["col"].items()}; b10 = {k: np.array(v, float).reshape(24, N, 5) for k, v in X10["book"].items()}
    ck(g, "Tab 10 figures rebuilt from its own counts match the headlines", abs(100 * co["cured"][-1].sum() / co["accounts"][-1].sum() - H("cure_rate")) < 1e-3 and abs(b10["recovered"][-1].sum() - H("recoveries")) < 80, "cells rounded to whole dollars")
    ck(g, "Tab 10: the collections funnel never grows, in any market, stage or month", (co["contacted"] <= co["accounts"]).all() and (co["promised"] <= co["contacted"]).all() and (co["kept"] <= co["promised"]).all() and (co["kept"] <= co["cured"]).all() and (co["cured"] <= co["accounts"]).all() and (co["cured_balance"] <= co["balance"] + 1).all() and (co["hardship_plans"] <= co["accounts"]).all())
    ck(g, "Tab 10: accounts worked are last month's late loans, stage by stage; cures are at least the book's", all((co["accounts"][1:, :, j] == bk[f"loans_{j + 1}"][:-1].sum(2)).all() and (co["cured"][1:, :, j] >= bk[f"cured_{j + 1}"][1:].sum(2)).all() for j in range(4)))
    ck(g, "Tab 10: recoveries and charge-offs equal tab 9", all((b10[k] == bk[k]).all() for k in ("recovered", "charge_off", "charged_off", "loans_1", "loans_4")))
    ai = X10["ai"]["uses"]; ck(g, "Tab 10: the contact-time optimiser has no figures before it went live", all(x is None for x in ai[:9]) and all(x is not None and x > 0 for x in ai[9:]))
    c11 = {k: np.array(v, float).reshape(24, N, 8) for k, v in X11["cases"].items()}; a11 = {k: np.array(v, float).reshape(24, N, 5, 6) for k, v in X11["app"].items()}; t11 = {k: np.array(v, float).reshape(24, N, 8) for k, v in X11["tx"].items()}
    ck(g, "Tab 11 figures rebuilt from its own counts match the headlines", abs(1e4 * c11["loss"][-1].sum() / t11["value"][-1].sum() - H("fraud_loss_bps")) < .002 and abs(100 * a11["fraud_caught"][-1].sum() / (a11["fraud_caught"][-1].sum() + a11["fraud_missed"][-1].sum()) - H("fraud_caught")) < 1e-3 and abs(100 * (c11["closed"][-1].sum() - c11["closed_late"][-1].sum()) / c11["closed"][-1].sum() - H("cases_on_time")) < 1e-3)
    ck(g, "Tab 11: confirmed never above opened, lost never above money involved, losses only on fraud, scams and mules; fraud caught and missed within attempts", (c11["confirmed"] <= c11["opened"]).all() and (c11["loss"] <= c11["amount"] + 1).all() and c11["loss"][:, :, [0, 4, 5, 6, 7]].sum() == 0 and (c11["closed_late"] <= c11["closed"]).all() and (a11["fraud_caught"] + a11["fraud_missed"] <= a11["fraud_attempts"]).all() and (a11["fraud_attempts"] <= a11["applications"]).all())
    ln11 = np.array(X11["line"], float).reshape(24, N, 8); ck(g, "Tab 11: fraud losses by business line add to the case losses, market by market", np.abs(ln11.sum(2) - c11["loss"].sum(2)).max() <= 4, f"largest gap {np.abs(ln11.sum(2) - c11['loss'].sum(2)).max():.1f}, cells rounded to whole dollars")
    ck(g, "Tab 11: card applications equal tab 5 and payment value equals tab 3, latest month", a11["applications"][-1, :, 4].sum() == H("card_applications") and abs(t11["value"][-1].sum() - H("payment_volume")) < 40)
    au = {k: np.array(v, float) for k, v in X11["audit"].items()}; ck(g, "Tab 11: audit findings: open = open last month + raised - fixed; overdue and high within open; fixed late within fixed", np.abs(au["open"] - au["opened_before"] - au["raised_high"] - au["raised_medium"] - au["raised_low"] + au["closed"]).max() == 0 and np.abs(au["opened_before"][1:] - au["open"][:-1]).max() == 0 and (au["overdue"] <= au["open"]).all() and (au["open_high"] <= au["open"]).all() and (au["closed_late"] <= au["closed"]).all())
    ai = X11["ai"]["uses"]; ck(g, "Tab 11: the AI investigator data assistant has no figures before it went live", all(x is None for x in ai[:16]) and all(x is not None and x > 0 for x in ai[16:]))
    te = X12["tech"]; cs12 = {k: np.array(v, float).reshape(24, N, 8) for k, v in X12["cost"].items()}; cu12 = np.array(X12["customers"], float); ai12 = {k: np.array(v, float) for k, v in X12["ai"].items()}
    ck(g, "Tab 12 figures rebuilt from its own counts match the headlines", abs(te["uptime_pct"][-1] - H("uptime")) < 1e-3 and abs(te["technology_cost"][-1] / te["customers"][-1] - H("tech_cost")) < 1e-3 and abs(ai12["hours_saved"][-1].sum() - H("ai_hours")) < .05)
    ck(g, "Tab 12: technology cost by line adds to the bank's; customers by market add to the bank's; uptime ties to downtime", np.abs(cs12["technology_cost"].sum((1, 2)) - np.array(te["technology_cost"])).max() <= 40 and (cu12.sum(1) == np.array(te["customers"])).all() and np.abs(100 - np.array(te["downtime_minutes"]) / 432 - np.array(te["uptime_pct"])).max() < 1e-3)
    tm12 = {k: np.array(v, float).reshape(24, 5, 8) for k, v in X12["team"].items()}; b12 = {k: np.array(v, float) for k, v in X12["branch"].items()}
    ck(g, "Tab 12: branch staff equal the branch network team; collections and financial crime teams equal tabs 10 and 11", np.abs(tm12["staff"][:, :, 0].sum(1) - b12["staff"].sum(1)).max() <= 1 and np.abs(tm12["staff"][:, :, 4] - np.array(X10["team"]["staff"], float)).max() <= 1 and np.abs(tm12["staff"][:, :, 5] - np.array(X11["team"]["staff"], float)).max() <= 1)
    ck(g, "Tab 12: each AI tool is silent before it went live and at work after", all((ai12["uses"][:l, j] == 0).all() and (ai12["uses"][l:, j] > 0).all() for j, l in enumerate(X12["live"])) and np.allclose(ai12["uses"][16:, 1], np.array(X11["ai"]["uses"][16:], float), atol=.01))
    # tab 13: headline copies (with business lines), quarters add up their months, P&L cells tie to the bank, line plans add to the place's plan
    if os.path.exists(f"{K}/tab13.json"):
        X13 = json.load(open(f"{K}/tab13.json")); code13 = dict(bank="b", region="r", market="m", line="l"); bad = []
        for (k, lev, i), x in A[A.metric.isin(X13["series"])].groupby(["metric", "level", "id"]):
            s13 = X13["series"][k].get("b" if lev == "bank" else f"{code13[lev]}{i}"); bad += [f"{k} {lev} {i}"] if s13 is None or not all(near(a, b) for a, b in zip(s13[0] + s13[1], list(x.actual.tail(24)) + list(x.plan.tail(24)))) else []
        ck(g, "Every headline figure on tab 13 equals the headline file, business lines included", not bad and set(X13["series"]) >= {d["key"] for d in metrics.D if d["tab"] == 13}, bad[:5])
        pl = {k: np.array(v, float).reshape(24, N, 8) for k, v in X13["pl"].items()}; rev = pl["net_interest_income"] + pl["fee_income"]; opx = sum(pl[c] for c in ("people_cost", "technology_cost", "marketing_cost", "other_cost", "fraud_loss")); cc = pl["net_charge_off"] + pl["reserve_build"]; ni = rev - opx - cc - pl["tax"]
        P13 = pd.read_csv(f"{ROOT}/ops/kestriva/mart/profit.csv.gz"); P13 = P13[P13.month.isin(sh["months"])]; lm = sh["months"]
        qok = all(abs(ni[q["at"]].sum() - P13[P13.month.isin([lm[t] for t in q["at"]])].net_income.sum()) < 400 and abs(rev[q["at"]].sum(axis=(0, 1)) - P13[P13.month.isin([lm[t] for t in q["at"]])].groupby("line").revenue.sum().reindex(range(8)).to_numpy()).max() < 400 for q in X13["quarters"])
        ck(g, "Tab 13: every quarter equals the sum of its months (bank net income, revenue by business line)", qok and all(len(q["at"]) == 3 for q in X13["quarters"] if q["full"]) and sum(len(q["at"]) for q in X13["quarters"]) == 24)
        bn = np.array(T["series"]["net_income"]["b"][0], float); ck(g, "Tab 13: profit cells add to the bank's net income on tab 1 and in the balance sheet", np.abs(ni.sum((1, 2)) - bn).max() < 300 and np.abs(np.array(X13["bs"]["net_income"], float) - bn).max() < 300, f"largest gap {np.abs(ni.sum((1, 2)) - bn).max():,.0f}")
        yr = str(T["year"]["year"]); at = [t for t, m in enumerate(lm) if m.startswith(yr)]; S1 = T["series"]["net_income"]; gaps = []
        for sc in ["b"] + [f"r{i}" for i in range(len(C.REGIONS))] + [f"m{i}" for i in range(N)]:
            base = sum(S1[sc][1][t] for t in at); parts = sum(sum(S1[f"l{n}" + ("" if sc == "b" else sc)][1][t] for t in at) for n in range(8)); gaps.append(abs(parts - base) / max(abs(base), 1))
        ck(g, "Tab 13: plans by business line add to the plan of the bank, each region and each market (gap to plan bridge)", max(gaps) < 1e-4, f"largest {max(gaps):.2e}")
        ck(g, "Tab 13: medium-term ambitions name headline figures; quarterly return and capital figures are inside plausible ranges", all(a["key"] in {d["key"] for d in metrics.D} for a in X13["ambitions"]) and all(5 < 1200 * ni[q["at"]].sum() / pl["equity"][q["at"]].sum() < 35 for q in X13["quarters"] if q["full"]))
    c = T["capital"]; ck(g, "Income, costs, credit and tax lead to net income", abs(c["net_interest_income"][-1] + c["fee_income"][-1] - c["operating_cost"][-1] - c["credit_cost"][-1] - c["tax"][-1] - T["series"]["net_income"]["b"][0][-1]) <= 5)
    ck(g, "Peer ranges run from weaker to stronger", all((np.diff(v) > 0).all() if metrics.D[[d["key"] for d in metrics.D].index(k)]["better"] == "higher" else (np.diff(v) < 0).all() for k, v in T["peers"].items()))


def deep():
    """Build a 1/20 copy to the month before, to today, and three months ahead. Shared months must be identical."""
    g = "Frozen history"; P = []; last = C.T - 1
    with tempfile.TemporaryDirectory() as d:
        for t in (last - 1, last, last + 3):
            e = dict(os.environ, KESTRIVA_SCALE=".05", KESTRIVA_LAST=C.mname(t)); r = subprocess.run([sys.executable, f"{HERE}/generate.py", f"{d}/{t}"], env=e, cwd=HERE, capture_output=True, text=True)
            if r.returncode: return ck(g, "Small rebuild runs", False, r.stderr[-300:])
            P.append(archive.prints(f"{d}/{t}"))
    ck(g, "Adding a month leaves every earlier month identical", all(P[1][m] == v for m, v in P[0].items()), f"{len(P[0])} months compared"); ck(g, "Running three months ahead leaves history identical", all(P[2][m] == v for m, v in P[1].items()) and len(P[2]) == len(P[1]) + 3, f"{len(P[1])} months compared")


def main(mart, out, do_deep):
    M = metrics.load(mart); M.pop("fraud_rate", None); S = M.pop("transaction_stream"); about = json.load(open(f"{mart}/about.json")); A = pd.read_csv(f"{out}/headlines.csv.gz"); F = pd.read_csv(f"{out}/forecast.csv.gz"); head = json.load(open(f"{out}/headlines.json"))["headlines"]
    integrity(M, about); accounting(M); plausible(M, A); cross(M, A); plan(A, F, head); bad = archive.verify(mart, out); ck("Frozen history", "Frozen months match the archive", not bad, bad[:4] or f"{len(archive.read()['months'])} months")
    if do_deep: deep()
    if mart == "mart": pages(A, F, head)
    wording(); fails = [r for r in RES if not r["ok"]]
    for r in RES: print(("PASS " if r["ok"] else "FAIL ") + f"{r['group']:<22} {r['check']}" + (f"  ({r['detail'][:170]})" if r["detail"] else ""))
    print(f"\n{len(RES) - len(fails)} of {len(RES)} checks passed"); json.dump(dict(month=C.LAST, passed=len(RES) - len(fails), total=len(RES), results=RES), open(f"{out}/checks.json", "w"), indent=1, ensure_ascii=False); return not fails


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]; sys.exit(0 if main(a[0] if a else "mart", a[1] if len(a) > 1 else "out", "--deep" in sys.argv) else 1)
