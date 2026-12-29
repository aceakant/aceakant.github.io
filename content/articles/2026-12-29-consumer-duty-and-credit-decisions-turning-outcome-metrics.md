---
title: 'Consumer Duty and credit decisions: turning outcome metrics into evidence'
slug: consumer-duty-and-credit-decisions-turning-outcome-metrics
date: '2026-12-29'
category: Credit Risk
status: draft
test_run: false
market: UK
scenario: a mid-sized UK card and personal loan issuer (an illustrative composite, not a real firm)
publish_at: null
review_issue: 17
reminded: false
summary: The FCA's Consumer Duty asks lenders to show good customer outcomes, not just describe their intentions. This piece covers the outcome metrics a UK lender can track across the credit lifecycle, and how analytics turns them into evidence a board can act on.
hook:
  question: According to the FCA's latest Financial Lives survey, what share of UK adults show at least one characteristic of vulnerability?
  min: 0
  max: 100
  step: 1
  start: 25
  unit: '%'
  answer: 49
  answer_label: Almost half (49%)
  explain: 'The FCA''s Financial Lives 2024 survey (published May 2025) found 49% of UK adults, about 26.4 million people, showed at least one characteristic of vulnerability. That is down from 52% in 2022. The FCA links vulnerability to four drivers: health, life events, resilience and capability. For a lender, ''vulnerable'' describes a large share of the book, not a rare edge case.'
  source_url: https://www.fca.org.uk/publication/financial-lives/financial-lives-survey-2024-key-findings.pdf
star:
  situation: A UK card and loan issuer has Consumer Duty policies in place but only a sprawling, unfocused set of metrics.
  task: Build a small, defensible set of outcome measures that show whether customers, including vulnerable ones, are getting good results.
  action: Map metrics to the four outcomes, set thresholds, segment by customer group, automate monthly packs, and log every action taken.
  result: Illustratively, monitoring moves from quarterly to monthly, one segment gap is caught early, and board reporting gets simpler.
process:
- title: Map metrics to four outcomes
  detail: Choose three to five credit-controllable measures for each Consumer Duty outcome. Drop anything nobody would act on.
- title: Set thresholds and owners
  detail: Agree tolerances and the action each breach triggers before the data arrives, with a named owner for each metric.
- title: Segment by customer group
  detail: Split results by flagged vulnerability, age, income, channel and source, then test whether gaps are real or noise.
- title: Automate the monthly pack
  detail: Use a governed data warehouse with lineage, and let LLMs draft theme summaries that a person reviews.
- title: Log actions and follow-up
  detail: Record what was seen, what was changed and what happened next, so the board report rests on evidence.
calculator:
  title: How many analyst hours could automated outcome packs give back?
  inputs:
  - id: portfolios
    label: Portfolios needing a monthly outcomes pack
    value: 6
    min: 1
    max: 30
    step: 1
    unit: portfolios
  - id: hours_per_pack
    label: Manual hours per pack, per month
    value: 30
    min: 5
    max: 120
    step: 5
    unit: hours
  - id: automation_share
    label: Share of the work you could automate
    value: 60
    min: 10
    max: 90
    step: 5
    unit: '%'
  formula: portfolios * hours_per_pack * 12 * automation_share / 100
  result_label: Analyst hours released per year
  result_unit: hours
  basis: 'Illustrative model: portfolios × manual hours per monthly pack × 12 months × share automated. No external data; replace the inputs with your own.'
roi:
- metric: Analyst time released
  value: About 1,300 hours a year
  basis: 'Illustrative model: 6 portfolios × 30 hours × 12 months × 60% automated = 1,296 hours'
- metric: Value of that time
  value: About £58,000 a year
  basis: 'Illustrative model: 1,296 hours × assumed £45 per hour loaded cost = £58,320'
- metric: Outcome reviews per year
  value: 12 instead of 4
  basis: 'Illustrative model: monthly rather than quarterly monitoring cycle, so a gap can surface weeks earlier'
myth_fact:
- statement: The Consumer Duty only applies to products sold after it came into force.
  fact: false
  explain: It applied to existing products and services open to sale or renewal from 31 July 2023 and to closed products from 31 July 2024, so back books are in scope (FCA PS22/9).
