"""Download a rulebook and split it into citable passages.

Rulebooks (rulebooks/<name>.yaml): rbi (RBI Master Directions), eu (EU regulations and directives from the
EU Publications Office), uk (UK legislation from legislation.gov.uk and PRA Rulebook parts).
Each passage is the smallest numbered unit a compliance team cites: an RBI paragraph ("NBFC-FRM:8"), an EU
article paragraph ("DORA:6(4)"), a UK regulation paragraph ("MLR:28(2)") or a PRA rule ("PRA-OUT:2.1"),
with its chapter, section, source link and SHA-256.
Usage:  python -m copilot.ingest rbi|eu|uk      (writes data/<rulebook>.json)
"""
import hashlib, html, json, re, sys, time, urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
MAX_CHARS = 2400          # longer paragraphs are split into parts a, b, ...
PARA = re.compile(r"^(\d{1,3})\.(?:\s+(.*))?$")
CHAPTER = re.compile(r"^Chapter\s+[IVXLC]+\b.*", re.I)
SECTION = re.compile(r"^[A-Z]\.\s+\S.*")


def fetch(url: str, accept: str = "text/html", lang: str = "") -> str:
    h = {"User-Agent": "Mozilla/5.0 (regulation-copilot research kit)", "Accept": accept}
    if lang:
        h["Accept-Language"] = lang
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", errors="ignore")


def to_lines(page: str) -> list[str]:
    page = re.sub(r"(?is)<(script|style).*?</\1>", "", page)
    page = re.sub(r"(?is)<sup>.*?</sup>", "", page)            # footnote markers
    text = html.unescape(re.sub(r"<[^>]+>", "\n", page)).replace("\xa0", " ")
    lines = [re.sub(r"\s+", " ", l).strip() for l in text.split("\n")]
    return [l for l in lines if l]


def body(lines: list[str]) -> list[str]:
    """Keep the text from the Introduction to the footnotes, skipping the table of contents."""
    starts = [i for i, l in enumerate(lines) if l == "Introduction"]
    start = starts[-1] if starts else 0
    end = len(lines)
    for i in range(start, len(lines)):
        if lines[i].startswith(("Top", "© Reserve Bank of India")) or lines[i] in ("Footnotes", "Annex I", "Annex - I"):
            end = i
            break
    return lines[start:end]


def passage(doc, key, ref, chapter, section, url, text):
    text = re.sub(r"\s+", " ", text).strip()
    return {"id": f"{doc['id']}:{key}", "doc": doc["id"], "doc_title": doc["title"], "para": ref,
            "chapter": chapter, "section": section, "url": url, "text": text,
            "sha256": hashlib.sha256(text.encode()).hexdigest()}


def split(doc: dict, lines: list[str], url: str) -> list[dict]:
    out, chapter, section, cur = [], "", "", None

    def close():
        if not cur:
            return
        text = " ".join(cur["parts"]).strip()
        pieces = [text] if len(text) <= MAX_CHARS else _chunks(text)
        for k, piece in enumerate(pieces):
            pid = cur["para"] + ("" if len(pieces) == 1 else "abcdefghijklmnop"[k])
            out.append(passage(doc, pid, pid, cur["chapter"], cur["section"], url, piece))

    queue = list(lines)
    while queue:
        line = queue.pop(0)
        # The page sometimes runs the next numbered paragraph on in the same line ("... Board. 8. Special ...").
        if cur and cur["para"].isdigit():
            nxt = int(cur["para"]) + 1
            m2 = re.search(rf"(?<=[.:;)\]])\s+{nxt}\.\s+(?=[A-Z‘'(“])", line)
            if m2 and m2.start() > 0:
                queue.insert(0, line[m2.end() - len(f"{nxt}. ") - 0:].lstrip())
                line = line[: m2.start()]
        if CHAPTER.match(line):
            close(); cur = None; chapter, section = line, ""; continue
        m = PARA.match(line)
        if m:
            close()
            cur = {"para": m.group(1), "chapter": chapter, "section": section, "parts": [m.group(2) or ""]}
            continue
        if SECTION.match(line) and len(line) < 140 and not line.endswith("."):
            close(); cur = None; section = line; continue
        if cur:
            # A lone footnote number or a cross-reference title broken onto its own line joins the paragraph.
            if re.fullmatch(r"\d{1,2}", line):
                continue
            cur["parts"].append(line)
    close()
    return out


