# Governance notes (model risk and AI use)

Written to help a bank or NBFC take this kit through its model-risk and AI governance process.

## Intended use
A research aid for compliance, risk and audit staff to **locate** and **summarise** regulatory requirements (RBI, UK, EU),
always with the source provision. Not for: final regulatory interpretations, customer-facing advice, or automated decisions.
A human reads the cited paragraph before relying on any answer.

## Known limits
* **Retrieval misses.** Keyword search can miss the provision that answers a question when the wording differs
  (last test, right passage among the eight sent to the AI: RBI 20/20, UK 10/12, EU 11/13). Large, densely
  cross-referenced laws (EU, UK) are harder than RBI Directions; add embedding search before relying on them. A missed paragraph means an incomplete
  answer, so users must treat "not found" as "not found here", not "no requirement exists".
* **Coverage.** Only the documents in `rulebooks/*.yaml`, as downloaded on the build date. EU text is the Official
  Journal version as adopted (no later amendments, technical standards or national transposition of directives). Circulars issued after it,
  FAQs, and PDF-only Directions are not covered until added.
* **Cross-references.** A paragraph that says "subject to paragraph 12" is answered from its own text; the checker
  does not follow the reference. The maker is asked to flag such cases in its caveat.
* **Applicability.** Many requirements depend on the entity's type, size or licence (NBFC layer, CRR firm, obliged entity, microenterprise). The copilot does not know
  the user's entity; caveats prompt the user to check.

## Controls built in
| Risk | Control |
|---|---|
| Fabricated or altered citation | Code check: quote must appear verbatim in the cited paragraph; else removed and shown |
| Claim overstates its source | Independent checker call judges claim against quote; failures removed and shown |
| Outside knowledge / hallucinated answer | Maker limited to the given paragraphs; must return "not covered" |
| Injected or fake source text | Service accepts only passages whose SHA-256 matches the published rulebook |
| Prompt injection inside a question | Question and paragraphs are treated as data; output is structured JSON only |
| Confidential data leakage | Only the question and public regulatory text are sent; no customer data is needed |
| Silent degradation after changes | Test set (`eval/`) with stored results; rerun on every change |

## Before production
1. Expand the test set to the institution's own questions (50-100), including tricky applicability and out-of-scope
   questions; agree pass thresholds (e.g. top-6 retrieval ≥ 95%, required-fact accuracy ≥ 90%, 100% of out-of-scope
   questions declined, zero unverified quotes shown).
2. Independent validation of the prompts, search and thresholds; document owners and change control.
3. Logging of every question, retrieved paragraphs, draft, check results and final answer, kept per record-retention
   policy; periodic sample review by compliance.
4. Model and data-residency approval for the chosen model endpoint; vendor risk assessment.
5. User guidance and training: what the tool is for, how to read citations, how to report a wrong answer.