- statement: The FCA requires firms to report a prescribed list of outcome metrics.
  fact: false
  explain: Firms are not required to monitor or report specific metrics. FG22/5 gives examples of data firms could use, and firms must use judgement to choose measures that show whether they deliver good outcomes.
- statement: A firm's board must review at least annually the report on the outcomes its retail customers receive under the Duty.
  fact: true
  explain: PRIN 2A.8.4R requires the governing body, at least annually, to review and approve the firm's report on outcomes, confirm whether it is satisfied the firm is complying with the Duty, and assess whether future strategy is consistent with it.
image: media/consumer-duty-and-credit-decisions-turning-outcome-metrics/star-card.png
factcheck:
  status: needs-review
  summary: '5 corrected, 7 verified · Needs review: The FCA''s CP26/23 (June 2026) proposes that firms need not produce a stand-alone Consumer Duty board report, with final rules expected in Q1 2027. The article reflects the current PRIN 2A.8 rules, so re-check before publication if the policy statement has landed.; The 140-metric dashboard anecdote is now hypothetical. Confirm the author is comfortable with that framing.; The FG21/1 four-driver claim was checked against FCA Financial Lives material and secondary summaries, not the FG21/1 PDF itself. A human may want to confirm against the guidance text.'
sources:
- title: 'FCA, Financial Lives 2024: Key findings'
  url: https://www.fca.org.uk/publication/financial-lives/financial-lives-survey-2024-key-findings.pdf
- title: Regulation Tomorrow, FCA Financial Lives 2024 Survey
  url: https://www.regulationtomorrow.com/2025/05/fca-financial-lives-2024-survey/
- title: 'FCA, PS22/9: A new Consumer Duty'
  url: https://www.fca.org.uk/publication/policy/ps22-9.pdf
- title: FCA Handbook, PRIN 2A The Consumer Duty
  url: https://handbook.fca.org.uk/handbook/prin2a
- title: 'FCA, Evaluation Paper 26/1: Persistent debt remedies'
  url: https://www.fca.org.uk/publications/corporate-documents/evaluation-paper-26-1-credit-card-persistent-debt-remedies-introduced-2018
- title: 'FCA, Financial Lives 2024: Consumer investments'
  url: https://www.fca.org.uk/publication/financial-lives/fls-2024-consumer-investments.pdf
- title: 'FCA, Outcomes monitoring: good practice and areas for improvement'
  url: https://www.fca.org.uk/publications/good-and-poor-practice/outcomes-monitoring-good-practice-and-areas-improvement
linkedin_post: 'Can you prove your customers got good outcomes, or only that you meant well?


  That is the real Consumer Duty question for UK lenders. The FCA''s Financial Lives 2024 survey found 49% of UK adults show a characteristic of vulnerability, so ''average'' outcomes can hide a lot.


  Three things I''d do:


  1. Pick three to five metrics per Duty outcome, each with an owner, a threshold and a pre-agreed action.

  2. Segment everything. A healthy overall arrears rate can sit on top of one struggling group.

  3. Automate the monthly pack, keep humans on the judgement, and log every decision. The log is half the evidence.


  Picture the 140-metric dashboard. It is a very colourful way of avoiding a decision.


  Fewer metrics, reviewed monthly, with someone accountable, beat a rainbow of RAG statuses every time.


  Which outcome metric would you struggle most to evidence today: price and value, understanding, or support?'
linkedin_shared: false
---

## The problem

The FCA's Consumer Duty has applied to open products since 31 July 2023 and to closed products since 31 July 2024. By now many UK lenders will have the policies, the training and the slide deck. The harder question is the one the FCA actually asks: can you show, with data, that customers are getting good outcomes?

The Duty sets four outcomes: products and services, price and value, consumer understanding, and consumer support. It also sits on three cross-cutting rules: act in good faith, avoid causing foreseeable harm, and enable and support customers to pursue their financial objectives. Firms must monitor the outcomes their customers receive, and the board must, at least annually, review and approve a report on those outcomes and confirm whether it is satisfied the firm is complying with the Duty. In June 2026 the FCA consulted (CP26/23) on no longer requiring a stand-alone Duty report, so this can sit inside a firm's normal board reporting, with final rules expected in early 2027. Either way, the board still needs the evidence.

