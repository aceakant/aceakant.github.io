# Regulation Copilot (RBI · UK · EU)

An open, auditable question-answering kit for compliance teams at banks, NBFCs, lenders and payment firms. Ask a
question in plain English; get short points, each backed by the **exact provision and a word-for-word quote**. Anything the checks
can't prove is removed and listed, so reviewers see what the AI tried to say and why it was rejected.

Three rulebooks ship with it, each with a live demo:

| Rulebook | What it covers | Passages | Live demo |
|---|---|---|---|
| `rbi` | 11 RBI Master Directions for commercial banks and NBFCs (fraud, IRACP, outsourcing, cyber, KYC, scale-based regulation, cards) | 1,217 paragraphs | [RBI Circular Copilot](https://aceakant.github.io/rbi-circular-copilot.html) |
| `uk` | Money Laundering Regulations 2017, Payment Services Regulations 2017 (current text, legislation.gov.uk) and PRA Rulebook parts Outsourcing, Operational Resilience, Risk Control, General Organisational Requirements, Credit Risk | 1,259 provisions | [UK Rulebook Copilot](https://aceakant.github.io/uk-rulebook-copilot.html) |
| `eu` | DORA, AI Act, AML Regulation, PSD2, Consumer Credit Directive, GDPR (Official Journal text, articles only) | 2,101 article paragraphs | [EU Rulebook Copilot](https://aceakant.github.io/eu-rulebook-copilot.html) |

Built by Ajay Kant.

## Why it is built this way

General chatbots answer regulatory questions fluently and sometimes wrongly, and rarely say where an answer came
from. In a regulated function that is the wrong way round: the citation matters more than the prose. This kit is a
**maker-checker** pipeline in which the model is the least-trusted part.

```
question ─▶ search (BM25, no AI) ─▶ top 8 passages ─▶ MAKER AI: points + passage id + exact quote
                                                         │
                     RULE CHECK (code): quote found word for word in that passage? id one of the eight?
                                                         │
                     CHECKER AI: does the quote fully support the point, nothing added?
                                                         │
                 shown: points that pass both · listed: points removed, with the reason · "not found" if none pass
```

* **Grounded only in the source.** The maker sees eight numbered passages and may not use outside knowledge; it must
  say "not covered" rather than guess.
* **Deterministic quote check.** Every quote must appear verbatim (after normalising quotes and spaces) in the cited
  passage. This removes fabricated citations, which is the most damaging failure in compliance use.
* **Independent checker.** A second model call judges each claim against its quote only, catching points that cite a
  real paragraph but overstate it (wrong number, wrong entity, missing condition).
* **Tamper-proof corpus in the demo.** The web service accepts a passage only if its SHA-256 matches the published
  text of that rulebook, so a user can't inject made-up rules.
* **Nothing sensitive leaves.** Only the question and public regulatory text are sent to the model.

## Quick start

```bash
pip install pyyaml beautifulsoup4 lxml
python -m copilot.ingest rbi              # or uk / eu: download and split -> data/<rulebook>.json
python -m copilot.search eu "when must a major ICT incident be reported"      # search only, no AI
ANTHROPIC_API_KEY=... python -m copilot.answer uk "How long does a customer have to report an unauthorised payment?"
python -m eval.run eu                     # test set: search hit rate
ANTHROPIC_API_KEY=... python -m eval.run eu --ai   # full answers: required facts, declined questions, checker removals
python -m copilot.export_web              # refresh the website demos' data and the service's passage hashes
```

`COPILOT_MODEL` picks the model (default `claude-sonnet-5-5`).

## What's in the box

| Path | What it does |
|---|---|
| `rulebooks/*.yaml` | The documents in each rulebook, with their source and loader. Add a line to cover another document. |
| `copilot/ingest.py` | Loaders: RBI Master Direction pages, EU Official Journal XHTML from the Publications Office, UK legislation XML from legislation.gov.uk, and PRA Rulebook pages. Each splits text into the smallest unit people cite (paragraph, article paragraph, regulation paragraph, rule) with its heading, source link and SHA-256. |
| `copilot/search.py` | BM25 keyword search, title matches counted double, abbreviations folded together (NPA, KYC, CDD, EDD, PEP, SCA, ICT, DPIA…), bank/NBFC scoping for RBI. Mirrored line for line in the website's `rcc.js`. |
| `copilot/answer.py` | Maker, rule check and checker, with the prompts. |
| `eval/rbi.yaml`, `eval/uk.yaml`, `eval/eu.yaml` | Hand-checked questions: the passage that answers each, a fact the answer must contain, and questions outside the rulebook that must be declined. |
| `eval/run.py` | Scores the pipeline. Last search run (right passage among the 8 sent to the AI): RBI 20/20, UK 10/12, EU 11/13. |
| `GOVERNANCE.md` | Model-risk notes: intended use, limits, controls, what to test before production. |

## Adapting it for your institution

1. **Your documents.** Add internal policies, SOPs and regulatory interpretations to a rulebook file (or write a loader
   for your document store) and keep the paragraph-id scheme, so every answer still cites a specific clause.
2. **Your test set.** Add 50-100 questions your compliance team actually gets, with the clause that answers each. Run
   `eval.run` before every change to documents, prompts, search or model, and keep the results as evidence.
3. **Better search.** For larger corpora add an embedding model alongside BM25 (hybrid search) and a re-ranker; keep
   BM25 for exact terms like paragraph numbers and defined terms.
4. **Freshness.** Schedule `ingest` weekly and diff passage hashes to flag amended text; RBI updates Directions
   in place ("Updated as on …"), and legislation.gov.uk serves the current consolidated UK text. The EU rulebook uses
   the Official Journal text as adopted: switch to consolidated versions (CELEX `0…`) once amendments matter.
5. **What's not loaded yet.** FCA Handbook rules (SYSC, CONC, PRIN) need a licensed feed or manual export; EU technical
   standards, EBA guidelines and the AI Act annexes are separate documents; some RBI Directions are PDF-only.
6. **Hosting.** Run the model in your approved cloud region or through your gateway; log question, paragraphs,
   draft, checks and final answer for audit.

A research aid, not legal advice: it answers only from the passages it finds, can miss a relevant paragraph, and
reflects the text on the date it was downloaded.
