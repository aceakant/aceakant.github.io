"""Keyword search (BM25) over a rulebook's passages. No external services, so it runs anywhere,
including in the browser (site/static/rcc/rcc.js is a line-for-line port).

Usage:  python -m copilot.search rbi "how many days to reply to a show cause notice"
        python -m copilot.search eu "when must a major ICT incident be reported"
"""
import json, math, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STOP = set("""a an and are as at be by for from has have in is it its of on or shall that the their there these this to was were which with
will may any such all other under per not been also into than then them they who whom what when where how do does can i we our
nbfc nbfcs bank banks applicable directions direction rbi reserve india member states state""".split())
# Phrases written out in some places and abbreviated in others are folded to one token.
PHRASES = [(r"non[- ]performing (assets?|accounts?|loans?|investments?)", "npa"), (r"\bnpas\b", "npa"),
           (r"know your customer", "kyc"), (r"early warning signals?", "ews"),
           (r"video[- ]based customer identification process", "vcip"), (r"v-cip", "vcip"),
           (r"it strategy committee", "itsc"), (r"fraud monitoring returns?", "fmr"),
           (r"red[- ]flagg(ed|ing)", "redflag"), (r"\brfa\b", "redflag"), (r"show cause notices?", "scn"),
           (r"enhanced (customer )?due diligence", "edd"), (r"customer due diligence", "cdd"),
           (r"politically exposed persons?", "pep"), (r"\bpeps\b", "pep"), (r"strong customer authentication", "sca"),
           (r"artificial intelligence", "ai"), (r"information and communication technology", "ict"),
           (r"important business services?", "ibs"), (r"data protection impact assessments?", "dpia")]
SYN = {"frm": "fraud"}
K1, B = 1.4, 0.75


def stem(w: str) -> str:
    for suf in ("ings", "ing", "ies", "ied", "es", "ed", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            w = w[: -len(suf)] + ("y" if suf in ("ies", "ied") else "")
            break
    return w[:-1] if len(w) > 4 and w.endswith("e") else w


def terms(text: str) -> list[str]:
    """Words plus adjacent word pairs, so 'special committee' outranks the two words apart."""
    w = tokens(text)
    return w + [a + "_" + b for a, b in zip(w, w[1:])]


def scope(query: str) -> str | None:
    """Questions that name NBFCs or banks are answered from that entity's Directions only."""
    q = query.lower()
    nb, cb = bool(re.search(r"\bnbfcs?\b|non-banking", q)), bool(re.search(r"\bbanks?\b|commercial bank", q))
    return "NBFC" if nb and not cb else "CB" if cb and not nb else None


def tokens(text: str) -> list[str]:
    out, text = [], text.lower()
    for pat, rep in PHRASES:
        text = re.sub(pat, rep, text)
    for w in re.findall(r"[a-z0-9]+", text):
        w = SYN.get(w, w)
        for part in w.split():
            if part not in STOP and len(part) > 1:
                out.append(stem(part))
    return out


TITLE_WEIGHT = 2.0   # a match in the article / regulation / section title counts double
# Plain-English words in questions mapped to the words the rulebooks use (added to the query, never removed).
EXPAND = {"keep": "retain", "kept": "retain", "fine": "penalty", "fines": "penalty", "notify": "notification",
          "deadline": "time limit", "ban": "prohibit", "banned": "prohibit", "refund": "refund liability"}


class Index:
    def __init__(self, passages: list[dict]):
        self.p = passages
        self.docs = [Counter(terms(f"{x['section'] or x['chapter']} {x['text'][:220]} {x['text']}")) for x in passages]
        self.titles = [Counter(terms(x["section"] or x["chapter"])) for x in passages]
        self.len = [sum(d.values()) for d in self.docs]
        self.tlen = [max(1, sum(d.values())) for d in self.titles]
        self.avg = sum(self.len) / max(1, len(self.len))
        self.tavg = sum(self.tlen) / max(1, len(self.tlen))
        df = Counter(t for d in self.docs for t in d)
        n = len(passages)
        self.idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in df.items()}

    def search(self, query: str, k: int = 6, doc_filter: str | None = None) -> list[tuple[float, dict]]:
        extra = " ".join(EXPAND[w] for w in re.findall(r"[a-z]+", query.lower()) if w in EXPAND)
        q = terms(query + " " + extra)
        doc_filter = doc_filter if doc_filter is not None else (scope(query) if getattr(self, "scoped", False) else None)
        scored = []
        for i, d in enumerate(self.docs):
            if doc_filter and not self.p[i]["doc"].startswith(doc_filter):
                continue
            s = 0.0
            ti = self.titles[i]
            for t in q:
                f = d.get(t)
                if f:
                    s += self.idf[t] * f * (K1 + 1) / (f + K1 * (1 - B + B * self.len[i] / self.avg))
                g = ti.get(t)
                if g:
                    s += TITLE_WEIGHT * self.idf.get(t, 0) * g * (K1 + 1) / (g + K1 * (1 - B + B * self.tlen[i] / self.tavg))
            if s > 0:
                scored.append((s, self.p[i]))
        scored.sort(key=lambda x: -x[0])
        return scored[:k]


def load(rulebook: str = "rbi") -> Index:
    data = json.loads((ROOT / "data" / f"{rulebook}.json").read_text())
    idx = Index(data["passages"])
    idx.meta = {k: data.get(k) for k in ("rulebook", "name", "jurisdiction", "built")}
    idx.scoped = rulebook == "rbi"      # bank / NBFC scoping applies to the RBI rulebook only
    return idx


if __name__ == "__main__":
    rb = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("rbi", "eu", "uk") else "rbi"
    idx = load(rb)
    for s, p in idx.search(" ".join(a for a in sys.argv[1:] if a != rb) or "fraud show cause notice days"):
        print(f"{s:6.2f}  {p['id']:<14} {p['text'][:110]}")
