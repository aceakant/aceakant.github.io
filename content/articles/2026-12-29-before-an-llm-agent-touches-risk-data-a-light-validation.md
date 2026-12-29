---
title: 'Before an LLM agent touches risk data: a light validation framework'
slug: before-an-llm-agent-touches-risk-data-a-light-validation
date: '2026-12-29'
category: GenAI
status: draft
test_run: false
market: Global
scenario: a mid-sized, internationally active bank (an illustrative composite, not a real institution)
publish_at: null
review_issue: null
reminded: false
summary: LLM agents are reaching risk teams faster than model-risk processes can keep up. Here is a four-part framework covering scope, testing, monitoring and sign-off that is light enough to use and strong enough to defend.
hook:
  question: What share of global employment does the IMF estimate is exposed to AI?
  min: 0
  max: 100
  step: 1
  start: 50
  unit: '%'
  answer: 40
  answer_label: Almost 40%
  explain: The IMF's January 2024 analysis estimated that almost 40% of jobs worldwide are exposed to AI, and its January 2026 blog still cites nearly 40%. Cognitive, data-heavy work such as risk analytics is plausibly part of that exposure, which is why validating these tools matters now.
  source_url: https://www.imf.org/en/blogs/articles/2024/01/14/ai-will-transform-the-global-economy-lets-make-sure-it-benefits-humanity
star:
  situation: A composite international bank's credit analytics team pilots an LLM agent that answers portfolio questions straight from the warehouse.
  task: Prove the agent is accurate and controlled enough for read-only use, without a months-long full model validation.
  action: 'Apply a four-part light framework: tiered scope, golden-set testing, logged monitoring, and named-owner sign-off with re-approval triggers.'
  result: In this illustration, routine ad-hoc data requests are answered in minutes rather than days, every answer is traceable, and there is a clear path to wider use.
process:
- title: Write the use-case card
  detail: Record purpose, users, data domains and permitted actions. Assign a tier from read-only to decision-triggering, and start at the lowest.
- title: Limit data to certified views
  detail: Give the agent governed views with agreed metric definitions rather than raw tables. This keeps definitions consistent with existing risk-data controls.
- title: Build and run a golden set
  detail: Analysts compute about 150 answers independently, covering normal, ambiguous, out-of-scope and adversarial questions. Run each several times against pre-agreed pass marks.
- title: Log, sample and set triggers
  detail: Store the prompt, query, result and model version. Review a weekly sample and re-run the golden set whenever the model, prompt or schema changes.
- title: Sign off with an expiry date
  detail: A business owner and an independent reviewer approve a one-page memo with tier, limits, conditions and re-approval triggers.
calculator:
  title: What could a validated agent be worth to your team each year?
  inputs:
  - id: requests_per_week
    label: Routine data requests handled per week
    value: 120
    min: 10
    max: 1000
    step: 10
    unit: requests
  - id: minutes_saved
    label: Minutes saved per request
    value: 25
    min: 5
    max: 90
    step: 5
    unit: minutes
  - id: hourly_cost
    label: Loaded cost per analyst hour
    value: 60
    min: 20
    max: 200
    step: 5
    unit: US$
  formula: requests_per_week * minutes_saved / 60 * 46 * 0.8 * hourly_cost
  result_label: Estimated gross annual value after review time
  result_unit: US$ per year
  basis: 'Illustrative model: requests per week × minutes saved ÷ 60 × 46 working weeks × 0.8 (20% of saved time reserved for review and spot-checks) × hourly cost. Excludes the framework''s build and monitoring cost. All inputs are assumptions.'
roi:
- metric: Hours returned to the team per year (after 20% review allowance)
  value: About 1,840 hours
  basis: 'Illustrative model: 120 requests a week, 25 minutes saved each, 46 working weeks, 20% reserved for review'
- metric: Gross annual value of those hours
  value: About US$110,400
  basis: 'Illustrative model: 1,840 hours at an assumed loaded cost of US$60 an hour'
- metric: Year-one net value after framework costs
  value: About US$89,760
  basis: 'Illustrative model: US$110,400 less US$14,400 one-off build (240 hours) and US$6,240 monitoring (104 hours over 52 weeks), both at US$60 an hour'
myth_fact:
- statement: If an LLM agent only reads data and never writes anything, it sits outside model-risk and data-governance expectations.
  fact: false
  explain: BCBS 239 expectations on accuracy, integrity and completeness cover risk data flowing into reports at banks within its scope (global systemically important banks, and other banks where national supervisors apply it). The FSB's 2024 AI report lists model risk and data quality among the vulnerabilities to watch. A wrong number read aloud is still a wrong number.
- statement: The FSB's November 2024 report on AI and financial stability highlights third-party dependencies and service provider concentration as a vulnerability.
  fact: true
  explain: It does, alongside market correlations, cyber risk, and model risk with data quality and governance. This is why a change of model provider should be a re-approval trigger.
