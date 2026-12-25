"""Kestriva Bank synthetic dataset: about 10 million records built month by month.
Families: customers, accounts, card applications and cards, loan applications and loans, wealth accounts, cases.
Each month draws from its own seed and only looks backwards, so adding a month never changes an earlier one.
Output: tidy monthly summary tables (mart/<table>.csv.gz). Money is in US dollars unless a column says otherwise."""
import sys, time, json, os
import numpy as np, pandas as pd
import config as C
from engine import run as run_engine, rng, season, WARM

NM, NR = C.NM, 5
f4, i1, i2, i4 = np.float32, np.int8, np.int16, np.int32
LOANWARM = 36                                   # months the opening book is run before the first reported month
t_start = time.time()


def log(*a): print(f"[{time.time() - t_start:6.0f}s]", *a, flush=True)


class Store:
    """Column store whose rows are only ever appended."""
    def __init__(self): self.n = 0; self.c = {}
    def add(self, **kw):
        k = len(next(iter(kw.values())))
        for a, v in kw.items():
            self.c[a] = v if a not in self.c else np.concatenate([self.c[a], v.astype(self.c[a].dtype, copy=False)])
        self.n += k
    def __getattr__(self, a):
        try: return self.__dict__["c"][a]
        except KeyError: raise AttributeError(a)


class Mart:
    def __init__(self): self.t = {}
    def add(self, table, t, dims, sizes, **meas):
        """dims: names; sizes: cells per dim; meas: arrays of shape prod(sizes). Empty cells are dropped."""
        n = int(np.prod(sizes)); idx = np.unravel_index(np.arange(n), sizes)
        M = np.column_stack([np.asarray(v, dtype=float).reshape(n) for v in meas.values()])
        keep = np.abs(M).sum(1) > 0
        d = {"month": np.repeat(C.mname(t), keep.sum())}
        d.update({a: ix[keep] for a, ix in zip(dims, idx)}); d.update({k: M[keep, j] for j, k in enumerate(meas)})
        self.t.setdefault(table, []).append(pd.DataFrame(d))
    def frames(self): return {k: pd.concat(v, ignore_index=True) for k, v in self.t.items()}


def pick(r, p, n=None):
    """Draw a category per row from a probability table (rows x categories)."""
    c = np.cumsum(p, axis=1); c /= c[:, -1:]
    return (c > r.random(len(p))[:, None]).argmax(1).astype(i1)


def bc(key, size, w=None): return np.bincount(key, weights=w, minlength=size)


class CustomerPicker:
    """Draws live customers of a given market and kind (person, affluent person, business) for a new product."""
    def __init__(self, cu):
        live = np.flatnonzero(cu.live); kind = np.where(cu.seg[live] >= 3, 1, 0)
        k = cu.mkt[live].astype(int) * 2 + kind
        o = np.argsort(k, kind="stable"); self.ids = live[o]; cnt = bc(k, NM * 2); self.end = cnt.cumsum(); self.start = self.end - cnt
    def draw(self, r, mkt, biz):
        k = mkt.astype(int) * 2 + biz.astype(int); s, e = self.start[k], self.end[k]
        return self.ids[s + (r.random(len(k)) * (e - s)).astype(int)]


# how each offer is aimed today, how readily each segment says yes unasked, and how far an offer moves it (rows: OFFERS, columns: SEGMENTS)
OFFER_AIM = np.array([[1.4, 1.2, .5, 0, 0], [.15, .6, 3.0, 0, 0], [1.0, 1.1, 1.2, 0, 0], [1.1, 1.2, .5, 0, 0], [.8, .9, 1.6, 0, 0], [1.2, .8, 1.3, 1.6, 2.0]])
OFFER_BASE = np.array([[1.1, 1.0, .6, 0, 0], [.3, .7, 1.5, 0, 0], [1.2, 1.0, .8, 0, 0], [1.3, 1.0, .5, 0, 0], [.9, .8, 1.6, 0, 0], [1.2, .7, 1.2, 1.3, 1.2]])
OFFER_LIFT = np.array([[1.3, 1.0, .3, 0, 0], [.2, .6, 1.7, 0, 0], [.8, 1.0, 1.4, 0, 0], [1.2, 1.0, .4, 0, 0], [1.4, .8, 1.2, 0, 0], [1.1, .5, 1.3, 1.7, 1.5]])


def share_out(r, cell, seg, weight, want, size):
    """Pick want[cell] rows from each cell, likelier rows first, and count them by segment. Never picks more than a cell holds."""
    key = np.log(np.maximum(r.random(len(cell)), 1e-12)) / weight; o = np.lexsort((-key, cell)); c = cell[o]
    start = np.searchsorted(c, np.arange(size)); took = np.zeros(len(cell), bool); took[o] = np.arange(len(c)) - start[c] < want[c]
    return took, bc(cell[took] * 5 + seg[took], size * 5)


def cross_sell(mart, t, cu, ac, cr, wl, w0, offers, base, lift, worth):
    """What each customer holds, who qualifies for more, and the offers split by segment. Reads the month-end records; draws from its own seed."""
    fam = np.zeros(cu.n, np.int64); fam[ac.cust[ac.live & (ac.typ != 3)]] |= 1; fam[ac.cust[ac.live & (ac.typ == 3)]] |= 2
    on = (cr.st >= 1) & (cr.st <= 5); fam[cr.cust[on & (cr.prod == 4)]] |= 4; fam[cr.cust[on & (cr.prod < 4)]] |= 8; fam[wl.cust[wl.live]] |= 16
    lv = np.flatnonzero(cu.live); k = (cu.mkt[lv].astype(int) * 5 + cu.seg[lv]) * 32 + fam[lv]; mb = cu.main[lv]
    mart.add("products_held", t, ["market", "segment", "held"], [NM, 5, 32], customers=bc(k, NM * 160), main_bank=bc(k[mb], NM * 160))
    q = ac.live & (ac.typ < 3) & (ac.bal > 21000 * C.MONEY[ac.mkt]); ka = ac.mkt[q].astype(int) * 3 + ac.typ[q]; mart.add("premium_ready", t, ["market", "acct"], [NM, 3], accounts=bc(ka, NM * 3), balance=bc(ka, NM * 3, ac.bal[q].astype(float)))
    dep = bc(ac.cust[ac.live], cu.n, ac.bal[ac.live].astype(float)); p = cu.live & (cu.seg < 3) & ((fam & 16) == 0) & (dep > 6000 * C.MONEY[cu.mkt]); kp = cu.mkt[p].astype(int) * 3 + cu.seg[p]
    mart.add("investor_pool", t, ["market", "segment"], [NM, 3], customers=bc(kp, NM * 3), balance=bc(kp, NM * 3, dep[p]))
    kw = wl.mkt.astype(int) * 3 + wl.seg; lw = wl.live; new = np.arange(wl.n) >= w0
    mart.add("wealth_segment", t, ["market", "segment"], [NM, 3], accounts=bc(kw[lw], NM * 3), opened=bc(kw[new], NM * 3), first_time=bc(kw[new & wl.first], NM * 3), assets=bc(kw[lw], NM * 3, wl.ast[lw].astype(float)))
    # offers: each contact belongs to a segment; openers, takers and the control group's takers are picked from them
    r = rng(20, t); n5 = bc(cu.mkt[lv].astype(int) * 5 + cu.seg[lv], NM * 5).reshape(NM, 1, 5); aim = n5 * OFFER_AIM[None]; aim = (aim / aim.sum(2, keepdims=True)).reshape(-1, 5); tg, seen, tak, ct, ctk = [x.reshape(-1).astype(int) for x in offers]; Z = NM * 6; o = np.arange(Z) % 6
    def people(n): cell = np.repeat(np.arange(Z), n); return cell, pick(r, aim[cell]).astype(int)
    c1, s1 = people(tg); yes = (base[:, None] * OFFER_BASE + lift.mean(0)[:, None] * OFFER_LIFT); w_open = np.array([1.1, 1.0, .9, .8, .8])
    op, n_open = share_out(r, c1, s1, w_open[s1], seen, Z); co, so = c1[op], s1[op]; _, n_take = share_out(r, co, so, yes[o[co], so] / w_open[so], tak, Z); c2, s2 = people(ct); _, n_ctk = share_out(r, c2, s2, OFFER_BASE[o[c2], s2], ctk, Z)
    mart.add("offers_segment", t, ["market", "offer", "segment"], [NM, 6, 5], offered=bc(c1 * 5 + s1, Z * 5), opened=n_open, taken=n_take, control=bc(c2 * 5 + s2, Z * 5), control_taken=n_ctk, value=n_take.reshape(NM, 6, 5) * worth[None, :, None] * C.MONEY[:, None, None])


# ------------------------------------------------------------------ the card journey in detail (night 5)
#                      marketing by channel: app, web, branch, partners, pre-approved, phone;   handling effort per check at each of the ten gates
CARD_MKT = np.array([1., 1.1, .5, 1.9, .35, .8]); CARD_SHARE = .20; CARD_WORK = np.array([.8, 1.6, .25, .35, 1.3, 2.4, .3, 14., 1.2, 4.5])
SPEED = [.25, .5, 1., 4., 24.]                       # hours: edges of the six speed bands


def card_journey(mart, t, cols, h, cr, old, spent, marketing):
    """The ten card gates by market, channel and segment, with cost, speed, underwriting desk and offers. Reads the month's applications; draws nothing."""
    c = np.flatnonzero(cols["prod"] == 4); q = {k: v[c] for k, v in cols.items()}; h = h[c].astype(float); ex, mk, ch, rf, doc, thin, fr = q["ex"], q["mkt"].astype(int), q["ch"].astype(int), q["refer"], q["doc"], q["thin"], q["fraud"]
    k = (mk * 6 + ch) * 3 + q["seg"]; n = NM * 18; B = lambda f, w=None: bc(k[f], n, None if w is None else w[f]); past = lambda g: (ex == 0) | (ex > g); J = {f"passed_{g}": B(past(g)) for g in range(1, 11)}; J.update({f"hours_{g}": B(past(g - 1), h[:, g - 1]) for g in range(1, 11)})
    o = old[cr.prod[old] == 4]; ko = (cr.mkt[o].astype(int) * 6 + cr.ch[o]) * 3 + cr.seg[o]; late = cr.ever30[o]; O = lambda f: bc(ko[f], n); every = np.ones(len(o), bool)
    mart.add("card_journey", t, ["market", "channel", "segment"], [NM, 6, 3], applications=bc(k, n), **J, thin_checked=B(thin & past(5)), thin_passed=B(thin & past(6)), thin_booked=B(thin & (ex == 0)), auto_approved=B(past(7) & ~rf), auto_declined=B(ex == 7), referred=B(rf), referred_approved=B(rf & past(8)),
             ai_documents=B(doc), approved=B(past(8)), booked=B(ex == 0), limits=B(ex == 0, q["amt"].astype(float)), fraud_attempts=B(fr), fraud_caught=B(q["fcaught"]), fraud_missed=B(fr & (ex == 0)), fraud_false_stop=B(~fr & (ex == 4)),
             observed=O(every), late=O(late), thin_observed=O(cr.thin[o]), thin_late=O(cr.thin[o] & late), referred_observed=O(cr.refer[o]), referred_late=O(cr.refer[o] & late))
    # time to the virtual card: gates 1 to 9, for everyone who accepted the offer. route 0 automatic, 1 underwriter, 2 underwriter with the AI document verifier
    won = past(9); hv = h[:, :9].sum(1); route = np.where(doc, 2, np.where(rf, 1, 0)); ks = ((mk * 6 + ch) * 3 + route) * 6 + np.digitize(hv, SPEED)
    mart.add("card_speed", t, ["market", "channel", "route", "speed"], [NM, 6, 3, 6], cards=bc(ks[won], NM * 108), hours=bc(ks[won], NM * 108, hv[won]))
    kd = mk[rf] * 2 + doc[rf]; D = lambda w: bc(kd, NM * 2, w[rf].astype(float)); rfo = cr.refer[o]; kdo = (cr.mkt[o].astype(int) * 2 + cr.doc[o])[rfo]
    mart.add("card_desk", t, ["market", "with_ai"], [NM, 2], referred=D(rf), approved=D(past(8)), hours=D(h[:, 7]), fraud=D(fr), fraud_caught=D(fr & (ex == 8) & q["fcaught"]), observed=bc(kdo, NM * 2), late=bc(kdo, NM * 2, late[rfo] * 1.))
    kt = mk * 3 + q["tier"]; A = lambda f, w=None: bc(kt[f], NM * 3, None if w is None else w[f].astype(float))
    mart.add("card_offer", t, ["market", "tier"], [NM, 3], offered=A(past(8)), accepted=A(won), activated=A(ex == 0), limit_offered=A(past(8), q["amt"]), limit_accepted=A(won, q["amt"]))
    # cost: what Card Services spent on applications, shared over the channels (marketing) and over the gates by effort. Adds back to the profit and loss
    U = np.zeros((NM * 6, 11)); kc = mk * 6 + ch; U[:, 0] = bc(kc, NM * 6) * np.tile(CARD_MKT, NM)
    for g in range(1, 11):
        w = CARD_WORK[g - 1] * (np.where(ch == 2, 2.6, 1) if g == 2 else ~thin if g == 5 else thin if g == 6 else rf * np.where(doc, .62, 1) if g == 8 else 1.) * np.ones(len(ch)); s = past(g - 1); U[:, g] = bc(kc[s], NM * 6, w[s])
    U = U.reshape(NM, 6, 11); a = U[:, :, 0].sum(1); z = U[:, :, 1:].sum((1, 2)); U[:, :, 0] *= (spent * marketing / np.maximum(a, 1))[:, None]; U[:, :, 1:] *= (spent * (1 - CARD_SHARE) / np.maximum(z, 1))[:, None, None]
    mart.add("card_cost", t, ["market", "channel", "gate"], [NM, 6, 11], cost=U)


