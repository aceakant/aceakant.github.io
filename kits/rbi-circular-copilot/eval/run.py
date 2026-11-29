"""Measure the copilot on the test set.

Search only (no AI, free):   python -m eval.run
  hit@1 / hit@3 / hit@6: share of answerable questions whose answering paragraph is in the top 1 / 3 / 6.
Full answers (needs a key):  python -m eval.run --ai
  also: citation accuracy (every shown quote found word for word, guaranteed by the rule check),
  answers containing the required fact, unanswerable questions correctly declined, points removed by the checker.
"""
import json, sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from copilot.search import load  # noqa: E402

ROOT = Path(__file__).resolve().parent


def main() -> int:
    qs = yaml.safe_load((ROOT / "questions.yaml").read_text())["questions"]
    idx = load()
    rows, hits = [], {1: 0, 3: 0, 6: 0}
    answerable = [q for q in qs if not q.get("unanswerable")]
    for q in answerable:
        ids = [p["id"] for _, p in idx.search(q["q"], 6)]
        rank = next((i + 1 for i, x in enumerate(ids) if x in q["expect"]), None)
        for k in hits:
            hits[k] += bool(rank and rank <= k)
        rows.append({"q": q["q"], "expect": q["expect"], "rank": rank, "top3": ids[:3]})
    n = len(answerable)
    print(f"Search on {n} answerable questions: hit@1 {hits[1]}/{n}, hit@3 {hits[3]}/{n}, hit@6 {hits[6]}/{n}")
    for r in rows:
        if not r["rank"] or r["rank"] > 3:
            print(f"  miss/low: {r['q']}  expected {r['expect']}, got {r['top3']} (rank {r['rank']})")
    result = {"search": {"n": n, **{f"hit@{k}": v for k, v in hits.items()}}, "rows": rows}

    if "--ai" in sys.argv:
        from copilot.answer import ask
        said = declined = removed = shown = 0
        for q in qs:
            r = ask(q["q"])
            shown += len(r["points"]); removed += len(r["rejected"])
            if q.get("unanswerable"):
                declined += not r["covered"]
            elif q.get("must_say"):
                said += q["must_say"].lower() in " ".join(p["text"] + " " + p["quote"] for p in r["points"]).lower()
        must = sum(1 for q in qs if q.get("must_say") and not q.get("unanswerable"))
        un = sum(1 for q in qs if q.get("unanswerable"))
        print(f"Answers with the required fact: {said}/{must}; unanswerable declined: {declined}/{un}; "
              f"points shown {shown}, removed by checker {removed}")
        result["ai"] = {"required_fact": [said, must], "declined": [declined, un], "shown": shown, "removed": removed}

    (ROOT / "last_run.json").write_text(json.dumps(result, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