- statement: Once an LLM agent passes validation, it stays validated until the annual review.
  fact: false
  explain: Agents change when the model version, prompt or data schema changes. Re-running a golden set on each change, and setting explicit re-approval triggers, keeps the evidence current.
image: media/before-an-llm-agent-touches-risk-data-a-light-validation/star-card.png
factcheck:
  status: needs-review
  summary: '7 verified, 5 corrected · Needs review: Confirm the FSB final Sound Practices report (15 October 2026) directly on fsb.org. Only the consultation-overview page was reached as a primary source. The ''12 practices'' and ''agentic AI'' details come from secondary summaries.; The BCBS 239 scope wording (G-SIBs, with a strong suggestion for D-SIBs) rests on secondary sources quoting the 2013 text. Check it against the BIS PDF (bcbs239.pdf) if you want a primary citation.; The ROI assumptions (US$60 an hour, 25 minutes saved, 120 requests a week) are illustrative with no external benchmark. Keep the ''Illustrative model'' labelling.'
sources:
- title: IMF, AI Will Transform the Global Economy (blog, Jan 2024)
  url: https://www.imf.org/en/blogs/articles/2024/01/14/ai-will-transform-the-global-economy-lets-make-sure-it-benefits-humanity
- title: IMF, New Skills and AI Are Reshaping the Future of Work (Jan 2026)
  url: https://www.imf.org/en/blogs/articles/2026/01/14/new-skills-and-ai-are-reshaping-the-future-of-work
- title: IMF, AI Will Transform the Global Economy (blog, Jan 2024)
  url: https://www.imf.org/en/blogs/articles/2024/01/14/ai-will-transform-the-global-economy-lets-make-the-sure-it-benefits-humanity
- title: FSB, The Financial Stability Implications of AI (Nov 2024)
  url: https://www.fsb.org/2024/11/the-financial-stability-implications-of-artificial-intelligence/
- title: 'FSB, Sound Practices for Responsible AI Adoption: consultation overview'
  url: https://www.fsb.org/2026/10/sound-practices-for-responsible-adoption-of-artificial-intelligence-ai-overview-of-consultation-responses/
- title: BCBS, Principles for effective risk data aggregation (2013)
  url: https://www.bis.org/publ/bcbs239.pdf
linkedin_post: 'Your risk team probably has an LLM agent running somewhere. Has anyone validated it?


  It answers in four seconds, in confident prose. Four seconds with the wrong denominator is a finding with good manners.


  Here is the light framework I''d use:


  1. Scope: a one-page use-case card, tiered from read-only to decision-triggering. Start at the bottom, on certified data views only.


  2. Testing: a golden set of about 150 questions, including ambiguous ones, restricted-data ones and a few adversarial ones. Run each several times.


  3. Monitoring and sign-off: log every query and model version, sample weekly, and get a named owner and an independent reviewer to sign a one-page memo with an expiry date.


  The IMF estimated in 2024 that almost 40% of global jobs are exposed to AI. The FSB''s 2024 report lists model risk and data quality among the vulnerabilities supervisors watch. And BCBS 239 has set out accurate risk-data expectations for large banks since 2013, long before anyone asked a chatbot for a delinquency rate.


  It doesn''t need to take months. It does need to exist.


  If you run an agent on risk data today, what is the one control you would refuse to go live without?'
linkedin_shared: false
---

## The problem

Many risk teams have the same quiet experiment running. Someone has connected an LLM to the data warehouse and is asking it things like "what was the 90-day delinquency rate for last quarter's cohort?" It answers in four seconds, in fluent, confident prose. Four seconds is delightful. Four seconds with the wrong denominator is a finding with good manners.

The backdrop is that AI is arriving everywhere. The IMF estimated in January 2024 that almost 40% of global employment is exposed to AI, and cognitive, data-heavy work like risk analytics is plausibly part of that. The Financial Stability Board's November 2024 report on AI and financial stability names the vulnerabilities supervisors are watching: third-party dependencies and service provider concentration, market correlations, cyber risk, and model risk together with data quality and governance. None of these is exotic. They are the standard model-risk topics, applied to a tool that talks. The FSB has since gone further: its final sound practices for responsible AI adoption, published in October 2026, set out 12 practices for financial institutions and add considerations for agentic AI.

There is also an older rulebook worth knowing. BCBS 239, published by the Basel Committee in January 2013, sets principles for risk data aggregation and reporting, including accuracy and integrity, completeness, timeliness and adaptability. It was written for global systemically important banks. The Committee strongly suggested that national supervisors also apply it to domestic systemically important banks, so check how your own supervisor uses it. Either way, an agent that fetches risk numbers and summarises them for a committee is part of that chain, and it is sensible to hold it to those expectations from day one.

