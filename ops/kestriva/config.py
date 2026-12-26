"""Kestriva Bank: fixed settings for the synthetic dataset. Change a value here and every later build uses it.
Once a month is published it is frozen: changing a setting that alters a frozen month makes archive.py fail."""
import os
import numpy as np

SEED = 2611
FIRST = "2024-12"                                   # month index 0
LAST = os.environ.get("KESTRIVA_LAST", "2026-11")   # newest month to build
SCALE = float(os.environ.get("KESTRIVA_SCALE", "1"))  # below 1 only for quick tests
LIVE_MONTHS = 24


def mname(t):
    y, m = map(int, FIRST.split("-")); k = y * 12 + m - 1 + t
    return f"{k // 12}-{k % 12 + 1:02d}"


def mindex(name):
    y, m = map(int, name.split("-")); fy, fm = map(int, FIRST.split("-"))
    return (y * 12 + m) - (fy * 12 + fm)


def moy(t):
    return int(mname(t)[5:])


T = mindex(LAST) + 1
REGIONS = ["South & Southeast Asia", "East Asia & Pacific", "Middle East & Africa", "Europe", "Americas"]
# id, name, region, weight, money scale, risk, growth/yr, fraud, neutral policy rate %, neutral unemployment %, digital lean, branches
MARKETS = [
    ("356", "India", 0, 14, .34, 1.15, .22, 1.1, 6.0, 6.5, 1.05, 74), ("050", "Bangladesh", 0, 3, .24, 1.35, .22, 1.2, 8.0, 4.8, .88, 16),
    ("144", "Sri Lanka", 0, 1.5, .27, 1.40, .10, 1.1, 8.0, 5.0, .92, 8), ("360", "Indonesia", 0, 8, .34, 1.20, .22, 1.3, 5.5, 5.2, 1.04, 40),
    ("704", "Vietnam", 0, 5, .32, 1.15, .25, 1.2, 4.8, 2.5, 1.05, 24), ("608", "Philippines", 0, 4.5, .32, 1.25, .20, 1.5, 5.8, 4.5, 1.0, 22),
    ("764", "Thailand", 0, 3.5, .46, 1.10, .10, 1.0, 2.6, 1.6, 1.03, 18), ("458", "Malaysia", 0, 2.5, .55, .95, .12, .9, 3.2, 3.5, 1.04, 13),
    ("392", "Japan", 1, 3, 1.05, .62, .05, .6, 1.2, 2.6, .95, 18), ("036", "Australia", 1, 3, 1.25, .70, .08, .7, 3.8, 4.2, 1.08, 14),
    ("410", "South Korea", 1, 2.5, .95, .68, .07, .6, 2.8, 2.9, 1.12, 11),
    ("784", "UAE", 2, 2.5, 1.0, .85, .16, .9, 4.2, 3.0, 1.06, 12), ("682", "Saudi Arabia", 2, 3, .95, .82, .18, .8, 4.8, 4.0, 1.04, 15),
    ("818", "Egypt", 2, 4, .20, 1.40, .15, 1.4, 14.0, 7.0, .86, 22), ("404", "Kenya", 2, 3, .18, 1.45, .22, 1.5, 10.0, 5.6, .98, 16),
    ("566", "Nigeria", 2, 4.5, .17, 1.55, .20, 1.7, 15.0, 5.2, .94, 24), ("710", "South Africa", 2, 3, .42, 1.25, .07, 1.3, 7.2, 12.0, .98, 17),
    ("826", "United Kingdom", 3, 4, 1.15, .80, .07, .8, 4.0, 4.4, 1.08, 20), ("276", "Germany", 3, 3.5, 1.20, .66, .05, .6, 2.4, 3.6, .96, 20),
    ("250", "France", 3, 3, 1.10, .70, .05, .7, 2.4, 7.4, .98, 17), ("724", "Spain", 3, 2.5, .92, .85, .08, .8, 2.4, 10.8, 1.0, 14),
    ("616", "Poland", 3, 2.5, .62, .88, .12, .8, 4.8, 3.0, 1.04, 13), ("528", "Netherlands", 3, 1.5, 1.20, .62, .06, .5, 2.4, 3.8, 1.12, 6),
    ("840", "United States", 4, 9, 1.30, .92, .09, 1.0, 3.9, 4.2, 1.04, 46), ("124", "Canada", 4, 3, 1.18, .76, .07, .8, 3.0, 6.0, 1.03, 14),
    ("484", "Mexico", 4, 5, .46, 1.18, .15, 1.3, 7.8, 3.0, .98, 26), ("076", "Brazil", 4, 6.5, .44, 1.28, .14, 1.5, 11.5, 7.2, 1.06, 34),
    ("170", "Colombia", 4, 2.5, .36, 1.22, .15, 1.2, 8.5, 9.4, .98, 13), ("152", "Chile", 4, 1.5, .60, .95, .10, .9, 4.8, 8.4, 1.02, 8),
    ("604", "Peru", 4, 1.5, .35, 1.18, .14, 1.1, 5.0, 6.5, .96, 9)]
