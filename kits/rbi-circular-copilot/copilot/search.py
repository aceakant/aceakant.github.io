"""Keyword search (BM25) over the passages. No external services, so it runs anywhere,
including in the browser (site/static/rcc/search.js is a line-for-line port).

Usage:  python -m copilot.search "how many days to reply to a show cause notice"
"""
import json, math, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STOP = set("""a an and are as at be by for from has have in is it its of on or shall that the their there these this to was were which with
will may any such all other under per not been also into than then them they who whom what when where how do does can i we our
nbfc nbfcs bank banks applicable directions direction rbi reserve india""".split())
# Phrases written out in some places and abbreviated in others are folded to one token.
PHRASES = [(r"non[- ]performing (assets?|accounts?|loans?|investments?)", "npa"), (r"\bnpas\b", "npa"),
           (r"know your customer", "kyc"), (r"early warning signals?", "ews"),
           (r"video[- ]based customer identification process", "vcip"), (r"v-cip", "vcip"),
           (r"it strategy committee", "itsc"), (r"fraud monitoring returns?", "fmr"),
           (r"red[- ]flagg(ed|ing)", "redflag"), (r"\brfa\b", "redflag"), (r"show cause notices?", "scn")]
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


class Index:
    def __init__(self, passages: list[dict]):
        self.p = passages
        self.docs = [Counter(terms(f"{x['section'] or x['chapter']} {x['section'] or x['chapter']} {x['text'][:220]} {x['text']}")) for x in passages]
        self.len = [sum(d.values()) for d in self.docs]
        self.avg = sum(self.len) / max(1, len(self.len))
        df = Counter(t for d in self.docs for t in d)
        n = len(passages)
        self.idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in df.items()}

    def search(self, query: str, k: int = 6, doc_filter: str | None = None) -> list[tuple[float, dict]]:
        q = terms(query)
        doc_filter = doc_filter if doc_filter is not None else scope(query)
        scored = []
        for i, d in enumerate(self.docs):
            if doc_filter and not self.p[i]["doc"].startswith(doc_filter):
                continue
            s = 0.0
            for t in q:
                f = d.get(t)
                if f:
                    s += self.idf[t] * f * (K1 + 1) / (f + K1 * (1 - B + B * self.len[i] / self.avg))
            if s > 0:
                scored.append((s, self.p[i]))
        scored.sort(key=lambda x: -x[0])
        return scored[:k]


def load(path: Path | None = None) -> Index:
    data = json.loads((path or ROOT / "data" / "passages.json").read_text())
    return Index(data["passages"])


if __name__ == "__main__":
    idx = load()
    for s, p in idx.search(" ".join(sys.argv[1:]) or "fraud show cause notice days"):
        print(f"{s:6.2f}  {p['id']:<14} {p['text'][:110]}")