# ------------------------------------------------------------------ the loan journeys in detail (night 6)
#                handling effort per check at each of the ten gates: home, auto, personal, small business
LOAN_WORK = np.array([[1.5, 2.2, .4, .4, 2.0, 3.0, .5, 40., 12., 60.], [1., 1.6, .25, .35, 1.3, 2.4, .3, 14., 2., 8.], [.8, 1.6, .25, .35, 1.3, 2.4, .3, 14., 1.2, 2.5], [2., 3., .5, .4, 2.5, 3.0, .6, 40., 8., 12.]])
LOAN_SHARE = np.array([.10, .14, .14, .07])          # marketing part of each loan's cost, as in the profit and loss split
LOAN_SPEED = [4., 24., 72., 168., 336.]              # hours: edges of the six bands from application to money
LTV_EDGES = [.6, .7, .8, .9]


def loan_journey(mart, t, cols, h, cr, old, spent, marketing):
    """Home, auto, personal and small-business loans through the ten gates by market, channel and segment, with time, cost, desk and offers. Reads the month's applications; draws nothing."""
    c = np.flatnonzero(cols["prod"] < 4); q = {k: v[c] for k, v in cols.items()}; h = h[c].astype(float); ex, mk, ch, pr = q["ex"], q["mkt"].astype(int), q["ch"].astype(int), q["prod"].astype(int); rf, doc, thin, fr = q["refer"], q["doc"], q["thin"], q["fraud"]; amt = q["amt"].astype(float)
    k = ((mk * 4 + pr) * 6 + ch) * 5 + q["seg"]; n = NM * 120; B = lambda f, w=None: bc(k[f], n, None if w is None else w[f]); past = lambda g: (ex == 0) | (ex > g); J = {f"passed_{g}": B(past(g)) for g in range(1, 11)}; J.update({f"hours_{g}": B(past(g - 1), h[:, g - 1]) for g in range(1, 11)}); on = ex == 0
    o = old[cr.prod[old] < 4]; ko = ((cr.mkt[o].astype(int) * 4 + cr.prod[o]) * 6 + cr.ch[o]) * 5 + cr.seg[o]; late = cr.ever30[o]; O = lambda f: bc(ko[f], n); every = np.ones(len(o), bool)
    mart.add("loan_journey", t, ["market", "product", "channel", "segment"], [NM, 4, 6, 5], applications=bc(k, n), **J, thin_checked=B(thin & past(5)), thin_passed=B(thin & past(6)), thin_booked=B(thin & on), auto_approved=B(past(7) & ~rf), auto_declined=B(ex == 7), referred=B(rf), referred_approved=B(rf & past(8)),
             ai_documents=B(doc), approved=B(past(8)), booked=B(on), amount=B(on, amt), amount_offered=B(past(8), amt), amount_accepted=B(past(9), amt), fraud_attempts=B(fr), fraud_caught=B(q["fcaught"]), fraud_missed=B(fr & on), fraud_false_stop=B(~fr & (ex == 4)), observed=O(every), late=O(late), thin_observed=O(cr.thin[o]), thin_late=O(cr.thin[o] & late))
    # where the time goes for loans that were paid out: checks (gates 1 to 7), underwriter, offer, payout
    kp = (mk * 4 + pr) * 6 + ch; Q = NM * 24; H = lambda a, b: bc(kp[on], Q, h[on, a:b].sum(1)); mart.add("loan_time", t, ["market", "product", "channel"], [NM, 4, 6], loans=bc(kp[on], Q), hours_checks=H(0, 7), hours_underwriter=H(7, 8), hours_offer=H(8, 9), hours_payout=H(9, 10))
    ks = kp[on] * 6 + np.digitize(h[on].sum(1), LOAN_SPEED); mart.add("loan_speed", t, ["market", "product", "channel", "speed"], [NM, 4, 6, 6], loans=bc(ks, Q * 6))
    kd = (mk * 4 + pr)[rf] * 2 + doc[rf]; D = lambda w: bc(kd, NM * 8, w[rf].astype(float)); ro = cr.refer[o]; kdo = ((cr.mkt[o].astype(int) * 4 + cr.prod[o]) * 2 + cr.doc[o])[ro]
    mart.add("loan_desk", t, ["market", "product", "with_ai"], [NM, 4, 2], referred=D(rf), approved=D(past(8)), hours=D(h[:, 7]), fraud=D(fr), fraud_caught=D(fr & (ex == 8) & q["fcaught"]), observed=bc(kdo, NM * 8), late=bc(kdo, NM * 8, late[ro] * 1.))
    z = on & (pr == 0); kl = mk[z] * 5 + np.digitize(q["ltv"][z], LTV_EDGES); mart.add("home_ltv", t, ["market", "ltv_band"], [NM, 5], loans=bc(kl, NM * 5), amount=bc(kl, NM * 5, amt[z]))
    # cost: what each business line spent on loan applications, shared over channels (marketing) and gates (effort). Adds back to the profit and loss
    U = np.zeros((Q, 11)); U[:, 0] = bc(kp, Q) * np.tile(CARD_MKT, NM * 4); W = LOAN_WORK[pr]
    for g in range(1, 11):
        w = W[:, g - 1] * (np.where(ch == 2, 2.6, 1) if g == 2 else ~thin if g == 5 else thin if g == 6 else rf * np.where(doc, .62, 1) if g == 8 else 1.); s = past(g - 1); U[:, g] = bc(kp[s], Q, w[s])
    U = U.reshape(NM, 4, 6, 11); a = U[..., 0].sum(2); z = U[..., 1:].sum((2, 3)); U[..., 0] *= (spent * LOAN_SHARE * marketing[:, None] / np.maximum(a, 1))[:, :, None]; U[..., 1:] *= (spent * (1 - LOAN_SHARE) / np.maximum(z, 1))[:, :, None, None]
    mart.add("loan_cost", t, ["market", "product", "channel", "gate"], [NM, 4, 6, 11], cost=U)


# ------------------------------------------------------------------ customers
SEGP = np.array([.27, .52, .125, .072, .013])
AGEP = np.array([[.42, .48, .10, 0, 0], [.08, .24, .33, .22, .13], [.02, .14, .36, .32, .16]])


def new_customers(r, mkt, joined, t):
    n = len(mkt)
    seg = r.choice(5, n, p=SEGP).astype(i1)
    biz = seg >= 3
    age = np.full(n, 5, i1); p = ~biz; age[p] = pick(r, AGEP[seg[p]])
    dg = C.DIGI[mkt] + .0035 * max(t, -24)
    ch = pick(r, np.column_stack([.36 * dg, .15 * dg, .27 - .0015 * t + 0 * dg, .15 + .001 * t + 0 * dg, np.full(n, .03), np.full(n, .04)]))
    emer = C.MONEY[mkt] < .6
    thin = (r.random(n) < np.where(seg == 0, .34, np.where(seg == 1, .12, .04)) * np.where(emer, 1.5, .7)) & p
    z = (r.standard_normal(n) + .12 * (seg == 0) - .30 * (seg == 2) + .25 * thin + .10 * (ch == 3) - .20 * (ch == 4)).astype(f4)
    bureau = np.clip(690 - 48 * (.72 * z + .69 * r.standard_normal(n)) - 14 * (C.RISK[mkt] - 1), 300, 850).astype(i2)
    bureau[thin] = 0
    dig = r.random(n) < np.clip(np.array([.93, .74, .84, .80, .88])[seg] * C.DIGI[mkt] ** 1.5 * np.where(age == 4, .62, 1), 0, .97)
    mob = dig & (r.random(n) < np.array([.95, .85, .84, .72, .62])[seg])
    main = r.random(n) < np.array([.38, .47, .43, .48, .44])[seg] * (.62 if joined is None else 1.) * C.MAINF[mkt]
    return dict(mkt=mkt.astype(i1), seg=seg, age=age, ch=ch, thin=thin, z=z, bureau=bureau, dig=dig, mob=mob, main=main,
                live=np.ones(n, bool), credit=np.zeros(n, i1), join=(np.full(n, t, i2) if joined is None else joined.astype(i2)))


# ------------------------------------------------------------------ accounts
BAL0 = np.array([2600., 6400., 3300., 46000., 27000.]); SIG = np.array([1.0, 1.15, .85, .65, 1.25])
BETA = np.array([.08, .60, .15, .74, .28])         # share of the policy rate paid to the customer


def new_accounts(r, cu, cust, t, opened):
    seg = cu.seg[cust]; n = len(cust)
    typ = pick(r, np.array([[.44, .27, .28, .01, 0], [.37, .36, .24, .03, 0], [.22, .34, .16, .28, 0], [0, 0, 0, 0, 1.], [0, 0, 0, 0, 1.]])[seg])
    mk = cu.mkt[cust]
    bal = BAL0[typ] * C.MONEY[mk] * np.array([.55, 1, 2.0, .62, 3.4])[seg] * np.exp(SIG[typ] * r.standard_normal(n) - SIG[typ] ** 2 / 2)
    return dict(cust=cust.astype(i4), mkt=mk, typ=typ, ch=cu.ch[cust], bal=bal.astype(f4), open=opened.astype(i2), live=np.ones(n, bool), quiet=(np.where(r.random(n) < .075, r.integers(1, 13, n), 0) if t < 0 else np.zeros(n, int)).astype(i1))


# ------------------------------------------------------------------ credit applications and the credit book
#            home   auto  personal SME   card
TICK = np.array([168000., 17500., 6200., 52000., 0]); TSIG = np.array([.45, .40, .65, .80, 0])
TERM = np.array([264, 54, 36, 42, 0])
SPREAD = np.array([1.75, 3.1, 7.6, 3.6, 13.8]); LGDX = np.array([.16, .48, 1., .70, 1.])      # share of balance charged off after collateral
HAZ = np.array([.0070, .0200, .0360, .0205, .0410]); WO_AFTER = np.array([15, 6, 4, 6, 3])
MIXCH = np.array([[.16, .16, .44, .13, .05, .06], [.24, .13, .22, .31, .06, .04], [.40, .13, .13, .17, .13, .04], [.16, .22, .40, .10, .07, .05], [.37, .15, .13, .18, .14, .03]])
HOURS = np.array([[.3, .4, .1, .05, .1, 1.0, .1, 46, 30, 130], [.2, .25, .05, .03, .05, .5, .05, 10, 4, 18], [.08, .10, .03, .02, .03, .3, .02, 6, .6, 2.5],
                  [.5, 1.2, .2, .05, .2, 1.5, .2, 34, 14, 40], [.07, .08, .02, .02, .03, .25, .02, 5, .2, .4]])
