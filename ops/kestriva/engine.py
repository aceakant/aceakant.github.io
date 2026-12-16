"""Growth engine: one draw per month for the world cycle and regional shocks, turned into conditions per market.
Every month uses its own seed, so adding a month never changes an earlier one."""
import numpy as np
import config as C

WARM = 18
# expansion, slowdown, downturn, recovery
TRANS = np.array([[.88, .12, 0, 0], [.14, .70, .16, 0], [0, 0, .74, .26], [.20, .04, 0, .76]])
PH = dict(demand=[.06, -.04, -.14, .01], unemp=[-.35, .35, 1.6, .5], rate=[.25, .05, -.8, -.45], fraud=[0, .05, .18, .05], ret=[.008, .001, -.012, .010])
CRISIS = ["Funding squeeze", "Payments outage", "Property correction"]


def rng(*k):
    return np.random.default_rng([C.SEED] + [int(x) + 1000 for x in k])


def season(t):
    """Demand by calendar month: festive Oct-Dec, quieter Jan-Feb."""
    return {1: .93, 2: .94, 3: 1.02, 4: .99, 5: .99, 6: .98, 7: .98, 8: .99, 9: 1.01, 10: 1.07, 11: 1.09, 12: 1.06}[C.moy(t)]


def run(T=None):
    T = C.T if T is None else T
    n = C.NM; phase = 0; shock = np.zeros(5, int); left = np.zeros(5, int); crisis, cleft = "", 0
    s = dict(rate=C.RATE0.copy(), unemp=C.UNEMP0.copy(), demand=np.ones(n), fraud=np.ones(n), war=np.zeros(n),
             marketing=np.ones(n), gap=np.full(n, -.1))
    hist, out = [], []
    for t in range(-WARM, T):
        r = rng(1, t)
        u = r.random(40)
        phase = int((TRANS[phase].cumsum() > u[0]).argmax()) if t > -WARM else 0
        for g in range(5):
            if left[g] > 0:
                left[g] -= 1
                if left[g] == 0: shock[g] = 0
            if shock[g] == 0 and u[1 + g] < .13:
                p = np.array([0, .18, .18, .18, .20, .0, .26]);
                if C.moy(t) in (9, 10, 11, 3): p[5] = .45
                k = int((np.cumsum(p / p.sum()) > u[6 + g]).argmax())
                if k in C.ADVERSE and sum(x in C.ADVERSE for x in shock) >= 2: k = 0      # guardrail: two adverse shocks at most
                shock[g] = k; left[g] = 2 + int(u[11 + g] * 4) if k else 0
        if cleft > 0: cleft -= 1
        if cleft == 0: crisis = ""
        if not crisis and u[20] < .004 and phase == 2: crisis, cleft = CRISIS[int(u[21] * 3)], 4
        sh = shock[C.MREG]
        z = r.standard_normal((7, n)); zr = r.standard_normal((7, 5))[:, C.MREG]; e = .75 * z + .66 * zr
        hard = .5 + .5 * C.RISK                                     # riskier markets swing more
        s["rate"] += .16 * (C.RATE0 * (1 + .12 * PH["rate"][phase]) + 1.1 * (sh == 1) - 1.0 * (sh == 2) - s["rate"]) + .05 * e[0]
        s["rate"] = np.maximum(s["rate"], .25)
        s["unemp"] += .14 * (C.UNEMP0 + hard * (PH["unemp"][phase] + 1.6 * bool(crisis) - .5 * (sh == 6)) - s["unemp"]) + .05 * e[1]
        s["unemp"] = np.maximum(s["unemp"], .8)
        s["demand"] += .35 * (1 + PH["demand"][phase] + .20 * (sh == 5) + .10 * (sh == 6) - .07 * (sh == 1) + .05 * (sh == 2) - .15 * bool(crisis) - s["demand"]) + .012 * e[2]
        s["fraud"] += .40 * (1 + PH["fraud"][phase] + .75 * (sh == 4) - s["fraud"]) + .03 * e[3]
        s["fraud"] = np.maximum(s["fraud"], .5)
        s["war"] += .45 * (.55 * (sh == 3) - s["war"])               # extra deposit rate rivals pay, points
        s["marketing"] += .30 * (1 + .25 * (C.moy(t) in (9, 10, 11)) - s["marketing"]) + .04 * e[4]
        s["gap"] += .25 * (-.1 - s["gap"]) + .05 * e[5]              # Kestriva price minus peer median, points
        hist.append(s["unemp"].copy())
        lag = np.mean([hist[max(0, len(hist) - 1 - k)] for k in (3, 4, 5, 6)], axis=0) - C.UNEMP0
        m = {k: v.copy() for k, v in s.items()}
        m.update(t=t, phase=phase, shock=shock.copy(), crisis=crisis, arrears=np.exp(.14 * lag), ret=PH["ret"][phase] + .012 * float(zr[6, 0]) + .004 * z[6],
                 acq=s["demand"] * season(t) * s["marketing"] ** .3 * np.exp(-.35 * (s["gap"] + .1)) * (1 + .6 * C.GROW) ** (t / 12))
        out.append(m)
    return out


if __name__ == "__main__":
    for m in run():
        if m["t"] >= -3: print(C.mname(m["t"]), C.PHASES[m["phase"]], [C.SHOCKS[k] for k in m["shock"]], m["crisis"], "rate %.2f unemp %.2f dem %.2f fr %.2f arr %.2f acq %.2f" % tuple(float((m[k] * C.W).sum()) for k in ("rate", "unemp", "demand", "fraud", "arrears", "acq")))
