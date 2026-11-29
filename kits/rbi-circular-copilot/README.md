# RBI Circular Copilot

An open, auditable question-answering kit for compliance teams at Indian banks and NBFCs. Ask a question in plain
English; get short points, each backed by the **exact RBI paragraph and a word-for-word quote**. Anything the checks
can't prove is removed and listed, so reviewers see what the AI tried to say and why it was rejected.

Live demo: https://aceakant.github.io/rbi-circular-copilot.html · Built by Ajay Kant.

## Why it is built this way

General chatbots answer regulatory questions fluently and sometimes wrongly, and rarely say where an answer came
from. In a regulated function that is the wrong way round: the citation matters more than the prose. This kit is a
**maker-checker** pipeline in which the model is the least-trusted part.

```
question ─▶ search (BM25, no AI) ─▶ top 6 paragraphs ─▶ MAKER AI: points + paragraph id + exact quote
                                                         │
                     RULE CHECK (code): quote found word for word in that paragraph? id one of the six?
                                                         │
                     CHECKER AI: does the quote fully support the point, nothing added?
                                                         │
                 shown: points that pass both · listed: points removed, with the reason · "not found" if none pass
```

* **Grounded only in the source.** The maker sees six numbered paragraphs and may not use outside knowledge; it must
  say "not covered" rather than guess.
* **Deterministic quote check.** Every quote must appear verbatim (after normalising quotes and spaces) in the cited
  paragraph. This removes fabricated citations, which is the most damaging failure in compliance use.
* **Independent checker.** A second model call judges each claim against its quote only, catching points that cite a
  real paragraph but overstate it (wrong number, wrong entity, missing condition).
* **Tamper-proof corpus in the demo.** The web service accepts a paragraph only if its SHA-256 matches the published
  text, so a user can't inject made-up "circulars".
* **Nothing sensitive leaves.** Only the question and public RBI paragraphs are sent to the model.

## Quick start

```bash
pip install pyyaml
python -m copilot.ingest                 # download the Directions in corpus.yaml -> data/passages.json
python -m copilot.search "fraud show cause notice reply time NBFC"     # search only, no AI
ANTHROPIC_API_KEY=... python -m copilot.answer "How many days must an NBFC give to reply to a fraud show cause notice?"
python -m eval.run                       # test set: search hit rate
ANTHROPIC_API_KEY=... python -m eval.run --ai   # full answers: required facts, declined questions, checker removals
python -m copilot.export_web             # refresh the website demo's data and the service's paragraph hashes
```

`COPILOT_MODEL` picks the model (default `claude-sonnet-5-5`).

## What's in the box

| Path | What it does |
|---|---|
| `corpus.yaml` | The Directions loaded: 11 RBI Master Directions (fraud, IRACP, outsourcing and cyber for banks and NBFCs; KYC and Scale Based Regulation for NBFCs; cards for banks). |
| `copilot/ingest.py` | Downloads each Direction from rbi.org.in and splits it into numbered paragraphs (1,217) with chapter, section, URL and SHA-256. |
| `copilot/search.py` | BM25 keyword search with RBI abbreviations folded together (NPA, KYC, EWS, V-CIP, FMR, RFA, SCN) and bank/NBFC scoping. Mirrored line for line in the website's `rcc.js`. |
| `copilot/answer.py` | Maker, rule check and checker, with the prompts. |
| `eval/questions.yaml` | 22 hand-checked questions: the paragraph that answers each, a fact the answer must contain, and 2 questions outside the corpus that must be declined. |
| `eval/run.py` | Scores the pipeline. Last search run: right paragraph top-1 12/20, top-3 15/20, top-6 19/20. |
| `GOVERNANCE.md` | Model-risk notes: intended use, limits, controls, what to test before production. |

## Adapting it for your institution

1. **Your documents.** Add internal policies, SOPs and circular interpretations to `corpus.yaml` (or write a loader
   for your document store) and keep the paragraph-id scheme, so every answer still cites a specific clause.
2. **Your test set.** Add 50-100 questions your compliance team actually gets, with the clause that answers each. Run
   `eval.run` before every change to documents, prompts, search or model, and keep the results as evidence.
3. **Better search.** For larger corpora add an embedding model alongside BM25 (hybrid search) and a re-ranker; keep
   BM25 for exact terms like paragraph numbers and defined terms.
4. **Freshness.** Schedule `ingest` weekly and diff paragraph hashes to flag amended text; RBI updates Directions
   in place ("Updated as on …").
5. **PDF-only Directions.** Some Directions (e.g. the commercial bank KYC Direction) are published only as PDFs on
   rbidocs.rbi.org.in. Add a PDF text extractor (e.g. `pdfplumber`) and the same paragraph splitter.
6. **Hosting.** Run the model in your approved cloud region or through your gateway; log question, paragraphs,
   draft, checks and final answer for audit.

A research aid, not legal advice: it answers only from the paragraphs it finds, can miss a relevant paragraph, and
reflects the text on the date it was downloaded.