The FCA does not hand you a prescribed list of metrics. That is the freedom and the trap. Picture a dashboard with 140 measures, a rainbow of RAG statuses, and nobody able to say which three matter. That is not evidence. It is a very colourful way of avoiding a decision.

Credit has a particular challenge. A lender's decisions (approve, price, set the limit, collect) shape outcomes for years. And the FCA's Financial Lives 2024 survey found that almost half of UK adults (49%) show at least one characteristic of vulnerability. Average outcomes can look healthy while a specific group is quietly struggling.

## How I'd solve it

Here is the approach I'd take, told through an illustrative scenario: a composite mid-sized UK card and personal loan issuer. It is not a real firm, and the numbers are invented to show the method.

**Step 1: Fewer metrics, mapped to the four outcomes.** For each outcome I'd pick three to five measures that a credit team can influence:

- *Products and services:* share of accepted customers inside the defined target market; first-payment default and early arrears (say, within six months of opening); take-up and later performance of credit limit increases.
- *Price and value:* risk-adjusted margin by segment against the price charged; the share of card customers in persistent debt, which the FCA's CONC 6.7 rules already require firms to act on.
- *Consumer understanding:* results of communication testing; call-backs and complaints that cite confusion.
- *Consumer support:* forbearance offered versus requested; time to resolve; complaints per 1,000 accounts and Financial Ombudsman Service outcomes.

**Step 2: Define the threshold before the number arrives.** Each metric gets an owner, a tolerance and a pre-agreed action. 'We will look into it' is not an action. 'Credit policy reviews the cut-off within 30 days' is.

**Step 3: Segment, because averages hide harm.** Overall arrears can improve while one group gets worse. The pack should split results by customer characteristics the firm can lawfully and reliably observe, such as flagged vulnerability, age band, income band, channel and acquisition source. The test is simple: do comparable customers get comparably good outcomes? A basic statistical check separates a real gap from noise, so the team does not chase ghosts.

**Step 4: Automate the pack, keep humans on the judgement.** In the scenario, outcome data sits in a cloud warehouse (BigQuery would do the job) with lineage from source to metric. SQL refreshes the pack monthly. An LLM can help summarise complaint themes and call notes, with a person reviewing every summary before it reaches a committee. The AI drafts; accountable people decide.

**Step 5: Keep an action log.** Evidence is not only the metric. It is the metric, the decision and the follow-up. The log is what lets a board report say 'here is what we saw, here is what we changed, here is what happened next'.

**Illustrative result.** In the scenario, the first monthly run shows that customers acquired through one channel hit early arrears more often, despite similar scores at application. The team finds that the affordability inputs for that channel are stale. They fix the data feed and tighten the initial limit. A quarterly cycle would have found the problem about two months later. This is an illustration of the method, not a claim about any real firm.

## Benefit evaluation

The benefit is mostly about avoiding harm and saving time, and the time saving is the easiest to put numbers on. Here is an illustrative model; swap in your own figures with the calculator.

- Six portfolios, each needing a monthly outcomes pack that takes about 30 hours by hand.
- Manual effort: 6 × 30 × 12 = 2,160 hours a year.
- If 60% of that is automated: 2,160 × 0.60 = **1,296 hours** released.
- At an assumed loaded cost of £45 an hour, that is about **£58,000 a year**.

That is the modest number. The more important one is frequency. Moving from four reviews a year to twelve means a problem sits undetected for weeks rather than months. I can't price that precisely without a real book, but fewer customers harmed for fewer months means fewer remediation headaches, fewer complaints and a better story for the board.

There are two analytics gains beyond the arithmetic. First, the same segmented data that proves outcomes also sharpens underwriting and collections strategy, so the work pays twice. Second, a short, well-governed metric set makes the annual board report a summary of what you already know, not a scramble.

One honest caveat: automation does not make the judgement for you. A metric that flags a gap only helps if someone owns the response.

## Takeaways

- The FCA does not prescribe metrics, so choose a small set tied to the four outcomes and be ready to defend each one.
- Every metric needs an owner, a threshold and a pre-agreed action. Without those it is decoration.
- Segment your results. Average outcomes can look fine while a group is quietly worse off.
- Automate the pack, keep humans on the judgement, and log the decisions. The log is half the evidence.
- Fewer, better metrics reviewed monthly beat 140 metrics reviewed when someone remembers.
