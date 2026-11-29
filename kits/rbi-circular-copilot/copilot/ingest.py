"""Download RBI Master Directions and split them into citable paragraphs.

Each numbered paragraph ("12. ...", with its sub-clauses) becomes one passage, tagged with the
document id, paragraph number, chapter and section, so every answer can cite "NBFC-FRM ¶8".
Usage:  python -m copilot.ingest            (writes data/passages.json)
"""
import hashlib, html, json, re, sys, time, urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
MAX_CHARS = 2400          # longer paragraphs are split into parts a, b, ...
PARA = re.compile(r"^(\d{1,3})\.(?:\s+(.*))?$")
CHAPTER = re.compile(r"^Chapter\s+[IVXLC]+\b.*", re.I)
SECTION = re.compile(r"^[A-Z]\.\s+\S.*")


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "rbi-circular-copilot/1.0 (research kit)"})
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


def split(doc: dict, lines: list[str], url: str) -> list[dict]:
    out, chapter, section, cur = [], "", "", None

    def close():
        if not cur:
            return
        text = " ".join(cur["parts"]).strip()
        pieces = [text] if len(text) <= MAX_CHARS else _chunks(text)
        for k, piece in enumerate(pieces):
            pid = cur["para"] + ("" if len(pieces) == 1 else "abcdefghijklmnop"[k])
            out.append({
                "id": f"{doc['id']}:{pid}", "doc": doc["id"], "doc_title": doc["title"], "para": pid,
                "chapter": cur["chapter"], "section": cur["section"], "url": url, "text": piece,
                "sha256": hashlib.sha256(piece.encode()).hexdigest(),
            })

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


def main() -> int:
    cfg = yaml.safe_load((ROOT / "corpus.yaml").read_text())
    passages, report = [], []
    for doc in cfg["documents"]:
        url = cfg["source_url"].format(rbi_id=doc["rbi_id"])
        try:
            lines = body(to_lines(fetch(url)))
        except Exception as e:  # keep going; report what failed
            report.append(f"FAILED {doc['id']}: {e}")
            continue
        ps = split(doc, lines, url)
        passages += ps
        report.append(f"{doc['id']}: {len(ps)} passages")
        time.sleep(1)  # be polite to rbi.org.in
    out = ROOT / "data" / "passages.json"
    out.write_text(json.dumps({"built": time.strftime("%Y-%m-%d"), "passages": passages}, ensure_ascii=False, indent=0))
    print("\n".join(report))
    print(f"{len(passages)} passages -> {out}")
    return 1 if any(r.startswith("FAILED") for r in report) else 0


if __name__ == "__main__":
    sys.exit(main())