def _chunks(text: str) -> list[str]:
    sents = re.split(r"(?<=[.;:])\s+(?=\(\w{1,4}\)|[A-Z])", text)
    out, buf = [], ""
    for s in sents:
        if buf and len(buf) + len(s) > MAX_CHARS:
            out.append(buf.strip()); buf = ""
        buf += " " + s
    if buf.strip():
        out.append(buf.strip())
    return out


# ---------- EU: Official Journal text from the Publications Office (XHTML with ELI ids) ----------
def load_eu(doc, cfg):
    from bs4 import BeautifulSoup
    import warnings
    warnings.filterwarnings("ignore")
    x = fetch(cfg["source_url"].format(celex=doc["celex"]), accept="application/xhtml+xml", lang="eng")
    soup = BeautifulSoup(x, "lxml")
    link = cfg["link_url"].format(celex=doc["celex"])
    out, chapter = [], ""
    for el in soup.find_all(["p", "div"]):
        cls = " ".join(el.get("class") or [])
        if el.name == "p" and "oj-ti-section-1" in cls:
            nxt = el.find_next("p", class_="oj-ti-section-2")
            chapter = el.get_text(" ", strip=True) + (" – " + nxt.get_text(" ", strip=True) if nxt else "")
        if el.name != "div" or not re.fullmatch(r"art_\d+[a-z]?", el.get("id") or ""):
            continue
        n = el["id"][4:]
        st = el.find("p", class_="oj-sti-art")
        title = st.get_text(" ", strip=True) if st else ""
        paras = [d for d in el.find_all("div", recursive=False) if re.fullmatch(r"\d{3}\.\d{3}", d.get("id") or "")]
        if paras:
            for d in paras:
                k = str(int(d["id"].split(".")[1]))
                txt = re.sub(r"^\s*\d+\.\s+", "", d.get_text(" ", strip=True))
                if len(txt) > 20:
                    out.append(passage(doc, f"{n}({k})", f"Art {n}({k})", chapter, f"Article {n} – {title}", f"{link}#art_{n}", txt))
        else:
            body = [c.get_text(" ", strip=True) for c in el.find_all(recursive=False) if not (c.name == "p" and "oj-ti-art" in " ".join(c.get("class") or [])) and "eli-title" not in " ".join(c.get("class") or [])]
            txt = " ".join(body)
            if len(txt) > 20:
                out.append(passage(doc, n, f"Art {n}", chapter, f"Article {n} – {title}", f"{link}#art_{n}", txt))
    return _split_long(out)


# ---------- UK legislation: current text as CLML XML from legislation.gov.uk ----------
def load_uk_legislation(doc, cfg):
    from lxml import etree
    raw = fetch(f"https://www.legislation.gov.uk/{doc['leg']}/data.xml", accept="application/xml").encode()
    root = etree.fromstring(raw)
    ns = {"l": root.nsmap.get(None)}
    body = root.find(".//l:Body", ns)
    kind = "reg" if "/uksi/" in "/" + doc["leg"] else "s"
    out, seen = [], set()

    def text_of(e):
        bits = []
        for t in e.iter():
            tag = etree.QName(t).localname
            if tag in ("Commentary", "CommentaryRef", "Title") or t.get("Status") == "Prospective":
                continue
            if t.text and tag not in ("Pnumber",):
                bits.append(t.text)
            if tag == "Pnumber" and t.text:
                bits.append(f"({t.text})")
            if t.tail:
                bits.append(t.tail)
        return re.sub(r"\s+", " ", " ".join(bits)).strip()

    for p1 in body.iter("{%s}P1" % ns["l"]):
        if p1.get("Status") == "Prospective" or any(a.get("Status") == "Prospective" for a in p1.iterancestors()):
            continue
        num = (p1.findtext("l:Pnumber", namespaces=ns) or "").strip()
        if not num:
            continue
        grp = p1.getparent()
        title = (grp.findtext("l:Title", namespaces=ns) or "").strip() if etree.QName(grp).localname == "P1group" else ""
        part = next((a.findtext("l:Title", namespaces=ns) for a in p1.iterancestors() if etree.QName(a).localname in ("Part", "Chapter") and a.findtext("l:Title", namespaces=ns)), "")
        url = (p1.get("DocumentURI") or "").replace("http://", "https://")
        p2s = p1.findall("l:P1para/l:P2", ns)
        units = [(f"{num}({(p2.findtext('l:Pnumber', namespaces=ns) or '').strip()})", p2) for p2 in p2s] if p2s else [(num, p1)]
        for key, el in units:
            if key in seen:
                continue
            txt = text_of(el)
            txt = re.sub(r"^\(\d+[A-Z]?\)\s*", "", txt)
            if len(txt) < 25 or re.fullmatch(r"[.\s…]+", txt):
                continue
            seen.add(key)
            out.append(passage(doc, key, f"{kind} {key}", part or "", f"{kind.capitalize()} {num} – {title}" if title else f"{kind.capitalize()} {num}",
                               (p2_url if (p2_url := (el.get("DocumentURI") or "").replace("http://", "https://")) else url), txt))
    return _split_long(out)


