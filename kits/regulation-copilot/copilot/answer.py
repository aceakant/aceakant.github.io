"""Answer a compliance question from the Directions, with a maker-checker:

  1. search   – find the most relevant paragraphs (copilot.search, no AI)
  2. maker    – an AI drafts the answer as short points, each with a paragraph id and an exact quote
  3. rules    – code checks every quote really appears, word for word, in the cited paragraph
  4. checker  – a second AI call checks each point says only what its quote supports
  Only points that pass 3 and 4 are shown. If nothing passes, the copilot says it could not find it.

Usage:  ANTHROPIC_API_KEY=... python -m copilot.answer rbi "How long does an NBFC give to reply to a fraud show cause notice?"
        ANTHROPIC_API_KEY=... python -m copilot.answer eu "When must a major ICT incident be reported under DORA?"
Set COPILOT_MODEL to choose the model (default below). Nothing but the question and the public
RBI paragraphs is sent to the model.
"""
import json, os, re, sys, urllib.request

from .search import load

MODEL = os.environ.get("COPILOT_MODEL", "claude-sonnet-5-5")
API = "https://api.anthropic.com/v1/messages"
TOP_K = 8

MAKER = """You answer compliance questions for {jurisdiction} using ONLY the numbered passages given.
Rules:
- Write 1 to 5 short points that answer the question. Each point must be supported by ONE paragraph.
- For each point give the passage id exactly as shown (e.g. "NBFC-FRM:6", "DORA:19(1)", "MLR:28(2)") and a quote: 8 to 40 words copied
  character for character from that paragraph that proves the point. Do not change, shorten or join words inside a quote.
- If the passages do not answer the question, set "covered" to false and give no points. Never use outside knowledge.
- Note in "caveat" anything the reader must check (who the rule applies to, a cross-referenced provision not given, national implementation of a directive).
Reply with JSON only: {"covered": true|false, "points": [{"text": "...", "id": "...", "quote": "..."}], "caveat": "..."}"""

CHECKER = """You are the checker in a maker-checker review of a compliance answer. For each numbered point you get the
claim and the exact quote from the RBI paragraph it cites. Decide if the quote fully supports the claim, with no added
facts, numbers, conditions or entity types. Reply with JSON only:
{"results": [{"n": 1, "ok": true|false, "reason": "short reason if not ok"}]}"""


def norm(s: str) -> str:
    s = s.replace("‘", "'").replace("’", "'").replace("“", '"').replace("”", '"').replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", s).strip().lower()


def call(system: str, user: str, max_tokens: int = 1200) -> dict:
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        raise SystemExit("Set ANTHROPIC_API_KEY to use the AI steps (search works without it: python -m copilot.search).")
    body = json.dumps({"model": MODEL, "max_tokens": max_tokens, "system": system,
                       "messages": [{"role": "user", "content": user}]}).encode()
    req = urllib.request.Request(API, data=body, headers={
        "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        text = json.loads(r.read())["content"][0]["text"]
    m = re.search(r"\{.*\}", text, re.S)
    return json.loads(m.group(0)) if m else {}


def rule_check(draft: dict, passages: dict) -> list[dict]:
    """Deterministic checks: the id was one of the paragraphs given, and the quote is in it word for word."""
    out = []
    for i, p in enumerate(draft.get("points") or [], 1):
        pid, quote = str(p.get("id", "")), str(p.get("quote", ""))
        reason = ""
        if pid not in passages:
            reason = "cites a paragraph that was not provided"
        elif len(quote.split()) < 6:
            reason = "quote too short to prove the point"
        elif norm(quote) not in norm(passages[pid]["text"]):
            reason = "quote not found word for word in the cited paragraph"
        out.append({"n": i, **p, "rule_ok": not reason, "reason": reason})
    return out


def ai_check(points: list[dict]) -> dict:
    todo = [p for p in points if p["rule_ok"]]
    if not todo:
        return {}
    user = "\n\n".join(f"{p['n']}. Claim: {p['text']}\nQuote ({p['id']}): \"{p['quote']}\"" for p in todo)
    res = call(CHECKER, user, 600).get("results") or []
    return {int(r.get("n", 0)): r for r in res}


def ask(question: str, rulebook: str = "rbi", k: int = TOP_K, use_ai_checker: bool = True) -> dict:
    idx = load(rulebook)
    hits = idx.search(question, k)
    passages = {p["id"]: p for _, p in hits}
    if not hits:
        return {"question": question, "covered": False, "points": [], "rejected": [], "sources": []}
    context = "\n\n".join(f"[{p['id']}] {p['doc_title']}, {p['para']} ({p['section'] or p['chapter']})\n{p['text']}"
                          for _, p in hits)
    draft = call(MAKER.replace("{jurisdiction}", idx.meta["jurisdiction"]), f"Question: {question}\n\nPassages:\n{context}")
    points = rule_check(draft, passages)
    verdicts = ai_check(points) if use_ai_checker else {}
    kept, rejected = [], []
    for p in points:
        v = verdicts.get(p["n"], {"ok": True}) if p["rule_ok"] else {"ok": False}
        ok = p["rule_ok"] and v.get("ok", False) is not False
        rec = {"text": p.get("text"), "id": p.get("id"), "quote": p.get("quote"),
               "url": passages.get(p.get("id"), {}).get("url"),
               "reason": p["reason"] or v.get("reason", "")}
        (kept if ok else rejected).append(rec)
    return {"question": question, "covered": bool(draft.get("covered")) and bool(kept), "points": kept,
            "rejected": rejected, "caveat": draft.get("caveat", ""),
            "sources": [{"id": p["id"], "title": p["doc_title"], "para": p["para"], "url": p["url"]} for _, p in hits]}


if __name__ == "__main__":
    rb = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("rbi", "eu", "uk") else "rbi"
    q = " ".join(a for a in sys.argv[1:] if a != rb) or "How long does an NBFC give a borrower to reply to a fraud show cause notice?"
    r = ask(q, rb)
    if not r["covered"]:
        print("Not found in the Directions loaded. Closest paragraphs:", ", ".join(s["id"] for s in r["sources"]))
    for p in r["points"]:
        print(f"• {p['text']}\n  [{p['id']}] \"{p['quote']}\"")
    for p in r["rejected"]:
        print(f"✗ removed by checker: {p['text']} ({p['reason']})")
    if r.get("caveat"):
        print("Check:", r["caveat"])