NM = len(MARKETS)
_c = lambda i: np.array([m[i] for m in MARKETS], dtype=float)
MREG = np.array([m[2] for m in MARKETS]); W = _c(3) / _c(3).sum(); MONEY = _c(4); RISK = _c(5); GROW = _c(6); FRAUD = _c(7)
RATE0 = _c(8); UNEMP0 = _c(9); DIGI = _c(10); BRANCH0 = _c(11); COSTL = MONEY ** .55

# each market's own character: how readily people make Kestriva their main bank, how fast it adds customers, and what they borrow for
_g = np.random.default_rng([SEED, 77]).standard_normal((8, NM)).clip(-1.8, 1.8)
MAINF = np.exp(.15 * _g[0]); JOINF = (.45 + 3.6 * GROW) * np.exp(.10 * _g[1]); JOINF = JOINF / (JOINF * W).sum()
TILT = np.where((MONEY > .8)[:, None], [1.22, 1.00, .80, .92, 1.08], [.86, 1.00, 1.12, 1.05, .96]) * np.exp(.16 * _g[2:7].T)
TILT = TILT / (TILT * W[:, None]).sum(0)

LINES = ["Consumer Banking", "Business Banking", "Card Services", "Connected Commerce", "Home Lending",
         "Auto & Personal Lending", "Wealth Management", "Payments & FX"]
ROE_TARGET = [25, 20, 25, 30, 15, 17, 25, 30]
SEGMENTS = ["Young & digital", "Everyday", "Affluent", "Small business", "Mid-size business"]
AGE = ["18–25", "26–35", "36–50", "51–65", "Over 65", "Business"]
CHANNELS = ["Mobile app", "Web", "Branch", "Partner apps", "Pre-approved", "Chat & phone"]
TXCH = CHANNELS + ["Card terminal", "ATM"]
TXTYPE = ["Card in store", "Card online", "Local transfer", "Bill payment", "Salary & income", "Cash withdrawal",
          "Cross-border transfer", "Currency exchange"]
ACCT = ["Current", "Savings", "Salary", "Premium", "Business current"]
PRODUCTS = ["Home loan", "Auto loan", "Personal loan", "SME loan", "Credit card"]
PLINE = [4, 5, 5, 1, 2]                               # product -> business line
TIERS = ["Classic", "Rewards", "Premium"]
GATES = ["Application", "eKYC", "Negative lists", "Fraud score", "Bureau check", "Thin-file check",
         "Scorecards & matrix", "Underwriter", "Offer, limit & pricing", "Activation or payout"]
BUCKETS = ["1–30 days", "31–60 days", "61–90 days", "90+ days"]
SCORECARDS = ["Application", "Bureau", "Thin-file", "Fraud", "Behaviour", "Collections"]
CASES = ["Application fraud", "Transaction fraud", "Scam claim", "Mule account", "Money-laundering alert",
         "Sanctions & negative list", "KYC refresh", "Collections"]
OFFERS = ["Salary account", "Premium upgrade", "Credit card", "Personal loan", "First investment", "FX wallet"]
TEAMS = ["Branch network", "Customer support", "Operations", "Underwriting", "Collections", "Financial crime",
         "Decision science", "Technology"]
AUDIT = ["Credit risk", "Financial crime", "Conduct and complaints", "Technology and data", "Operations", "Models and AI"]
AITOOLS = ["AI document verifier", "AI investigator data assistant", "Next-best-offer model", "Contact-time optimiser", "Support reply assistant"]
PHASES = ["Expansion", "Slowdown", "Downturn", "Recovery"]
SHOCKS = ["None", "Rate rise", "Rate cut", "Deposit war", "Fraud wave", "Festive boom", "Strong economy"]
ADVERSE = (1, 3, 4)

DIMS = dict(market=[m[0] for m in MARKETS], region=REGIONS, line=LINES, segment=SEGMENTS, age=AGE, channel=CHANNELS, txch=TXCH,
            txtype=TXTYPE, acct=ACCT, product=PRODUCTS, tier=TIERS, bucket=BUCKETS, scorecard=SCORECARDS, case=CASES, offer=OFFERS,
            team=TEAMS, aitool=AITOOLS, audit=AUDIT)

# Record counts already on the books at the end of November 2024 (the rest arrive month by month)
OPEN = dict(customers=2_690_000, accounts=2_230_000, cards=585_000, loans=487_000, wealth=287_000)
# Medium-term ambitions for the plan from January 2027 (shown on tab 13 beside actual and plan): key, ambition, "at least" or "at most"
AMBITIONS = [("roe", 20, "at least"), ("rotce", 22, "at least"), ("cost_income", 58, "at most"), ("cet1", 13.5, "at least"), ("credit_cost_bps", 50, "at most"), ("nim", 4.0, "at least")]
AMBITION_GROWTH = dict(revenue=10, net_income=14)    # yearly growth in %, at least