# ---------- PRA Rulebook parts (HTML) ----------
def load_pra(doc, cfg):
    from bs4 import BeautifulSoup
    url = f"https://www.prarulebook.co.uk/pra-rules/{doc['pra']}/"
    soup = BeautifulSoup(fetch(url), "lxml")
    out, chapter, seen = [], "", set()
    for el in soup.find_all("div", class_=["chapter-section", "row-block"]):
        cls = el.get("class") or []
        if "chapter-section" in cls:
            n, h = el.find("span", class_="chapter-number"), el.find(class_="chapter-heading")
            chapter = f"{n.get_text(strip=True) if n else ''} {h.get_text(' ', strip=True) if h else ''}".strip()
            continue
        num = el.find("span", class_="rule-number")
        col = el.find("div", class_="div-row__col-2")
        if not num or not col:
            continue
        n = num.get_text(strip=True)
        for junk in col.find_all(["ul"], class_="list-links"):
            junk.decompose()
        txt = re.sub(r"\s+", " ", col.get_text(" ", strip=True))
        txt = re.sub(r"\s+([,.;:)’])", r"\1", txt).replace("( ", "(")
        txt = re.split(r"\s\d{2}/\d{2}/\d{4}\b|\sPast version of", txt)[0].strip()
        if n in seen or len(txt) < 20 or txt.startswith("[Deleted]"):
            continue
        seen.add(n)
        out.append(passage(doc, n, n, chapter, chapter, f"{url}#{el.get('id', '')}", txt))
    return _split_long(out)


def _split_long(ps):
    out = []
    for p in ps:
        if len(p["text"]) <= MAX_CHARS:
            out.append(p); continue
        for k, piece in enumerate(_chunks(p["text"])):
            q = dict(p, id=p["id"] + "abcdefghijklmnop"[k], para=p["para"] + " (part " + str(k + 1) + ")", text=piece,
                     sha256=hashlib.sha256(piece.encode()).hexdigest())
            out.append(q)
    return out


def load_rbi(doc, cfg):
    url = cfg["source_url"].format(rbi_id=doc["rbi_id"])
    ps = split(doc, body(to_lines(fetch(url))), url)
    for p in ps:
        p["para"] = "¶" + p["para"]
    return ps


LOADERS = {"rbi_html": load_rbi, "eu_cellar": load_eu, "uk_legislation": load_uk_legislation, "pra_html": load_pra}


def main() -> int:
    rb = sys.argv[1] if len(sys.argv) > 1 else "rbi"
    cfg = yaml.safe_load((ROOT / "rulebooks" / f"{rb}.yaml").read_text())
    passages, report = [], []
    for doc in cfg["documents"]:
        try:
            ps = LOADERS[doc.get("loader") or cfg["loader"]](doc, cfg)
        except Exception as e:  # keep going; report what failed
            report.append(f"FAILED {doc['id']}: {e}")
            continue
        passages += ps
        report.append(f"{doc['id']}: {len(ps)} passages")
        time.sleep(1)  # be polite to the source sites
    ids = [p["id"] for p in passages]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        report.append(f"FAILED duplicate ids: {sorted(dup)[:10]}")
    out = ROOT / "data" / f"{rb}.json"
    out.write_text(json.dumps({"rulebook": rb, "name": cfg["name"], "jurisdiction": cfg["jurisdiction"],
                               "built": time.strftime("%Y-%m-%d"), "passages": passages}, ensure_ascii=False, indent=0))
    print("\n".join(report))
    print(f"{len(passages)} passages -> {out}")
    return 1 if any(r.startswith("FAILED") for r in report) else 0


if __name__ == "__main__":
    sys.exit(main())
