---
title: 'DORA for model teams: the evidence you will wish you had kept'
slug: dora-for-model-teams-the-evidence-you-will-wish-you-had-kept
date: '2026-12-14'
category: Data Analytics
status: published
test_run: false
market: EU
scenario: a mid-sized Dutch retail bank (illustrative composite, not a real institution)
publish_at: '2026-12-16T09:09:00Z'
review_issue: 13
reminded: true
summary: DORA treats the data and model stack as a chain of ICT dependencies, and supervisors will ask analytics teams to prove they can survive a failure in it. This piece shows how a practitioner would map that stack, test it and keep the evidence, with an illustrative € business case.
hook:
  question: Under DORA's incident-reporting standards, within how many hours of classifying an ICT incident as major must the initial notification be submitted?
  min: 0
  max: 72
  step: 1
  start: 24
  unit: hours
  answer: 4
  answer_label: 4 hours
  explain: Commission Delegated Regulation (EU) 2025/301 sets the initial notification at 4 hours from classifying the incident as major, and no later than 24 hours from becoming aware of it. The intermediate report follows within 72 hours of the initial one.
  source_url: https://eur-lex.europa.eu/eli/reg_del/2025/301/oj
star:
  situation: A composite Dutch retail bank runs fraud, credit and AML models on a cloud data platform plus several external feeds and vendor models.
  task: Show supervisors that every model supporting a critical function has mapped dependencies, a tested exit route and retained resilience evidence.
  action: Map the stack to business functions, link it to the ICT register, run scenario tests, and auto-capture evidence packs.
  result: 'Illustrative outcome: about 60% fewer evidence-assembly hours and a supervisory request answered in days rather than weeks.'
process:
- title: Map stack to functions
  detail: List every model and pipeline, the business function it supports, and each data, platform and vendor dependency. Start from 'what breaks if this disappears?'.
- title: Reconcile with the register
  detail: Trace each external dependency to a line in the register of information. Fix long-tail gaps such as feeds bought locally by a business unit.
- title: Define failure scenarios
  detail: Set outage, bad-data and vendor-withdrawal scenarios per critical model, with tolerances and a fallback such as a rules engine.
- title: Test and log automatically
  detail: Run restore, failover and exit walkthroughs at least yearly. Capture dates, versions, findings and fixes from the pipeline itself.
- title: Generate the evidence pack
  detail: Build one pack per model from logs and tickets, so a supervisory request becomes a query instead of a project.
calculator:
  title: How many evidence-assembly hours could your team get back?
  inputs:
  - id: assets
    label: Models and pipelines supporting critical or important functions
    value: 45
    min: 5
    max: 300
    step: 1
    unit: assets
  - id: hours_per_asset
    label: Manual hours per asset per year spent assembling resilience evidence
    value: 30
    min: 5
    max: 100
    step: 1
    unit: hours
  - id: pct_automated
    label: Share of that effort removed by automated evidence capture
    value: 60
    min: 10
    max: 90
    step: 5
    unit: '%'
  formula: assets * hours_per_asset * pct_automated / 100
  result_label: Hours returned to the team each year
  result_unit: hours per year
  basis: 'Illustrative model: assets × manual hours per asset × share automated. Defaults (45 assets, 30 hours, 60%) are assumptions for a composite bank, not measured results. Multiply by your own loaded hourly cost in €.'
roi:
- metric: Evidence-assembly time saved
  value: ≈810 hours a year (≈€64,800 at €80/hour)
  basis: 'Illustrative model: 45 assets × 30 hours × 60% automated, at an assumed €80 loaded hourly cost'
- metric: Expected avoided remediation cost
  value: ≈€45,000 a year
  basis: 'Illustrative model: 30% assumed annual chance × €150,000 assumed remediation effort'
- metric: Three-year ROI and payback
  value: ≈120% ROI; payback ≈12 months
  basis: 'Illustrative model: benefits €329,400 vs costs €150,000 (€90,000 build + 3 × €20,000 run)'