LIM = np.array([2300., 4600., 11500.])


def new_credit(r, cu, pk, mkt, prod, m, t, opening=False):
    """One application per row: walks the ten gates in order. Returns the application columns."""
    n = len(mkt); cust = pk.draw(r, mkt, prod == 3); seg = cu.seg[cust]; z = cu.z[cust]; thin = cu.thin[cust] | False
    tt = max(t, -6)
    cp = MIXCH[prod] * np.array([1 + .012 * tt, 1 + .003 * tt, 1 - .011 * tt, 1 + .006 * tt, 1 + .008 * tt, 1.]).clip(.5)
    cp[:, :2] *= C.DIGI[mkt][:, None]
    ch = pick(r, cp)
    pre = ch == 4
    frp = .0135 * C.FRAUD[mkt] * (m["fraud"][mkt] if m else 1.) * np.array([1.1, 1.2, .55, 1.8, .15, .8])[ch] * np.array([.7, .9, 1.2, 1.0, 1.15])[prod]
    fraud = r.random(n) < frp
    u = r.random((n, 9), dtype=f4); ex = np.zeros(n, i1)                   # 0 = passed every gate, else the gate (1-10) where it stopped
    def stop(g, mask): ex[(ex == 0) & mask] = g
    stop(1, u[:, 0] < np.array([.09, .07, .06, .08, .07])[prod] * np.where(pre, .35, 1) * np.where(ch == 1, 1.5, 1))
    stop(2, u[:, 1] < np.array([.045, .04, .05, .07, .05])[prod] * np.where(ch == 2, .45, 1) * np.where(pre, .1, 1) + .10 * fraud)
    stop(3, u[:, 2] < .006 + .05 * fraud)
    fscore = 2.35 * fraud + r.standard_normal(n)                            # higher = more suspicious
    fstop = fscore > 2.30; stop(4, fstop)
    band_b = 48 * (.82 * z + .572 * r.standard_normal(n)); bureau = np.where(thin, 640, 690 - band_b - 14 * (C.RISK[mkt] - 1))
    stop(5, ~thin & (bureau < 572))
    alt = 600 - 42 * (.70 * z + .71 * r.standard_normal(n)); stop(6, thin & (alt < 572))
    app = 600 - 44 * (.88 * z + .475 * r.standard_normal(n)) + 6 * pre
    cut = np.array([0, -4, 2, 0, 0])[prod] + (2.5 if m is not None and m["phase"] == 2 else 0)
    comb = .55 * app + .45 * np.where(thin, alt, bureau - 90) - cut          # dual-score index, centred near 600
    hi, lo = np.array([640, 607, 604, 640, 603])[prod] - 14 * pre, np.array([574, 572, 575, 576, 577])[prod]
    stop(7, comb < lo)
    refer = (ex == 0) & (comb < hi)
    doc = refer & (t >= 13) & (r.random(n) < np.clip(.18 + .035 * (t - 13), 0, .75))       # AI document verifier live from January 2026
    caught8 = refer & fraud & (u[:, 6] < np.where(doc, .80, .42)); stop(8, caught8)
    stop(8, refer & (u[:, 7] > np.clip(.62 + .011 * (comb - 590), .12, .93)))
    stop(9, u[:, 8] < np.array([.16, .13, .13, .18, .12])[prod] * np.where(pre, .6, 1))
    act = r.random(n) < np.where(prod == 4, .885, .955); stop(10, ~act)
    h = HOURS[prod] * np.exp(.5 * r.standard_normal((n, 10), dtype=f4)); h[:, 1] *= np.where(ch == 2, 5, 1); h[:, 5] *= thin
    h[:, 7] *= refer * np.where(doc, .55, 1.) ; h[:, 9] *= np.where(ch == 2, 1.25, .95)
    h = h.astype(f4)
    tier = np.where(prod == 4, np.where(seg == 2, 1 + (r.random(n) < .55), (r.random(n) < np.where(seg == 1, .38, .22)).astype(int)), 0).astype(i1)
    e = np.exp(TSIG[prod] * r.standard_normal(n) - TSIG[prod] ** 2 / 2) * np.array([.8, 1, 1.75, .6, 2.6])[seg]
    amt = np.where(prod == 4, LIM[tier] * C.MONEY[mkt] * np.exp(.35 * r.standard_normal(n)) * np.clip(1 - .10 * z, .5, 1.5), TICK[prod] * C.MONEY[mkt] * e)
    ltv = np.where(prod == 0, np.clip(.71 + .10 * r.standard_normal(n), .25, .95), 0)
    b5 = np.clip(((bureau - 590) / 30).astype(int), 0, 4); b5 = np.where(thin, 5, b5); a5 = np.clip(((app - 540) / 25).astype(int), 0, 4)
    d10 = lambda x, c, s: np.clip(((x - c) / s + 5).astype(int), 0, 9).astype(i1)
    return dict(cust=cust.astype(i4), mkt=mkt.astype(i1), prod=prod.astype(i1), seg=seg, age=cu.age[cust], ch=ch, app=np.full(n, t, i2), ex=ex, fraud=fraud, thin=thin, z=z,
                refer=refer, doc=doc, auto=(ex == 0) & ~refer, a5=a5.astype(i1), b5=b5.astype(i1), s_app=d10(app, 600, 14), s_bur=d10(bureau, 690, 15), s_alt=d10(alt, 600, 13),
                s_frd=d10(-fscore, -.2, .42), fcaught=fraud & (((ex == 4) & fstop) | ((ex == 8) & caught8)), hrs=h.sum(1), tier=tier, amt=amt.astype(f4), ltv=ltv.astype(f4)), h


def outstanding(prod, amt, k, term, yld):
    """Scheduled balance after k months: straight annuity at the product's rate."""
    i = np.maximum(yld, .5) / 1200; g = (1 + i) ** term; gk = (1 + i) ** np.minimum(k, term)
    return amt * (g - gk) / (g - 1)


# ------------------------------------------------------------------ helpers for the profit and loss
COV = np.array([[.0010, .020, .16], [.0055, .075, .42], [.0135, .16, .72], [.0075, .095, .50], [.0190, .19, .78]])
RW = np.array([.32, .75, .75, .85, .75])