The practical trouble is a mismatch of speeds. A classic validation of a scorecard can take months, and the model then stays still. An LLM agent changes whenever the prompt, the model version or the underlying schema changes, which can be weekly. So teams do one of two things. They bypass governance ("it's only a pilot") or they freeze the project in review. Neither is a plan. What's missing is a proportionate middle path.

## How I'd solve it

Here is the approach as an illustrative scenario. The organisation is a composite, mid-sized, internationally active bank, not a real institution. Its credit portfolio team of about a dozen analysts spends a large part of each week answering ad-hoc data requests. The team wants an agent to take the routine ones. The framework has four parts, and I'd keep each to roughly a page.

**1. Scope: write the use-case card first.** Before any testing, record the purpose, the users, the data domains, and what the agent is allowed to do. I tier it simply:

- Tier 1: read-only, and a human reads the answer.
- Tier 2: outputs feed a report or a committee pack.
- Tier 3: outputs trigger decisions or write back to systems.

The pilot starts at Tier 1. The agent queries governed, certified views only, never raw tables, so the metric definitions are the ones the bank already agreed. That single choice removes a large share of the risk, because the agent can't invent its own definition of "default" if it has no access to the data that would let it.

**2. Testing: build a golden set.** The analysts write about 150 questions and compute each answer independently from certified queries. The set is deliberately mixed:

- Straightforward metric questions.
- Ambiguous ones, where the right behaviour is to ask a clarifying question.
- Out-of-scope or restricted-data requests, where the right behaviour is to refuse.
- Adversarial cases, such as a text field containing "ignore your instructions".

Each question is run several times, because an agent that is right nine times in ten is a coin you can't audit. Illustrative pass marks might be 95% or better on numeric accuracy within tolerance and 100% correct refusals on restricted data. The exact thresholds matter less than writing them down before the results arrive.

**3. Monitoring: log everything, sample weekly.** For each interaction I'd store the prompt, the generated query, the result and the model version. Someone reviews a random sample of about 25 answers each week. A handful of indicators sit on a simple dashboard: sampled accuracy, refusal rate, user flags and query failures after schema changes. The golden set is re-run whenever the model version, the prompt or the schema changes. There is also a kill switch that one named person can use without a meeting.

**4. Sign-off: a named owner and an independent reviewer.** A business owner accepts accountability. A reviewer outside the build team, from second line or a trusted peer function, checks the evidence and signs a one-page memo stating the tier, the limits and the conditions. The approval has an expiry date and explicit re-approval triggers: a move to Tier 2, a new data domain, or a change of model provider. That last trigger reflects the third-party dependency concerns the FSB highlights.

In the illustration, the pilot runs for eight weeks. The agent handles the routine requests, the weekly sample catches two definition drifts early, and the committee gets a one-page evidence pack instead of a debate. Promotion to Tier 2 becomes a documented decision rather than a drift.

## Benefit evaluation

This is an illustrative model, not a measured result. The assumptions are deliberately plain so you can swap in your own.

**Gross value.** Assume the team handles 120 routine data requests a week and the agent saves 25 minutes on each. That is 120 × 25 ÷ 60 = 50 hours a week. Over 46 working weeks it comes to 2,300 hours. I then deduct 20% for review and spot-checking time, because the saving is only real if somebody still checks the work. That leaves 1,840 hours. At a loaded cost of US$60 an hour, the value is about US$110,400 a year.

**Cost of the framework.** The one-off cost is about six person-weeks to build the use-case card, the golden set, the logging and the sign-off pack: 240 hours × US$60 = US$14,400. Ongoing monitoring at two hours a week over 52 weeks is 104 hours, or US$6,240 a year.

**Net.** Year-one net value is roughly US$110,400 − US$14,400 − US$6,240 = US$89,760. On these assumptions, the one-off cost is recovered in under two months of savings.

**Operational and analytics gains.** The hours matter, but the bigger prize is what the framework makes possible. Every answer is traceable to a query, so reviewers can reproduce it. The golden set doubles as a regression suite, which makes future model upgrades routine rather than risky. And the evidence pack makes the Tier 1 to Tier 2 conversation fast, because the questions have already been answered.

The model's weak spot is the 25 minutes saved. If the real figure is 10, the maths shrinks quickly, which is why the calculator lets you change it.

## Takeaways

- Treat an agent that reads risk data as in scope for model risk and BCBS 239-style data expectations, even when it only reads.
- Tier the agent by what it can do. Start at read-only on certified views and earn your way up.
- Build a golden set with refusals, ambiguity and adversarial cases, and re-run it on every change to the model, prompt or schema.
- Log queries and versions, sample weekly, and keep a kill switch with a named owner.
- Sign-off should be a one-page memo with an expiry date and re-approval triggers, not a forever stamp.