myth_fact:
- statement: DORA's register of information only needs to list the critical ICT providers.
  fact: false
  explain: Article 28(3) requires a register of all contractual arrangements on the use of ICT services. The register also distinguishes which of them support critical or important functions.
- statement: DORA has applied to EU financial entities since 17 January 2025.
  fact: true
  explain: Regulation (EU) 2022/2554 entered into force in January 2023 and applies from 17 January 2025, so model and data teams are already inside the regime.
- statement: DORA only concerns the bank's own IT systems, not cloud, data or model vendors.
  fact: false
  explain: A whole chapter covers ICT third-party risk, including contract terms (Article 30), exit strategies (Article 28(8)) and oversight of critical providers. Your data and model suppliers are squarely in scope.
image: media/dora-for-model-teams-the-evidence-you-will-wish-you-had-kept/star-card.png
factcheck:
  status: verified
  summary: 9 verified, 1 corrected
sources:
- title: EUR-Lex, Delegated Regulation (EU) 2025/301, Art. 5
  url: https://eur-lex.europa.eu/eli/reg_del/2025/301/oj/eng
- title: EUR-Lex, Regulation (EU) 2022/2554 (DORA)
  url: https://eur-lex.europa.eu/eli/reg/2022/2554/oj
- title: ESAs, List of designated critical ICT third-party providers
  url: https://www.esma.europa.eu/sites/default/files/2025-11/List_of_designated_CTPPs.pdf
linkedin_post: 'A supervisor asks: ''Show me what happens to your fraud model if its data platform goes down.''


  Silence. Then someone says, ''I think IT has a spreadsheet.''


  DORA has applied since January 2025, and it treats the data and model stack as a chain of ICT dependencies. Three things I would ask of any analytics team:


  1. Map every model that supports a critical function down to its vendors and feeds, and reconcile that map with the register of information.

  2. Rehearse the exit and fallback, not just document them. Article 28(8) cares about the difference.

  3. Keep dated, attributable test evidence generated by the pipeline, because the initial incident notification clock is 4 hours from classification.


  In my illustrative model for a composite mid-sized bank, automating the evidence pack returns roughly 800 hours a year. Mostly that is people no longer hunting for a screenshot called ''final_v3_really_final''.


  Who owns the resilience evidence for your models today: IT, model risk, or the person who happens to remember where it is?'
linkedin_shared: true
linkedin_post_id: urn:li:share:7538941708869431296
---

## The problem

Most DORA conversations are about policies, the register of information and the contract clauses. All of that matters. But analytics and model teams often hear it as 'something IT is handling', and then a supervisor asks a model owner a very specific question.

Regulation (EU) 2022/2554 has applied since 17 January 2025. Look at what a fraud or credit model actually is: a chain of third parties. There is a cloud data platform, a feature pipeline, external data feeds, maybe a vendor scorecard, and increasingly an LLM API somewhere near the edge. Each link is an ICT dependency, and several of them support what the bank would call a critical or important function. Real-time card fraud scoring is the obvious one.

A few DORA provisions land directly on that stack:

- **Article 28(3):** the register of information covers all contractual arrangements on ICT services, not only the headline providers.
- **Article 28(8):** services supporting critical or important functions need exit strategies, and an exit strategy that has never been rehearsed is really a hope.
- **Article 24(6):** all ICT systems and applications supporting critical or important functions must be tested at least yearly.
- **Incident reporting:** under Delegated Regulation (EU) 2025/301, the initial notification is due 4 hours after classifying an incident as major.

The oversight regime is also now live. In November 2025 the European Supervisory Authorities designated 19 critical ICT third-party providers. Those providers face direct oversight, including periodic penalty payments of up to 1% of average daily worldwide turnover (Article 35). That penalty falls on the provider, not on you. Your own obligations remain, and the questions you get will be better informed.

The usual gap is ownership. IT owns the resilience test, model risk owns validation, procurement owns the contract, and analytics owns the pipeline. When the supervisor asks 'show me', nobody owns the folder. Nobody has ever been thanked for a screenshot directory called 'final_final_v3_evidence'.

## How I'd solve it

Here is the approach I would take, using an illustrative scenario. This is a composite mid-sized Dutch retail bank, not a real institution, and the numbers are modelled.