def main(outdir):
    T = C.T; S = C.SCALE; M = {m["t"]: m for m in run_engine(T)}; mart = Mart(); rec = {}
    # ---- macro table
    for t in range(0, T):
        m = M[t]
        mart.add("market_conditions", t, ["market"], [NM], rate=m["rate"], unemployment=m["unemp"], demand=m["demand"], fraud_pressure=m["fraud"], rival_rate_extra=m["war"],
                 marketing=m["marketing"], price_gap=m["gap"], arrears_pressure=m["arrears"])
    # ---- opening stock
    r = rng(2, -99); n = int(C.OPEN["customers"] * S)
    mk = r.choice(NM, n, p=C.W); joined = -1 - np.minimum(r.geometric(.017, n), 140)
    cu = Store(); cu.add(**new_customers(r, mk, joined, -1))
    ac = Store(); n = int(C.OPEN["accounts"] * S); cust = np.sort(r.permutation(cu.n)[:min(n, cu.n)]); extra = r.integers(0, cu.n, max(0, n - len(cust)))
    cust = np.concatenate([cust, extra]); ac.add(**new_accounts(r, cu, cust, -1, cu.join[cust]))
    cr = Store(); pk = CustomerPicker(cu)
    r = rng(3, -99); ncard, nloan = int(C.OPEN["cards"] * S), int(C.OPEN["loans"] * S)
    prod = np.concatenate([np.full(ncard, 4), r.choice(4, nloan, p=[.165, .225, .495, .115])])
    mk = np.zeros(len(prod), int)
    for p_ in range(5): s_ = prod == p_; mk[s_] = r.choice(NM, int(s_.sum()), p=C.W * C.TILT[:, p_])
    cols, _ = new_credit(r, cu, pk, mk, prod, None, -1, True)
    # opening records are products already live: keep only approved ones by redrawing risk from the approved pool
    ok = np.flatnonzero(cols["ex"] == 0); order = {}
    take = np.empty(len(prod), int); key = cols["prod"].astype(int)
    for p in range(5):
        pool = ok[key[ok] == p]; need = np.flatnonzero(key == p); take[need] = pool[r.integers(0, len(pool), len(need))]
    cols = {k: v[take] for k, v in cols.items()}; cols["fraud"][:] = False
    # two records may share a customer; amounts are redrawn so each record stands alone
    nn = len(prod); cols["amt"] = (cols["amt"] * np.exp(.12 * r.standard_normal(nn))).astype(f4)
    mob = np.where(cols["prod"] == 4, r.integers(1, 72, nn), (r.random(nn) ** 1.15 * np.array([90, 50, 34, 40, 0])[cols["prod"]]).astype(int) + 1)
    cols["app"] = (-mob).astype(i2)
    def book_cols(c, t):
        k = len(c["ex"]); live = c["ex"] == 0
        return dict(st=np.where(live, 1, 0).astype(i1), n90=np.zeros(k, i1), ever30=np.zeros(k, bool), ever60=np.zeros(k, bool), bal=np.zeros(k, f4), lim=np.where(c["prod"] == 4, c["amt"], 0).astype(f4),
                    rev=np.zeros(k, bool), eb=np.zeros(k, i1), b1=np.full(k, -1, i1), b2=np.full(k, -1, i1), b3=np.full(k, -1, i1), hard=np.zeros(k, bool))
    cr.add(**cols, **book_cols(cols, 0)); r = rng(4, -99); cr.rev[:] = r.random(cr.n) < np.clip(.46 + .10 * cr.z, .1, .9)
    wl = Store(); n = int(C.OPEN["wealth"] * S); r = rng(5, -99)
    def new_wealth(r, n, t, m):
        live = np.flatnonzero(cu.live & (cu.seg < 3)); w = np.array([.8, 1.0, 5.5])[cu.seg[live]] * np.sqrt(C.MONEY[cu.mkt[live]]); c = w.cumsum()
        cust = live[np.minimum(np.searchsorted(c, r.random(n) * c[-1]), len(live) - 1)]; seg = cu.seg[cust]
        adv = r.random(n) < np.array([.04, .16, .46])[seg]
        a = np.array([1500., 6500., 46000.])[seg] * np.where(adv, 2.4, .8) * C.MONEY[cu.mkt[cust]] * np.exp(1.0 * r.standard_normal(n) - .5)
        return dict(cust=cust.astype(i4), mkt=cu.mkt[cust], seg=seg, adv=adv, ast=a.astype(f4), first=r.random(n) < np.array([.72, .48, .17])[seg], live=np.ones(n, bool), open=np.full(n, t, i2))
    wl.add(**new_wealth(r, n, -1, None))
    np.add.at(cu.credit, cr.cust[cr.st > 0], 1)
    cs = Store(); case_n = np.zeros(8, int)
    log("opening stock", cu.n, ac.n, cr.n, wl.n)

    prev = {}; equity = None; team_fte = None; sample = []
    au = audit_open(); 
    recovery_pool = np.zeros((NM, 5))

    def book_step(t, r, emit):
        """Move every credit product one month: pay, miss, cure, roll, charge off, close."""
        m = M[max(t, -WARM)]; st = cr.st; p = cr.prod.astype(int); mk = cr.mkt.astype(int); card = p == 4
        k = np.maximum(t - cr.app, 0); on = (st >= 1) & (st <= 5) & (cr.app <= t); idx = np.flatnonzero(on)
        P, K, MK, Z = p[idx], k[idx], mk[idx], cr.z[idx]; s0 = st[idx].copy(); n = len(idx)
        term = TERM[P]; yld = m["rate"][MK] * .55 + C.RATE0[MK] * .45 + SPREAD[P]
        u = r.random((n, 7), dtype=f4)
        shape = .55 + .75 * np.exp(-((K - 9) / 8.) ** 2)
        h = HAZ[P] * np.exp(1.7 * Z) * C.RISK[MK] ** .95 * m["arrears"][MK] * shape * np.where(P == 4, np.where(cr.rev[idx], 1.45, .45), 1) * (1 + .25 * np.isin(C.moy(t), [1, 2]))
        h = np.where(cr.fraud[idx], np.where(K <= 3, .6, .1), np.minimum(h, .5))
        s1 = s0.copy(); s1[(s0 == 1) & (u[:, 0] < h)] = 2
        col = {}; b = s0 - 2; d = b >= 0; bi = np.maximum(b, 0)
        strong = np.clip(1.08 - .10 * C.RISK[MK], .85, 1.05) * (1 + .003 * max(t, 0)) * np.where(P == 0, 1.12, 1.)
        selfc = d & (u[:, 1] < np.array([.50, .12, .05, .010])[bi] * np.where(cr.fraud[idx], 0, 1))
        cont = d & (u[:, 2] < np.minimum(np.array([.88, .80, .72, .60])[bi] * strong, .97)); prom = cont & (u[:, 3] < np.minimum(np.array([.70, .56, .44, .18])[bi] * strong, .95))
        kept = prom & (u[:, 4] < np.array([.80, .68, .58, .34])[bi] * np.exp(-.10 * Z)) & ~cr.fraud[idx]
        cured = selfc | kept; s1[cured] = 1; roll = d & ~cured; s1[roll & (b < 3)] = s0[roll & (b < 3)] + 1
        n90 = np.where(s1 == 5, cr.n90[idx] + 1, 0); wo = (s1 == 5) & (n90 > WO_AFTER[P]); s1[wo] = 6
        # ordinary closure: term reached, early payoff, card cancelled
        early = np.array([.0042, .0085, .0110, .0090, .0105])[P]; done = (s1 == 1) & (((P < 4) & (K >= term)) | (u[:, 5] < early)); s1[done] = 7
        # balances
        openb = cr.bal[idx].astype(float)
        nb = outstanding(P, cr.amt[idx].astype(float), K, np.maximum(term, 1), yld)
        c4 = P == 4
        rv = cr.rev[idx] ^ (c4 & (u[:, 6] < np.where(cr.rev[idx], .035, .030)))
        e = r.standard_normal(n).astype(f4)
        active = c4 & (s1 == 1) & (u[:, 2] < np.array([.66, .78, .86])[cr.tier[idx]])
        util = np.where(rv, np.clip(.46 + .09 * Z + .12 * e, .04, 1.), 0)
        spend = np.where(active, cr.lim[idx] * np.array([.105, .125, .135])[cr.tier[idx]] * season(t) * (m["demand"][MK] ** .5) * (1.045 + .045 * t / 12) * np.exp(.55 * e - .15), 0)
        cb = np.where(s1 >= 2, np.maximum(openb * 1.012, cr.lim[idx] * .25), cr.lim[idx] * util + spend * np.where(rv, .25, .92))
        nb = np.where(c4, cb, np.where(s1 >= 2, np.maximum(nb, openb), nb))
        woamt = np.where(wo, openb * LGDX[P], 0); endb = np.where((s1 >= 1) & (s1 <= 5), nb, 0)
        # limit increases for good cards
        up = c4 & (s1 == 1) & (K > 8) & (Z < .6) & (r.random(n) < .009); liminc = np.where(up, cr.lim[idx] * .25, 0); cr.lim[idx] += liminc.astype(f4)
        cr.ever30[idx] |= s1 == 3; cr.ever60[idx] |= s1 == 4
        cr.st[idx] = s1; cr.n90[idx] = n90; cr.bal[idx] = endb; cr.rev[idx] = rv
        gone = (s1 >= 6); np.subtract.at(cu.credit, cr.cust[idx[gone]], 1)
        hard = (s1 >= 3) & (s1 <= 5) & (r.random(n) < .055); cr.hard[idx] |= hard
        # behaviour score from utilisation, arrears and the customer's own risk
        bs = np.clip((5 - 1.5 * (Z * .75 + .66 * e) - 2.2 * (s1 >= 2) - .8 * (util > .7)).astype(int), 0, 9).astype(i1)
        res = dict(idx=idx, P=P, MK=MK, s0=s0, s1=s1, b=b, d=d, cont=cont, prom=prom, kept=kept, cured=cured, roll=roll, wo=wo, done=done, openb=openb, endb=endb, woamt=woamt, yld=yld, rv=rv, spend=spend,
                   active=active, liminc=liminc, up=up, hard=hard, K=K, bs=bs, term=term)
        res["old_bs"] = cr.b3[idx].copy()
        cr.b3[:] = cr.b2; cr.b2[:] = cr.b1; cr.b1[:] = -1; cr.b1[idx] = np.where(s1 <= 5, bs, -1)
        return res

    for t in range(-LOANWARM, 0): q = book_step(t, rng(6, t), False)
    # opening balance snapshot
    def reserve(P, MK, s1, endb, bs, m):
        s2x = (s1 == 1) & (bs <= 2); stage = np.where(s1 == 5, 2, np.where((s1 == 3) | (s1 == 4) | s2x, 1, 0))
        over = 1 + .35 * np.clip(m["unemp"][MK] - C.UNEMP0[MK], -1, 3) * .35
        return stage, endb * COV[P, stage] * np.sqrt(C.RISK[MK]) * np.where(stage < 2, over, 1)
    stage, resv = reserve(q["P"], q["MK"], q["s1"], q["endb"], q["bs"], M[-1])
    prev["loan"] = bc(q["MK"] * 5 + q["P"], NM * 5, q["endb"]).reshape(NM, 5); prev["res"] = bc(q["MK"] * 5 + q["P"], NM * 5, resv).reshape(NM, 5)
    prev["dep"] = bc(ac.mkt.astype(int) * 5 + ac.typ, NM * 5, ac.bal).reshape(NM, 5); prev["ast"] = bc(wl.mkt.astype(int), NM, wl.ast)
    recovery_pool += prev["loan"] * np.array([.0002, .006, .026, .009, .033])
    backlog = np.zeros((NM, 8)); log("warm-up done; loans $%.2fbn deposits $%.2fbn wealth $%.2fbn" % (prev["loan"].sum() / 1e9, prev["dep"].sum() / 1e9, prev["ast"].sum() / 1e9))

    for t in range(T):
        m = M[t]; acq = m["acq"]
        # ---------------- 1 customers join
        r = rng(10, t); nj = r.poisson(29600 * S * C.W * C.JOINF * acq); mk = np.repeat(np.arange(NM), nj); n0 = cu.n
        cu.add(**new_customers(r, mk, None, t)); cs0 = slice(n0, cu.n)
        K5 = NM * 5 * 6; kj = (cu.mkt[cs0].astype(int) * 5 + cu.seg[cs0]) * 6 + cu.ch[cs0]; joined = bc(kj, K5)
        g = np.unravel_index(np.arange(K5), (NM, 5, 6)); dgl = np.array([.90, .86, .95, .88, .97, .93])[g[2]]
        funded_flag = r.random(cu.n - n0) < np.array([.80, .76, .88, .72, .86, .82])[cu.ch[cs0]]; funded = bc(kj[funded_flag], K5)
        nb = lambda good, p: good + r.negative_binomial(np.maximum(good, 1), p) * (good > 0)       # how many started, given how many passed
        approved = nb(joined, np.clip(.955, 0, 1)); ekyc = nb(approved, .965); docs = nb(ekyc, np.clip(dgl + .0012 * t, 0, .985)); started = nb(docs, np.array([.74, .70, .90, .68, .88, .80])[g[2]])
        # ---------------- 2 customers change
        r = rng(11, t); N = cu.n; u = r.random((N, 6), dtype=f4); lv = cu.live; mkc = cu.mkt.astype(int); ten = t - cu.join
        comp = lv & (u[:, 0] < .0052 * (1 + .25 * (cu.seg >= 3)) * np.where(cu.dig, .9, 1.2) * (1 - .004 * t) * (1 + .35 * (m["fraud"][mkc] - 1)))
        leave = lv & (cu.credit <= 0) & (u[:, 1] < .0062 * np.where(cu.main, .30, 1.15) * np.where(comp, 4, 1) * (1 + .55 * m["war"][mkc]) * np.where(ten < 12, 1.4, 1) * (ten > 0))
        cu.live[leave] = False
        on = cu.live
        flip = u[:, 2]; cu.main[:] = np.where(cu.main, flip > .0085 / C.MAINF[mkc] * (1 + .4 * m["war"][mkc]), flip < .0105 * C.MAINF[mkc] ** 2 * np.where(cu.dig, 1.25, .7) * m["marketing"][mkc]) & on
        fd = u[:, 3]; cu.dig[:] = np.where(cu.dig, fd > .0050 / C.DIGI[mkc] ** 4, fd < .030 * C.DIGI[mkc] ** 4) & on
        cu.mob[:] = np.where(cu.mob, u[:, 4] > .0035, u[:, 4] < .055) & cu.dig
        visits = np.where(on, (u[:, 5] < np.where(cu.dig, .085, .40) * (1 - .011 * t)).astype(int) + (u[:, 5] < np.where(cu.dig, .012, .09)), 0)
        nps_r = rng(12, t); ans = on & (nps_r.random(N) < .018); sc = nps_r.random(N) - .035 * (C.DIGI[mkc] - 1) * 4 + .18 * comp - .0016 * t + .03 * (m["fraud"][mkc] - 1); prom = ans & (sc < .505); detr = ans & (sc > .835)
        kc = (mkc * 5 + cu.seg) * 6 + cu.ch; B = lambda f: bc(kc[f], K5)
        mart.add("customers", t, ["market", "segment", "channel"], [NM, 5, 6], started=started, documents_passed=docs, ekyc_passed=ekyc, checks_passed=approved, joined=joined, funded=funded,
                 customers=B(on), left=B(leave), digital_active=B(cu.dig), mobile_active=B(cu.mob), main_bank=B(cu.main), branch_visits=bc(kc, K5, visits), complaints=B(comp), nps_answers=B(ans), promoters=B(prom), detractors=B(detr))
        co = np.clip((cu.join + 24) // 6, 0, None) + 1; co[cu.join < -24] = 0; nco = int(co.max()) + 1
        mart.add("cohorts", t, ["cohort", "segment"], [nco, 5], joined=bc(co.astype(int) * 5 + cu.seg, nco * 5), customers=bc((co.astype(int) * 5 + cu.seg)[on], nco * 5), main_bank=bc((co.astype(int) * 5 + cu.seg)[cu.main], nco * 5))
        ncust = bc(mkc[on], NM).astype(float); joined_m = bc(cu.mkt[cs0].astype(int), NM); visits_m = bc(mkc, NM, visits)
        # ---------------- 3 accounts
        r = rng(13, t); newc = np.arange(n0, cu.n); o1 = newc[r.random(len(newc)) < .80]; pk = CustomerPicker(cu)
        xs = r.poisson(ncust * .0030 * np.sqrt(acq)); mkx = np.repeat(np.arange(NM), xs); o2 = pk.draw(r, mkx, r.random(len(mkx)) < .05)
        a0 = ac.n; cust = np.concatenate([o1, o2]); ac.add(**new_accounts(r, cu, cust, t, np.full(len(cust), t)))
        A = ac.n; u = r.random((A, 4), dtype=f4); ma = ac.mkt.astype(int); was = ac.live.copy(); openbal = ac.bal.astype(float); openbal[a0:] = 0
        shut = was & (~cu.live[ac.cust] | (u[:, 0] < .0022) * (np.arange(A) < a0)); ac.live[shut] = False
        rise = .0024 + .045 * GROWTH_M[ma] + .010 * (m["demand"][ma] - 1) - .012 * m["war"][ma] * (ac.typ != 2) + .004 * (C.moy(t) == 12)
        sig = np.array([.16, .07, .18, .06, .20])[ac.typ]; e = r.standard_normal(A, dtype=f4)
        tgt = np.where(ac.live, ac.bal * np.exp(sig * e - sig ** 2 / 2 + rise * np.where(cu.main[ac.cust], 1.35, .75)), 0)
        # money leaving for investments elsewhere or at Kestriva
        shift = ac.live & (u[:, 1] < .010) & (ac.bal > 3000 * C.MONEY[ma]); moved = np.where(shift, tgt * .30, 0); tgt -= moved; kept_in = shift & (u[:, 2] < .54 + .004 * t)
        ac.bal[:] = tgt
        ac.quiet[:] = np.where(ac.live & (u[:, 3] < np.where(ac.quiet > 0, .80, np.where(cu.main[ac.cust], .006, .030))), np.minimum(ac.quiet + 1, 24), 0)
        typ0 = ac.typ.copy(); upg = ac.live & np.isin(ac.typ, (0, 1, 2)) & (ac.bal > 21000 * C.MONEY[ma]) & (u[:, 2] > .972); ac.typ[upg] = 3
        ka = ma * 5 + ac.typ; live = ac.live; Z5 = NM * 5; bal = ac.bal.astype(float)
        peer = m["rate"][:, None] * BETA[None, :] + m["war"][:, None] * np.array([.1, .8, .2, 1.0, .3]); ours = np.maximum(peer - .12 * (m["gap"][:, None] + .1) - .06 + .25 * m["war"][:, None] * 0, 0)
        dep = bc(ka[live], Z5, bal[live]).reshape(NM, 5); avgd = (dep + prev["dep"]) / 2; dint = avgd * ours / 1200
        big = np.zeros(Z5); ins = 100000.
        for j in range(5):                                                            # balance held by the largest 1% of accounts of each type, bank-wide threshold
            s = live & (ac.typ == j); q99 = np.quantile(bal[s] / C.MONEY[ma[s]], .99); big += bc(ka[s & (bal / C.MONEY[ma] >= q99)], Z5, bal[s & (bal / C.MONEY[ma] >= q99)])
        outflow = np.array([.06, .07, .05, .11, .16]); insured = bc(ka[live], Z5, np.minimum(bal[live], ins)).reshape(NM, 5); run30 = insured * outflow * .75 + (dep - insured) * outflow * 2.6
        af = live & (typ0 == 3)
        acctfee = bc(ka[live], Z5) .reshape(NM, 5) * np.array([.9, .25, .6, 9.0, 11.0]) * C.MONEY[:, None]
        mart.add("accounts", t, ["market", "acct"], [NM, 5], accounts=bc(ka[live], Z5), opened=bc(ka[a0:], Z5), closed=bc(ka[shut], Z5), quiet=bc(ka[live & (ac.quiet >= 3)], Z5), upgraded_in=bc(ka[upg], Z5), upgraded_out=bc((ma * 5 + typ0)[upg], Z5),
                 balance=dep, average_balance=avgd, interest_paid=dint, rate_paid=ours, rate_rivals=peer, fees=acctfee, insured_balance=insured, top1pct_balance=big, stress_outflow_30d=run30,
                 money_moved=bc(ka, Z5, moved), money_kept=bc(ka[kept_in], Z5, moved[kept_in]))
        kch = ma * 6 + ac.ch; mart.add("accounts_channel", t, ["market", "channel"], [NM, 6], opened=bc(kch[a0:], NM * 6), closed=bc(kch[shut], NM * 6), accounts=bc(kch[live], NM * 6), balance=bc(kch[live], NM * 6, bal[live]))
        # ---------------- 4 credit applications
        r = rng(14, t); pk = CustomerPicker(cu); c0 = cr.n
        lam = np.array([2450, 6500, 21600, 4000, 24200]) * S; df = np.maximum(m["demand"], .5)[:, None] ** np.array([1.6, 1.2, 1.0, 1.1, 1.0]) * np.exp(-np.array([.10, .05, .03, .05, .02]) * (m["rate"] - C.RATE0)[:, None])
        na = r.poisson(lam * C.W[:, None] * C.TILT * (.5 + .5 * C.JOINF)[:, None] * df * (acq / np.maximum(m["demand"], .5))[:, None]); cell = np.repeat(np.arange(NM * 5), na.reshape(-1))
        cols, h = new_credit(r, cu, pk, cell // 5, cell % 5, m, t); cr.add(**cols, **book_cols(cols, t)); nw = slice(c0, cr.n); ex = cols["ex"]; nn = len(ex)
        cr.rev[nw] = r.random(nn) < np.clip(.42 + .10 * cols["z"], .1, .9); booked = ex == 0; np.add.at(cu.credit, cols["cust"][booked], 1)
        kk = (cols["mkt"].astype(int) * 5 + cols["prod"]) * 6 + cols["ch"]; KJ = NM * 5 * 6; J = {}
        for gi in range(1, 11): J[f"passed_{gi}"] = bc(kk[(ex == 0) | (ex > gi)], KJ)
        for gi in range(1, 11): s = (ex == 0) | (ex >= gi); J[f"hours_{gi}"] = bc(kk[s], KJ, h[s, gi - 1])
        past7 = (ex == 0) | (ex > 7); rf = cols["refer"]
        apr = (ex == 0) | (ex > 8)                                                     # passed every risk gate
        J.update(thin_checked=bc(kk[cols["thin"] & ((ex == 0) | (ex > 5))], KJ), thin_passed=bc(kk[cols["thin"] & ((ex == 0) | (ex > 6))], KJ), auto_approved=bc(kk[past7 & ~rf], KJ), auto_declined=bc(kk[ex == 7], KJ), referred=bc(kk[rf], KJ), referred_approved=bc(kk[rf & apr], KJ),
                 ai_documents=bc(kk[cols["doc"]], KJ), approved=bc(kk[apr], KJ), booked=bc(kk[booked], KJ), amount=bc(kk[booked], KJ, cols["amt"][booked]), hours_booked=bc(kk[booked], KJ, cols["hrs"][booked]),
                 fraud_attempts=bc(kk[cols["fraud"]], KJ), fraud_caught=bc(kk[cols["fcaught"]], KJ), fraud_missed=bc(kk[cols["fraud"] & booked], KJ), fraud_false_stop=bc(kk[~cols["fraud"] & (ex == 4)], KJ))
        mart.add("credit_journey", t, ["market", "product", "channel"], [NM, 5, 6], applications=bc(kk, KJ), **J)
        reg = C.MREG[cols["mkt"]]; cardp = (cols["prod"] == 4).astype(int); dec = (ex == 0) | (ex >= 5)
        kf = (reg * 2 + cardp) * 6 + cols["age"]; kz = ((cardp * 6 + cols["b5"]) * 5 + cols["a5"]); 
        # performance of the applications booked six months ago, seen now (older published months are never rewritten)
        old = np.flatnonzero((cr.app == t - 6) & (cr.ex == 0)) if t >= 6 else np.zeros(0, int)
        # ---------------- 5 credit book moves
        q = book_step(t, rng(6, t), True); P, MK, s0, s1 = q["P"], q["MK"], q["s0"], q["s1"]; kp = MK * 5 + P; X = lambda f, w=None: bc(kp[f], Z5, None if w is None else w[f])
        stage, resv = reserve(P, MK, s1, q["endb"], q["bs"], m); res = bc(kp, Z5, resv).reshape(NM, 5); lo = (s1 >= 1) & (s1 <= 5); endb = q["endb"]
        loan = bc(kp, Z5, endb).reshape(NM, 5); avgl = (loan + prev["loan"]) / 2; intr = bc(kp, Z5, (endb + q["openb"]) / 2 * np.where(P == 4, np.where(q["rv"] | (s1 >= 2), q["yld"], 0), q["yld"]) * np.where(s1 == 5, .3, 1) / 1200).reshape(NM, 5)
        gco = X(q["wo"], q["woamt"]).reshape(NM, 5); rec_ = recovery_pool * np.array([.030, .022, .016, .020, .015]) * (1 + .004 * t); recovery_pool[:] = recovery_pool * .93 + gco - rec_
        G = {}
        for b in range(4): G[f"balance_{b + 1}"] = X(s1 == b + 2, endb); G[f"loans_{b + 1}"] = X(s1 == b + 2)
        for b in range(4): G[f"rolled_in_{b + 1}"] = X((s1 == b + 2) & (s0 == b + 1)); G[f"cured_{b + 1}"] = X((s0 == b + 2) & (s1 == 1))
        mart.add("credit_book", t, ["market", "product"], [NM, 5], loans=X(lo), balance=loan, average_balance=avgl, interest=intr, **G, charged_off=X(q["wo"]), charge_off=gco, recovered=rec_, closed=X(q["done"]), due=X(lo & (P < 4), endb * .03),
                 stage1=X(stage == 0, endb), stage2=X(stage == 1, endb), stage3=X(stage == 2, endb), reserve_1=X(stage == 0, resv), reserve_2=X(stage == 1, resv), reserve_3=X(stage == 2, resv), reserve=res, reserve_build=res - prev["res"],
                 ltv_weighted=X(P == 0, endb * cr.ltv[q["idx"]]), hardship=X(q["hard"]))
        c4 = P == 4; kt = MK * 3 + cr.tier[q["idx"]]; Z3 = NM * 3; Y = lambda f, w=None: bc(kt[f & c4], Z3, None if w is None else w[f & c4]); spend = q["spend"]
        rewards = spend * np.array([.0035, .0105, .0150])[cr.tier[q["idx"]]]; icx = spend * np.array([.0145, .0170, .0195])[cr.tier[q["idx"]]]
        instal = spend * .045; feec = np.array([.6, 2.6, 9.5])[cr.tier[q["idx"]]] * C.MONEY[MK]
        top = c4 & q["active"] & (spend > cr.lim[q["idx"]] * .115)
        CT = dict(cards=Y(lo), opened=bc(cols["mkt"][booked & (cols["prod"] == 4)].astype(int) * 3 + cols["tier"][booked & (cols["prod"] == 4)], Z3), active=Y(q["active"]), top_of_wallet=Y(top), revolvers=Y(lo & q["rv"]), sales_volume=Y(lo, spend), balance=Y(lo, endb), limits=Y(lo, cr.lim[q["idx"]].astype(float)), limit_increases=Y(q["up"]), limit_added=Y(q["up"], q["liminc"]),
                  interest=Y(lo, (endb + q["openb"]) / 2 * np.where(q["rv"] | (s1 >= 2), q["yld"], 0) * np.where(s1 == 5, .3, 1) / 1200), interchange=Y(lo, icx), rewards=Y(lo, rewards), card_fees=Y(lo, feec), instalment_volume=Y(lo, instal), charge_off=Y(q["wo"], q["woamt"]), past_due_30=Y((s1 >= 3) & (s1 <= 5), endb))
        mart.add("cards", t, ["market", "tier"], [NM, 3], **CT); cm = {k: v.reshape(NM, 3).sum(1) for k, v in CT.items()}
        # collections by stage of lateness
        bk = q["b"]; d = q["d"]; kb = MK * 4 + np.maximum(bk, 0); D = lambda f: bc(kb[f], NM * 4); ccost = np.array([.35, 2.1, 14., 38.])[np.maximum(bk, 0)] * COST[MK]
        colc = bc(kb[d], NM * 4, ccost[d]); mart.add("collections", t, ["market", "bucket"], [NM, 4], accounts=D(d), contacted=D(d & q["cont"]), promised=D(d & q["prom"]), kept=D(d & q["kept"]), cured=D(d & q["cured"]), balance=bc(kb[d], NM * 4, q["openb"][d]), cured_balance=bc(kb[d & q["cured"]], NM * 4, q["openb"][d & q["cured"]]), cost=colc, hardship_plans=D(d & q["hard"]))
        # ---------------- scorecards
        SC = NR * 6 * 10; n_ = np.zeros(SC); o_ = np.zeros(SC); bad_ = np.zeros(SC)
        def sc_add(arr, card, rg, band, f=None): arr += bc((rg * 6 + card) * 10 + band, SC, f)
        sc_add(n_, 0, reg, cols["s_app"]); nt = ~cols["thin"]; sc_add(n_, 1, reg[nt], cols["s_bur"][nt]); sc_add(n_, 2, reg[~nt], cols["s_alt"][~nt]); sc_add(n_, 3, reg, cols["s_frd"]); sc_add(o_, 3, reg, cols["s_frd"]); sc_add(bad_, 3, reg, cols["s_frd"], cols["fraud"] * 1.)
        if len(old):
            ro = C.MREG[cr.mkt[old]]; bd = (cr.ever30[old]) * 1.; tn = cr.thin[old]
            sc_add(o_, 0, ro, cr.s_app[old]); sc_add(bad_, 0, ro, cr.s_app[old], bd); sc_add(o_, 1, ro[~tn], cr.s_bur[old][~tn]); sc_add(bad_, 1, ro[~tn], cr.s_bur[old][~tn], bd[~tn]); sc_add(o_, 2, ro[tn], cr.s_alt[old][tn]); sc_add(bad_, 2, ro[tn], cr.s_alt[old][tn], bd[tn])
            kfo = (ro * 2 + (cr.prod[old] == 4)) * 6 + cr.age[old]; kzo = ((cr.prod[old] == 4) * 6 + cr.b5[old].astype(int)) * 5 + cr.a5[old]
        else: kfo = kzo = np.zeros(0, int); bd = np.zeros(0)
        rgb = C.MREG[MK]; sc_add(n_, 4, rgb[lo], q["bs"][lo]); ob = (q["old_bs"] >= 0); sc_add(o_, 4, rgb[ob], q["old_bs"][ob]); sc_add(bad_, 4, rgb[ob], q["old_bs"][ob], ((s1 >= 3) & (s1 <= 6))[ob] * 1.)
        cscore = np.clip((5 - 1.5 * cr.z[q["idx"]] - 1.6 * np.maximum(bk, 0) + rng(7, t).standard_normal(len(P))).astype(int), 0, 9); sc_add(n_, 5, rgb[d], cscore[d]); sc_add(o_, 5, rgb[d], cscore[d]); sc_add(bad_, 5, rgb[d], cscore[d], (~q["cured"])[d] * 1.)
        mart.add("scorecards", t, ["region", "scorecard", "band"], [NR, 6, 10], scored=n_, observed=o_, bad=bad_)
        mart.add("fairness", t, ["region", "card", "age"], [NR, 2, 6], decided=bc(kf[dec], 60), approved=bc(kf[apr], 60), auto_approved=bc(kf[past7 & ~rf], 60), observed=bc(kfo, 60), bad=bc(kfo, 60, bd))
        mart.add("score_matrix", t, ["card", "bureau_band", "application_band"], [2, 6, 5], scored=bc(kz[dec], 60), approved=bc(kz[apr], 60), observed=bc(kzo, 60), bad=bc(kzo, 60, bd))
        # vintages: every month's bookings followed to today
        vs = np.flatnonzero((cr.app >= 0) & (cr.ex == 0)); kv = (cr.app[vs].astype(int) * 5 + C.MREG[cr.mkt[vs]]) * 5 + cr.prod[vs]; V = (t + 1) * 25
        mart.add("vintages", t, ["booked_month", "region", "product"], [t + 1, 5, 5], loans=bc(kv, V), ever30=bc(kv[cr.ever30[vs]], V), ever60=bc(kv[cr.ever60[vs]], V), charged_off=bc(kv[cr.st[vs] == 6], V), original=bc(kv, V, cr.amt[vs].astype(float)))
        # ---------------- 6 wealth
        r = rng(15, t); w0 = wl.n; nwl = r.poisson(4600 * S * float((acq * C.W).sum()) ** .8); wl.add(**new_wealth(r, nwl, t, m)); wm = wl.mkt.astype(int); N = wl.n; u = r.random((N, 3), dtype=f4)
        op = wl.ast.astype(float); op[w0:] = 0; lv = wl.live; quit_ = lv & (~cu.live[wl.cust] | (u[:, 0] < .0035)) & (np.arange(N) < w0)
        mret = op * m["ret"][wm] * np.where(wl.adv, .8, 1.15) * lv; base = np.where(np.arange(N) < w0, op, wl.ast)
        inn = np.where(lv & ~quit_, np.where(np.arange(N) < w0, (u[:, 1] < .34) * base * .042 * np.where(m["phase"] == 2, .75, 1.), base), 0); ouf = np.where(quit_, op + mret, (u[:, 2] < .09) * op * .075 * lv * (1.25 if m["phase"] == 2 else 1))
        wl.live[quit_] = False; wl.ast[:] = np.where(wl.live, op + mret + inn - ouf, 0); kw = wm * 2 + wl.adv; Q = NM * 2; lv = wl.live; ast = bc(wm, NM, wl.ast); avga = (ast + prev["ast"]) / 2
        wfee = (bc(kw, Q, (wl.ast + op) / 2 * np.where(wl.adv, .0105, .0036) / 12)).reshape(NM, 2)
        mart.add("wealth", t, ["market", "advised"], [NM, 2], accounts=bc(kw[lv], Q), opened=bc(kw[w0:], Q), closed=bc(kw[quit_], Q), first_time=bc(kw[w0:][wl.first[w0:]], Q), opening_assets=bc(kw, Q, op), market_move=bc(kw, Q, mret), inflow=bc(kw, Q, inn), outflow=bc(kw, Q, ouf), assets=bc(kw, Q, wl.ast.astype(float)), fees=wfee, clients_affluent=bc(kw[lv & (wl.seg == 2)], Q), advisors=np.where(np.arange(Q) % 2 == 1, np.ceil(bc(kw[lv], Q) / 210), 0))
        # ---------------- 7 cases
        r = rng(16, t); nact = bc(ma[live], NM)
        base = np.column_stack([bc(cols["mkt"][(ex == 4) | (rf & cols["fraud"])].astype(int), NM), 1.95 * cm["cards"] / 1000 * m["fraud"] * C.FRAUD * 3.0, .62 * ncust / 1000 * m["fraud"] * C.FRAUD * (1 + .012 * t), .16 * ncust / 1000 * m["fraud"] * C.FRAUD,
                                1.15 * nact / 1000 * (1 + .25 * (m["fraud"] - 1)), .26 * ncust / 1000 + .012 * joined_m, 1.2 * ncust / 1000, bc(MK[(s1 == 3) & (s0 == 2)], NM)])
        cnt = base.astype(int); cnt[:, 1:7] = r.poisson(base[:, 1:7]); ce = np.repeat(np.arange(NM * 8), cnt.reshape(-1)); cmk, cty = ce // 8, ce % 8; nc = len(ce); cust = pk.draw(r, cmk, r.random(nc) < np.array([.07, .05, .05, .10, .30, .3, .12, .06])[cty])
        # arrears and application cases point at the customer behind the event
        w7 = np.flatnonzero((s1 == 3) & (s0 == 2)); w7 = w7[np.argsort(MK[w7], kind="stable")]; cust[cty == 7] = cr.cust[q["idx"][w7]]
        a0f = np.flatnonzero((ex == 4) | (rf & cols["fraud"])); a0f = a0f[np.argsort(cols["mkt"][a0f], kind="stable")]; cust[cty == 0] = cols["cust"][a0f]
        true = r.random(nc) < np.array([0, .58, .74, .46, .085, .05, .02, 1.])[cty]; true[cty == 0] = cols["fraud"][a0f]
        days = np.array([2.5, 9, 14, 11, 19, 2.2, 24, 38])[cty] * np.exp(.6 * r.standard_normal(nc)) * np.where((t >= 16) & np.isin(cty, (1, 3, 4)), .78, 1)       # AI investigator data assistant from April 2026
        amt = np.array([2600., 310., 1450., 2900., 7800., 0, 0, 0])[cty] * C.MONEY[cmk] * np.exp(.9 * r.standard_normal(nc) - .4); amt[cty == 0] = cols["amt"][a0f]; amt[cty == 7] = endb[w7]
        saved = amt * np.where(np.isin(cty, (1, 2, 3)) & true, np.clip(np.array([1, .52, .33, .55, 1, 1, 1, 1])[cty] + .004 * t + .10 * r.standard_normal(nc), 0, 1), 1); loss = np.where(np.isin(cty, (1, 2, 3)) & true, amt - saved, 0)
        closed_at = t + (days / 30 + r.random(nc)).astype(int)
        cs.add(cust=cust.astype(i4), mkt=cmk.astype(i1), typ=cty.astype(i1), open=np.full(nc, t, i2), close=closed_at.astype(i2), true=true, days=days.astype(f4)); kca = cs.mkt.astype(int) * 8 + cs.typ; C8 = NM * 8
        now = cs.close == t; kn = cmk * 8 + cty; missed = bc(cols["mkt"][cols["fraud"] & booked].astype(int), NM, cols["amt"][cols["fraud"] & booked].astype(float))
        late = cs.days > np.array([5, 15, 21, 20, 30, 4, 45, 75])[cs.typ]
        mart.add("cases", t, ["market", "case"], [NM, 8], opened=cnt, confirmed=bc(kn[true], C8), closed=bc(kca[now], C8), waiting=bc(kca[cs.close > t], C8), days_to_close=bc(kca[now], C8, cs.days[now]), closed_late=bc(kca[now & late], C8), amount=bc(kn, C8, amt), loss=bc(kn, C8, loss))
        floss = bc(kn, C8, loss).reshape(NM, 8)
        # ---------------- 8 transactions: counted per market, type, channel and segment
        r = rng(17, t); sa = cu.seg[ac.cust]; wgt = live & (ac.quiet < 3); ks = ma * 5 + sa; acts = bc(ks[wgt], NM * 5).reshape(NM, 5).astype(float); maint = bc(ks[wgt & cu.main[ac.cust]], NM * 5).reshape(NM, 5)
        cseg = cr.seg[q["idx"]]; sv = bc(MK * 5 + cseg, NM * 5, spend).reshape(NM, 5); tick = np.array([41., 78.])
        onl = np.clip(.34 * C.DIGI + .0035 * t, .2, .6); digm = bc((mkc * 5 + cu.seg)[cu.dig], NM * 5).reshape(NM, 5) / np.maximum(bc((mkc * 5 + cu.seg)[on], NM * 5).reshape(NM, 5), 1)
        per = np.array([0, 0, .30, .27, .22, .20, .030, .022]) ; heavy = np.array([1.1, 1, 1.25, 2.1, 4.5]); TX = np.zeros((NM, 8, 8, 5)); TV = TX.copy(); drift = 1 + .0065 * t
        price = np.array([0, 0, 165, 74, 1350, 88, 620, 410.]); hv = np.array([.6, 1, 2.2, 4.0, 11.0])
        fxmix = C.MONEY * 0 + np.where(np.isin(np.arange(NM), [11, 12, 17, 23, 24]), 1.5, 1.0)
        for ty in range(8):
            if ty < 2:
                val = sv * (onl if ty else 1 - onl)[:, None]; tk = tick[ty] * C.MONEY[:, None] ** .75 * np.array([.8, 1, 1.4, 1.5, 2.0]); mean = val / tk
                sh = np.zeros((NM, 8, 5)); sh[:, (0 if ty else 6), :] = .63 if ty else 1.
                if ty: sh[:, 1, :] = .25; sh[:, 3, :] = .12
                cnt_ = r.poisson(mean[:, None, :] * sh); w = cnt_ * np.exp(.02 * r.standard_normal(cnt_.shape)); tot = w.sum(1, keepdims=True); amtx = np.where(tot > 0, w / np.maximum(tot, 1) * val[:, None, :], 0)
            else:
                lamx = (acts + 1.4 * maint) * per[ty] * heavy * 0.70 * (drift if ty != 5 else 1 - .010 * t) * (season(t) ** .5) * (fxmix[:, None] if ty >= 6 else 1)
                dg_ = digm; sh = np.zeros((NM, 8, 5))
                if ty == 5: sh[:, 7] = .86; sh[:, 2] = .14
                elif ty == 4: sh[:, 1] = .62; sh[:, 3] = .30; sh[:, 2] = .08
                else: sh[:, 0] = .66 * dg_; sh[:, 1] = .20 * dg_; sh[:, 3] = .08 * dg_; sh[:, 5] = .05; sh[:, 2] = np.maximum(.95 - .94 * dg_, 0)
                cnt_ = r.poisson(lamx[:, None, :] * sh); amtx = cnt_ * price[ty] * C.MONEY[:, None, None] * hv * (1 + .6 * r.standard_normal(cnt_.shape) / np.sqrt(np.maximum(cnt_, 9)))
            TX[:, ty] = cnt_; TV[:, ty] = np.where(cnt_ > 0, amtx, 0) if ty >= 2 else amtx
        mart.add("transactions", t, ["market", "txtype", "txch"], [NM, 8, 8], count=TX.sum(3), value=TV.sum(3))
        mart.add("transactions_segment", t, ["region", "txtype", "segment"], [5, 8, 5], count=np.stack([TX[C.MREG == g].sum((0, 2)) for g in range(5)]), value=np.stack([TV[C.MREG == g].sum((0, 2)) for g in range(5)]))
        hr = np.array([.5, .3, .2, .2, .3, .7, 1.8, 3.4, 5.2, 5.8, 6.2, 6.8, 7.6, 7.0, 6.2, 5.9, 6.1, 6.9, 7.8, 7.9, 6.6, 4.6, 2.6, 1.2]); dw = np.array([1., .97, .99, 1.02, 1.22, 1.18, .86]); H = []
        for g in range(5):
            pg = np.outer(dw * (1 + .04 * np.array([0, 0, 0, 0, 1, g == 2, g != 2])), np.roll(hr, [0, 0, 1, 1, 0][g]) ** (1 + .05 * g)); H.append(r.multinomial(int(TX[C.MREG == g].sum()), (pg / pg.sum()).ravel()))
        mart.add("transactions_hour", t, ["region", "weekday", "hour"], [5, 7, 24], count=np.stack(H))
        ns = int(12500 * max(S, .05)); pf = TX.ravel() / TX.sum(); ci = np.searchsorted(pf.cumsum(), r.random(ns) * .999999999); a, b, c_, d_ = np.unravel_index(ci, TX.shape); mean = TV.ravel()[ci] / np.maximum(TX.ravel()[ci], 1)
        hh = np.searchsorted((hr / hr.sum()).cumsum(), r.random(ns) * .9999); sample.append(pd.DataFrame(dict(month=C.mname(t), day=r.integers(1, 29, ns), hour=hh, market=a, txtype=b, txch=c_, segment=d_, to_market=np.where(b == 6, r.choice(NM, ns, p=C.W), a), amount=np.round(mean * np.exp(.7 * r.standard_normal(ns) - .245), 2))))
        # ---------------- 9 branches, offers, commerce
        r = rng(18, t); nb_ = np.maximum(np.round(C.BRANCH0 * (1 - np.where(C.MONEY > .8, .0042, -.0012) * t)), 4); foot = visits_m * 1.0 + r.poisson(nb_ * 62 * (1 - .009 * t) * S); bs_ = bc(kch[a0:], NM * 6).reshape(NM, 6)[:, 2] + bc(cols["mkt"][booked & (cols["ch"] == 2)].astype(int), NM)
        bstaff = np.round(nb_ * np.where(C.MONEY > .8, 6.2, 7.6)); brcost = (nb_ * 10200 * COST + bstaff * 2650 * COST) * S
        digsales = bc(kch[a0:], NM * 6).reshape(NM, 6)[:, [0, 1]].sum(1) + bc(cols["mkt"][booked & (cols["ch"] < 2)].astype(int), NM); allsales = bc(ac.mkt[a0:].astype(int), NM) + bc(cols["mkt"][booked].astype(int), NM)
        mart.add("branches", t, ["market"], [NM], branches=nb_, staff=bstaff, visits=foot, branch_sales=bs_, digital_sales=digsales, all_sales=allsales, cost=brcost, customers_in_reach=ncust * np.clip(.30 + .55 * (nb_ / C.BRANCH0) * np.minimum(C.BRANCH0 / (C.W * 100) / 5.5, 1.1) * .75, 0, .95))
        lamo = ncust[:, None] * np.array([.030, .012, .030, .022, .020, .024]); tg = r.poisson(lamo); ct = r.poisson(lamo * .1); baseo = np.array([.021, .016, .017, .015, .012, .026]); lift = np.array([.012, .011, .014, .010, .012, .013]) * (1 + .02 * t) * m["demand"][:, None]
        seen = r.binomial(tg, .46); tak = r.binomial(seen, np.clip((baseo + lift) / .46 * 1.0, 0, 1)); ctk_ = r.binomial(ct, baseo); orev = tak * np.array([46., 120., 64., 170., 58., 38.]) * C.MONEY[:, None]
        mart.add("offers", t, ["market", "offer"], [NM, 6], offered=tg, opened=seen, taken=tak, control=ct, control_taken=ctk_, value=orev)
        cross_sell(mart, t, cu, ac, cr, wl, w0, (tg, seen, tak, ct, ctk_), baseo, lift, np.array([46., 120., 64., 170., 58., 38.]))
        sv_m = cm["sales_volume"]; trav = sv_m * (.030 + .0006 * t) * (1 + .03 * r.standard_normal(NM)) * (1.15 if C.moy(t) in (6, 7, 12) else 1.); offv = sv_m * (.046 + .0007 * t) * (1 + .02 * r.standard_normal(NM)); shop = cm["rewards"] * .34
        crev = trav * .082 + offv * .047 + shop * .11; mart.add("commerce", t, ["market"], [NM], card_sales=sv_m, travel_bookings=trav, offer_sales=offv, rewards_spent=shop, revenue=crev)
        # ---------------- 10 profit and loss by market and business line
        rate = m["rate"]; nii = np.zeros((NM, 8)); fee = np.zeros((NM, 8)); cost = np.zeros((NM, 8, 5)); cred = np.zeros((NM, 8)); 
        fund = avgl * rate[:, None] / 1200; lm = intr - fund
        nii[:, 0] = (avgd[:, :4] * rate[:, None] / 1200 - dint[:, :4]).sum(1); nii[:, 1] = avgd[:, 4] * rate / 1200 - dint[:, 4] + lm[:, 3]; nii[:, 2] = lm[:, 4]; nii[:, 4] = lm[:, 0]; nii[:, 5] = lm[:, 1] + lm[:, 2]
        build = res - prev["res"]; nco = gco - rec_; cc = nco + build
        for p in range(5): cred[:, C.PLINE[p]] += cc[:, p]
        orig = bc(kk[booked], KJ, cols["amt"][booked]).reshape(NM, 5, 6).sum(2)
        fxv = TV[:, 6:].sum((2, 3)); dom = TV[:, 2:4].sum((1, 2, 3)); domn = TX[:, 2:5].sum((1, 2, 3)); debit = TX[:, 5].sum((1, 2)) * .42 * C.MONEY
        fxmar = .0118 - .00004 * t; fee[:, 0] = acctfee[:, :4].sum(1) + debit + dep[:, :4].sum(1) * .00009; fee[:, 1] = acctfee[:, 4] + orig[:, 3] * .010 + domn * .02 * C.MONEY; fee[:, 2] = cm["interchange"] - cm["rewards"] + cm["card_fees"] + cm["instalment_volume"] * .035
        fee[:, 3] = crev; fee[:, 4] = orig[:, 0] * .0075; fee[:, 5] = orig[:, 1] * .009 + orig[:, 2] * .016; fee[:, 6] = wfee.sum(1) + bc(kw, Q, inn + ouf).reshape(NM, 2).sum(1) * .0011; fee[:, 7] = fxv.sum(1) * fxmar + dom * .00085 + domn * .035 * C.MONEY
        mart.add("payment_income", t, ["market"], [NM], fx_value=fxv.sum(1), fx_income=fxv.sum(1) * fxmar, transfer_value=dom, transfer_income=dom * .00085 + domn * .035 * C.MONEY)
        appl = bc(cols["mkt"].astype(int) * 5 + cols["prod"], Z5).reshape(NM, 5); inf = 1.0 + .028 * t / 12; cl = COST * inf; K_ = KCOST
        drv = np.column_stack([ncust, bc(mkc[on & (cu.seg >= 3)], NM) * 9 + appl[:, 3] * 60, cm["cards"] + appl[:, 4] * 9, cm["active"], bc(MK[lo & (P == 0)], NM) + appl[:, 0] * 46, bc(MK[lo & ((P == 1) | (P == 2))], NM) + appl[:, 1:3].sum(1) * 9, bc(wm[lv], NM), domn / 3 + TX[:, 6:].sum((1, 2, 3)) * 3])
        base = drv * K_ * cl[:, None]; split = np.array([[.40, .20, .14, .26], [.50, .18, .07, .25], [.30, .26, .20, .24], [.30, .34, .18, .18], [.48, .18, .10, .24], [.40, .22, .14, .24], [.56, .18, .08, .18], [.30, .40, .06, .24]])
        cost[:, :, 0] = base * split[:, 0]; cost[:, :, 1] = base * split[:, 1]; cost[:, :, 2] = base * split[:, 2] * m["marketing"][:, None]; cost[:, :, 3] = base * split[:, 3]
        card_journey(mart, t, cols, h, cr, old, appl[:, 4] * 9 * K_[2] * cl, CARD_SHARE * m["marketing"])                        # the part of Card Services cost that applications drive
        loan_journey(mart, t, cols, h, cr, old, appl[:, :4] * np.array([46, 9, 9, 60]) * K_[[4, 5, 5, 1]] * cl[:, None], m["marketing"])                        # and the same for loans, in three business lines
        cost[:, 0, 4] = floss[:, 2] * .5 + floss[:, 3]; cost[:, 2, 4] = floss[:, 1]; cost[:, 7, 4] = floss[:, 2] * .5
        brs = np.array([.70, .16, 0, 0, .08, .06, 0, 0]); cost[:, :, 3] += brcost[:, None] * brs                       # branch cost shared by the lines that use branches
        collm = colc.reshape(NM, 4).sum(1); shr = np.column_stack([loan[:, p] for p in range(5)]); shr = shr / np.maximum(shr.sum(1, keepdims=True), 1)
        for p in range(5): cost[:, C.PLINE[p], 3] += collm * shr[:, p]
        # capital: risk-weighted assets, then the bank's equity shared out by them
        rwa = np.zeros((NM, 8))
        for p in range(5): rwa[:, C.PLINE[p]] += loan[:, p] * RW[p]
        surplus = dep.sum(1) - loan.sum(1); rwa[:, 0] += np.maximum(surplus, 0) * .05
        rev0 = nii + fee; rwa += np.maximum(rev0, 0) * 12 * OPRW
        if equity is None: equity = .142 * rwa.sum()
        alloc = equity * rwa / rwa.sum(); eqc = alloc * rate[:, None] / 1200; nii = nii + eqc
        other = avgd.sum(1) + alloc.sum(1) - avgl.sum(1); check = intr.sum(1) + other * rate / 1200 - dint.sum(1)
        opx = cost.sum(2); ptp = nii + fee - opx; pre = ptp - cred; tax = np.where(pre > 0, .24, .24) * pre; ni = pre - tax
        div = max(0., .42 * ni.sum() + .12 * (equity - .142 * rwa.sum())); openeq = equity; equity = equity + ni.sum() - div
        mart.add("profit", t, ["market", "line"], [NM, 8], net_interest_income=nii, fee_income=fee, revenue=nii + fee, people_cost=cost[:, :, 0], technology_cost=cost[:, :, 1], marketing_cost=cost[:, :, 2], other_cost=cost[:, :, 3], fraud_loss=cost[:, :, 4], operating_cost=opx,
                 net_charge_off=np.stack([sum((nco[:, p] for p in range(5) if C.PLINE[p] == l), np.zeros(NM)) for l in range(8)], 1), reserve_build=np.stack([sum((build[:, p] for p in range(5) if C.PLINE[p] == l), np.zeros(NM)) for l in range(8)], 1), credit_cost=cred, profit_before_tax=pre, tax=tax, net_income=ni, equity=alloc, rwa=rwa)
        hqla = np.maximum(other, 0) * HQLA_SHARE; outf = run30.sum() + (cr.lim[q["idx"]][lo & c4].sum() - endb[lo & c4].sum()) * .05; infl = min(loan.sum() * .011, .75 * outf)
        mart.add("balance_sheet", t, ["bank"], [1], loans=[loan.sum()], deposits=[dep.sum()], other_assets=[dep.sum() + equity - loan.sum()], average_loans=[avgl.sum()], average_deposits=[avgd.sum()], average_other_assets=[other.sum()], loan_interest=[intr.sum()], other_interest=[(other * rate / 1200).sum()], deposit_interest=[dint.sum()], net_interest_income=[check.sum()],
                 opening_equity=[openeq], net_income=[ni.sum()], dividends=[div], equity=[equity], intangibles=[equity * .045], rwa=[rwa.sum()], liquid_assets=[hqla.sum()], outflow_30d=[outf], inflow_30d=[infl], rate_up_100bp=[(other.sum() * .62 + loan.sum() * .44 - (dep * BETA * 1.15).sum()) * .01], reserve=[res.sum()])
        # ---------------- 11 teams, technology, AI tools
        r = rng(19, t); rs = lambda x: np.array([x[C.MREG == g].sum() for g in range(5)]); opened7 = cnt
        work = np.column_stack([rs(foot) * .78 + rs(bs_) * 3.2, rs(ncust) * .095 * .19, rs(booked_m(cols, booked)) * 3.4 + rs(appl.sum(1)) * .40, rs(bc(cols["mkt"][rf].astype(int), NM, np.where(cols["doc"], .62, 1.)[rf] * np.array([5.5, 1.2, .8, 6.5, .6])[cols["prod"][rf]])), rs(bc(MK[d], NM, np.array([.05, .35, 1.1, 2.4])[np.maximum(bk, 0)[d]])), rs((cnt[:, :7] * np.array([.9, 1.1, 1.8, 2.2, 2.6, .4, .7])).sum(1)), rs(ncust) * .0040, rs(ncust) * .0240])
        need = work / 118.; team_new = need * 1.14 + .35; team_fte = team_new if team_fte is None else team_fte + .22 * (team_new - team_fte); hrs = team_fte * 138 * (1 + .015 * r.standard_normal((5, 8)))
        load = work / np.maximum(hrs, 1); team_fte[:, 0] = rs(bstaff); hrs[:, 0] = team_fte[:, 0] * 138 * S; load = work / np.maximum(hrs, 1); sla = np.clip(99 - 9 * np.maximum(load - .72, 0) ** 1.2 * 6 + .4 * r.standard_normal((5, 8)), 60, 99.8); units = np.column_stack([rs(foot), rs(ncust) * .095, rs(appl.sum(1)), rs(bc(cols["mkt"][rf].astype(int), NM)), rs(bc(MK[d], NM)), rs(cnt[:, :7].sum(1)), rs(ncust) * 0 + 24 * rs(ncust) / rs(ncust).sum(), 60 * rs(ncust) / rs(ncust).sum()])
        mart.add("teams", t, ["region", "team"], [5, 8], work_items=units, work_hours=work, capacity_hours=hrs, staff=team_fte, on_time_pct=sla)
        inc1, inc2 = r.poisson(.55 + .5 * bool(m["crisis"])), r.poisson(5.2 - .06 * t); down = inc1 * r.gamma(4, 7.) + inc2 * r.gamma(2, 1.6)
        mart.add("technology", t, ["bank"], [1], uptime_pct=[100 - down / (30 * 1440) * 100], downtime_minutes=[down], major_incidents=[inc1], minor_incidents=[inc2], releases=[r.poisson(96 + 3.4 * t)], failed_releases=[r.poisson(3.1 - .03 * t)], technology_cost=[cost[:, :, 1].sum()], customers=[ncust.sum()])
        nd, ni_ = cols["doc"].sum(), cnt[:, [1, 3, 4]].sum(); us = np.array([nd if t >= 13 else 0, ni_ * np.clip(.35 + .06 * (t - 16), 0, .9) if t >= 16 else 0, tg.sum(), bc(MK[d], NM).sum() if t >= 9 else 0, ncust.sum() * .095 * np.clip(.10 + .03 * (t - 6), 0, .6) if t >= 6 else 0]); hs = us * np.array([.75, .85, .004, .03, .07]); acc = np.clip(np.array([93.5, 91.0, 78, 81, 90]) + .12 * t + .5 * r.standard_normal(5), 0, 99)
        ret = np.array([amt[(cty == 0)].sum() * .10 if t >= 13 else 0, floss[:, 1].sum() * .12 if t >= 16 else 0, orev.sum() - (ctk_.sum(0) / np.maximum(ct.sum(0), 1) * tg.sum(0) * np.array([46., 120., 64., 170., 58., 38.]) * .5).sum(), bc(kb[d & q["cured"]], NM * 4, q["openb"][d & q["cured"]]).sum() * .0011 if t >= 9 else 0, 0])
        mart.add("ai_tools", t, ["aitool"], [5], uses=us, hours_saved=hs, accuracy_pct=acc * (us > 0), value=np.maximum(ret, 0) + hs * 17, run_cost=us * np.array([.06, .09, .0006, .004, .012]) + 9000 * S * (us > 0))
        audit_month(mart, t, m, au, rs(ncust), inc1 + inc2)                       # internal audit findings: own seed, draws nothing from the others
        prev.update(loan=loan, res=res, dep=dep, ast=ast)
        if t % 4 == 0 or t == T - 1: log(C.mname(t), f"cust {ncust.sum():,.0f} loans {loan.sum() / 1e9:.2f} dep {dep.sum() / 1e9:.2f} wealth {ast.sum() / 1e9:.2f}bn rev {12 * (nii + fee).sum() / 1e6:,.0f} cost {12 * opx.sum() / 1e6:,.0f} cred {12 * cred.sum() / 1e6:,.0f} ROE {1200 * ni.sum() / openeq:.1f} txn {TX.sum() / 1e6:.2f}M")
    rec = dict(customers=cu.n, accounts=ac.n, cards=int((cr.prod == 4).sum()), loans=int((cr.prod < 4).sum()), wealth=wl.n, cases=cs.n)
    trace = dict(accounts=int((ac.cust >= cu.n).sum() + (cu.mkt[ac.cust] != ac.mkt).sum()), credit=int((cr.cust >= cu.n).sum() + (cu.mkt[cr.cust] != cr.mkt).sum() + ((cr.app >= 0) & (cu.join[cr.cust] > cr.app)).sum()),
                 business_loans=int(((cr.prod == 3) & (cr.seg < 3)).sum() + ((cr.prod != 3) & (cr.seg >= 3)).sum()), wealth=int((cu.mkt[wl.cust] != wl.mkt).sum()), cases=int((cu.mkt[cs.cust] != cs.mkt).sum()),
                 live_products_of_left_customers=int((~cu.live[ac.cust[ac.live]]).sum() + (~cu.live[cr.cust[(cr.st >= 1) & (cr.st <= 5)]]).sum() + (~cu.live[wl.cust[wl.live]]).sum()), negative_balances=int((ac.bal < 0).sum() + (cr.bal < 0).sum() + (wl.ast < 0).sum()))
    return mart.frames(), rec, trace, pd.concat(sample, ignore_index=True)


AU_RATE = np.array([.9, 1.1, .7, 1.0, .8, .45]); AU_SEV = np.array([.16, .44, .40]); AU_DUE = np.array([2, 3, 4]); AU_DAYS = np.array([1.6, 2.3, 2.9])          # findings a month per region at the bank's opening size, share by severity, months to fix (due, typical)


def audit_open():
    """Findings still open at the start: raised in the six months before the first month, from their own seed."""
    r = rng(21, -99); n = r.poisson(AU_RATE[None, :] * 6 * .55 * np.array([1.3, .9, .8, .7, .8])[:, None]); reg, ar = np.nonzero(n); reg, ar = np.repeat(reg, n[reg, ar]), np.repeat(ar, n[reg, ar])
    sev = r.choice(3, len(reg), p=AU_SEV); op = -r.integers(1, 7, len(reg)); fix = op + np.maximum(1, np.round(AU_DAYS[sev] * np.exp(.55 * r.standard_normal(len(reg))))).astype(int)
    return dict(reg=reg, area=ar, sev=sev, open=op, due=op + AU_DUE[sev], fix=np.maximum(fix, 0))


def audit_month(mart, t, m, au, cust_r, incidents):
    """Raised by area: more in credit when arrears press, in financial crime when fraud presses, in technology after incidents. Each is fixed some months later; late if after its due month."""
    r = rng(21, t); size = cust_r / cust_r.sum() * 5 * (1 + .006 * t); rg = np.array([np.average(m[k], weights=C.W * (C.MREG == g)) for g in range(5) for k in ("arrears", "fraud")]).reshape(5, 2)
    lam = AU_RATE[None, :] * size[:, None]; lam[:, 0] *= rg[:, 0] ** 1.5; lam[:, 1] *= rg[:, 1]; lam[:, 3] *= (1 + .08 * incidents) / 1.4; lam[:, 5] *= 1 + .05 * t
    n = r.poisson(lam); reg, ar = np.nonzero(n); reg, ar = np.repeat(reg, n[reg, ar]), np.repeat(ar, n[reg, ar]); k = len(reg); sev = r.choice(3, k, p=AU_SEV)
    fix = t + np.maximum(1, np.round(AU_DAYS[sev] * np.exp(.55 * r.standard_normal(k)) * (1.3 if m["crisis"] else 1))).astype(int)
    new = dict(reg=reg, area=ar, sev=sev, open=np.full(k, t), due=t + AU_DUE[sev], fix=fix)
    for c in au: au[c] = np.concatenate([au[c], new[c]])
    key = au["reg"] * 6 + au["area"]; Z = 30; now = au["fix"] == t; raised = au["open"] == t; still = au["fix"] > t
    sv = {f"raised_{s}": bc(key[raised & (au["sev"] == i)], Z) for i, s in enumerate(("high", "medium", "low"))}
    mart.add("audit", t, ["region", "audit"], [5, 6], **sv, closed=bc(key[now], Z), closed_late=bc(key[now & (au["fix"] > au["due"])], Z), open=bc(key[still], Z), open_high=bc(key[still & (au["sev"] == 0)], Z), overdue=bc(key[still & (au["due"] < t)], Z),
             opened_before=bc(key[(au["open"] < t) & (au["fix"] >= t)], Z), months_open=bc(key[now], Z, (t - au["open"][now]).astype(float)))
    keep = au["fix"] > t
    for c in au: au[c] = au[c][keep]


def booked_m(cols, booked): return bc(cols["mkt"][booked].astype(int), NM)


GROWTH_M = C.GROW / 12
COST = C.COSTL
# running cost per unit of activity each month (customers, business clients, cards, active cards, home loans, other loans, wealth accounts, payments)
KCOST = np.array([3.49, 4.58, 4.47, 2.39, 45.74, 3.64, 21.62, 0.65])
# operating-risk weight on yearly income
OPRW = np.array([4.8, 2.6, 2.0, 6.5, 1.9, 1.9, 4.5, 7.0])
HQLA_SHARE = .42


def write(frames, rec, trace, sample, out):
    os.makedirs(out, exist_ok=True)
    for k, df in frames.items():
        for c in df.columns:
            if df[c].dtype == float:
                v = df[c].to_numpy(); df[c] = v.astype(np.int64) if np.allclose(v, np.round(v), rtol=0, atol=1e-9) and np.abs(v).max() < 9e15 and "pct" not in c else np.round(v, 4 if np.abs(v).max() < 1000 else 2)
        df.to_csv(f"{out}/{k}.csv.gz", index=False, compression=dict(method="gzip", mtime=0))
    if sample is not None: sample.to_csv(f"{out}/transaction_stream.csv.gz", index=False, compression=dict(method="gzip", mtime=0))
    with open(f"{out}/about.json", "w") as fh: json.dump(dict(records=rec, total=sum(rec.values()), trace=trace, months=[C.FIRST, C.LAST], seed=C.SEED, scale=C.SCALE, numpy=np.__version__, dims=C.DIMS), fh, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "mart"
    fr, rec, trace, smp = main(out); write(fr, rec, trace, smp, out); log("records", rec, f"total {sum(rec.values()):,}", "trace breaks", trace)