**Situation.** The bank runs about 45 models and data pipelines that support fraud detection, credit decisioning, AML monitoring and liquidity forecasting. They sit on one cloud data platform, with several external data feeds, two vendor-supplied models and a pilot LLM assistant for analysts. Evidence for audits and supervisory questions is assembled by hand, once a year, in a mild panic.

**Task.** Show that every model or pipeline supporting a critical or important function has a known dependency chain, a tested failure and exit route, and retained evidence that matches the ICT register.

**Action.** I would work in five moves.

1. **Map the stack to functions.** For each model, record the business function it supports, the data sources, the platform services, the vendors and the people who can switch it off. Start from the function, not the technology. The question is 'what breaks if this feed disappears?'.
2. **Reconcile with the register.** Every external dependency in the map should trace to a line in the register of information. Gaps usually appear in the long tail, such as a niche data feed bought by a business unit on a card. Fix them now rather than during an inspection.
3. **Define failure scenarios per model.** Examples are a provider outage, corrupted or late data, a vendor model withdrawn, and a region failing over. For each, set a tolerance, such as how long fraud scoring can run on a fallback rules engine before losses become unacceptable.
4. **Test and capture as you go.** Run restore tests, failover drills and fallback switches on a calendar that satisfies the yearly requirement. Store the output automatically: timestamps, versions, who ran it, what failed and what was fixed. Retain the exit-plan walkthrough for each critical vendor, even if it is only a tabletop exercise.
5. **Build the evidence pack once.** Generate it from pipeline logs, ticket history and test results, so a supervisory request becomes a query rather than a project. Include model version, data lineage, test dates, findings and remediation status.

The evidence worth keeping is plain: the dependency map, the register reconciliation, test plans and results, remediation tickets and closure dates, exit-plan reviews, and incident classifications with timestamps. If it is not dated and attributable, it is a story rather than evidence.

**Result (illustrative).** In this scenario, evidence assembly drops by roughly 60%. A supervisory information request that would have taken weeks of emails is answered from the pack in days. The model owners also learn which of their dependencies they cannot currently exit, which is uncomfortable but useful.

## Benefit evaluation

This is an **Illustrative model**, not a measured result. Assumptions are mine, and you should replace them with your own.

**Operational gains.** Assume 45 in-scope models and pipelines, with 30 hours per asset per year spent assembling evidence by hand (mapping, chasing test results, formatting). That is 1,350 hours. If automated capture removes 60%, the saving is 810 hours a year. At an assumed loaded cost of €80 per hour, that is about €64,800 a year.

**Risk-avoidance value.** Assume a 30% annual chance of a supervisory finding that needs a €150,000 remediation effort, and that having the evidence ready avoids it. The expected value is €45,000 a year. This is the softest number in the model, so treat it with care.

**Total annual benefit:** €64,800 + €45,000 = €109,800.

**Costs.** Assume a one-off build of €90,000 (pipeline integration, templates, test automation) and €20,000 a year to run and maintain.

**Three-year view.** Benefits are 3 × €109,800 = €329,400. Costs are €90,000 + 3 × €20,000 = €150,000. Net benefit is €179,400, an ROI of about 120%. Year one roughly breaks even, so payback is around 12 months.

**Automation and analytics value.** The bigger prize is that dependency maps and test logs are reusable data. Once the stack is mapped, concentration questions, such as how many critical models rely on one platform region, take a query rather than a workshop. Where an LLM assistant helps, it can draft summaries of test results for human review. It should not be the system of record, and it belongs in the register like any other ICT service.

## Takeaways

- Treat the data and model stack as a chain of ICT third-party dependencies, and map it from business function down to vendor.
- Reconcile that map with the register of information. The long tail of small data feeds is where the gaps are.
- Test at least yearly for systems supporting critical or important functions, and rehearse exit routes rather than only documenting them.
- Keep dated, attributable evidence: test results, remediation closures, incident timestamps and exit-plan reviews.
- Automate the evidence pack. The 4-hour incident clock is not the moment to discover where the logs live.
